import { z } from "zod";
import { skillInvalid } from "./errors.ts";

export const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ENV_NAME = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;
// the hub sets these for a script itself, a skill cannot ask for them
const RESERVED_ENV: ReadonlySet<string> = new Set(["PATH", "HOME", "TMPDIR"]);
const MAX_SECRETS = 20;

const Frontmatter = z.looseObject({
  name: z.string().min(1).max(64).regex(SKILL_NAME),
  description: z.string().trim().min(1).max(1024),
  license: z.string().max(500).nullish(),
  compatibility: z.string().max(500).nullish(),
  metadata: z.unknown().optional(),
  "allowed-tools": z.unknown().optional(),
  required_environment_variables: z.unknown().optional(),
});

// the shapes OpenClaw and Hermes use to name the variables a skill needs; anything else is ignored
const OpenClaw = z.looseObject({
  openclaw: z.looseObject({ requires: z.looseObject({ env: z.array(z.string()) }) }),
});
const HermesVariable = z.union([
  z.string().transform((name) => ({ name, description: "" })),
  z
    .looseObject({ name: z.string(), prompt: z.string().optional(), help: z.string().optional() })
    .transform(({ name, prompt, help }) => ({ name, description: prompt ?? help ?? "" })),
]);

export const SkillSecretSchema = z.object({ name: z.string(), description: z.string() });
export type SkillSecret = z.output<typeof SkillSecretSchema>;

export interface SkillHeader {
  name: string;
  description: string;
  license: string | null;
  compatibility: string | null;
  secrets: SkillSecret[];
}

const FRONTMATTER = /^﻿?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

/** The text of a SKILL.md without its frontmatter */
export const skillBody = (text: string): string => text.replace(FRONTMATTER, "").trim();

function parseYaml(source: string): unknown {
  try {
    return Bun.YAML.parse(source);
  } catch (error: unknown) {
    throw skillInvalid(`The frontmatter is not valid YAML: ${String(error).slice(0, 200)}`);
  }
}

// OpenClaw files often carry metadata as a string of JSON
function parsedMetadata(value: unknown): unknown {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

function secretsOf(header: z.output<typeof Frontmatter>): SkillSecret[] {
  const found = new Map<string, string>();
  const openclaw = OpenClaw.safeParse(parsedMetadata(header.metadata));
  for (const name of openclaw.success ? openclaw.data.openclaw.requires.env : [])
    found.set(name, "");
  const hermes = z.array(z.unknown()).safeParse(header.required_environment_variables);
  for (const item of hermes.success ? hermes.data : []) {
    const variable = HermesVariable.safeParse(item);
    if (variable.success) found.set(variable.data.name, variable.data.description.slice(0, 300));
  }
  return [...found]
    .filter(([name]) => ENV_NAME.test(name) && !RESERVED_ENV.has(name))
    .slice(0, MAX_SECRETS)
    .map(([name, description]) => ({ name, description }));
}

/** The header of a SKILL.md, checked against the Agent Skills format */
export function parseSkillHeader(text: string): SkillHeader {
  const source = FRONTMATTER.exec(text)?.[1];
  if (source === undefined) {
    throw skillInvalid("SKILL.md must start with a frontmatter between --- lines");
  }
  const parsed = Frontmatter.safeParse(parseYaml(source));
  if (!parsed.success) throw skillInvalid(z.prettifyError(parsed.error));
  const header = parsed.data;
  return {
    name: header.name,
    description: header.description,
    license: header.license ?? null,
    compatibility: header.compatibility ?? null,
    secrets: secretsOf(header),
  };
}
