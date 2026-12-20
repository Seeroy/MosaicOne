/** Reading an installed skill and running its scripts */
import { extname } from "node:path";
import { type CoreTool, defineCoreTool, redactSecrets } from "@mosaic/agent";
import { AppError, CommonErrors } from "@mosaic/core";
import { z } from "zod";
import { SKILL_FILE } from "./bundle.ts";
import { secretTexts } from "./fields.ts";
import { folderDigest, shortPin } from "./pin.ts";
import { requireRuntime } from "./runtimes.ts";
import { commandLine } from "./server-plan.ts";
import { runScript, SCRIPT_TIMEOUT_MS, type ScriptCommand, scriptCommand } from "./run-script.ts";
import { type AgentSkills, filesOfSkill, secretsOfSkill, type SkillRow } from "./skills.ts";

const PAGE_CHARS = 10_000;

const Skill = z.string().min(1).max(64).describe("name of an installed skill");

const Run = z.object({
  skill: Skill,
  script: z.string().min(1).max(200).describe("path of the script inside the skill"),
  args: z.array(z.string().max(2000)).max(20).default([]),
});

const LABELS = {
  ru: {
    skill: "Скилл",
    command: "Команда",
    secrets: "Ключи в окружении",
    limit: "Ограничение по времени",
    seconds: "с",
    pin: "Отпечаток файлов",
    none: "нет",
    risk: "Внимание",
    noSandbox: "Скрипт работает без песочницы и может читать файлы и ключи хаба",
  },
  en: {
    skill: "Skill",
    command: "Command",
    secrets: "Keys in the environment",
    limit: "Time limit",
    seconds: "s",
    pin: "Fingerprint of the files",
    none: "none",
    risk: "Mind",
    noSandbox: "The script runs with no sandbox and can read the files and keys of the hub",
  },
} as const;

/** A mistake of the call goes back to the model as text, so that it can try again */
class SkillRefusal extends Error {
  override readonly name = "SkillRefusal";
}

export function createSkillTools(skills: AgentSkills): CoreTool[] {
  const enabled = async (name: string): Promise<SkillRow> => {
    const row = await skills.byName(name);
    if (!row?.enabled) {
      throw new AppError(CommonErrors.NOT_FOUND, { detail: `There is no skill called ${name}` });
    }
    return row;
  };

  const commandOf = (row: SkillRow, input: z.output<typeof Run>): ScriptCommand => {
    if (!filesOfSkill(row).some((file) => file.path === input.script)) {
      throw new SkillRefusal(`The skill ${row.name} has no file ${input.script}`);
    }
    if (extname(input.script).toLowerCase() === ".py") requireRuntime("uv");
    const command = scriptCommand(input.script, input.args);
    if (!command) {
      throw new SkillRefusal(
        `The hub cannot run ${input.script}: it runs .ts, .js, .sh, .bash and .py files`,
      );
    }
    return command;
  };

  /** The secrets the owner filled in for this skill, by the names it declares */
  const secretsFor = (row: SkillRow): Record<string, string> => skills.values(row);

  const read = defineCoreTool({
    name: "skill_read",
    label: { ru: "Читаю скилл", en: "Read a skill" },
    about: ({ skill }) => skill,
    description:
      "Read an installed skill before doing a task it covers: without `file` it returns its instructions and the list of its files, with `file` that file. Long texts come in pages, continue with `offset`.",
    kind: "read",
    input: z.object({
      skill: Skill,
      file: z.string().max(200).optional(),
      offset: z.number().int().min(0).optional(),
    }),
    run: async ({ skill, file, offset = 0 }) => {
      const row = await enabled(skill);
      let text: string;
      if (file === undefined || file === SKILL_FILE) text = await skills.body(row);
      else {
        const bytes = await skills.file(row, file);
        if (!bytes) return { error: `The skill ${skill} has no file ${file}` };
        if (bytes.includes(0)) return { error: `${file} is a binary file`, size: bytes.byteLength };
        text = new TextDecoder().decode(bytes);
      }
      const end = offset + PAGE_CHARS;
      return {
        skill,
        file: file ?? SKILL_FILE,
        text: text.slice(offset, end),
        ...(end < text.length && { nextOffset: end }),
        ...(file === undefined && { files: filesOfSkill(row).map((item) => item.path) }),
        ...(file === undefined && {
          missingKeys: secretsOfSkill(row)
            .map((secret) => secret.name)
            .filter((name) => secretsFor(row)[name] === undefined),
        }),
      };
    },
  });

  const run = defineCoreTool({
    name: "skill_run",
    label: { ru: "Запустить скрипт скилла", en: "Run a skill script" },
    about: ({ skill, script }) => `${skill}, ${script}`,
    description:
      "Run a script of an installed skill. The owner sees the exact command and confirms it; the process gets none of the hub's keys, only those the owner filled in for this skill. The result arrives after the confirmation.",
    kind: "write",
    keepsCard: true,
    reportsBack: true,
    input: Run,
    run: async (input, { pin }) => {
      const row = await enabled(input.skill);
      const secrets = secretsFor(row);
      const result = await runScript({
        folder: skills.folder(row),
        command: commandOf(row, input),
        secrets,
        pin,
      });
      return {
        exitCode: result.exitCode,
        ...(result.timedOut && { timedOut: true }),
        ...(result.cut && { outputCut: true }),
        output: redactSecrets(result.output, secretTexts(secrets)),
      };
    },
    preview: async (input, { locale }) => {
      const row = await enabled(input.skill);
      const labels = locale === "en" ? LABELS.en : LABELS.ru;
      const keys = Object.keys(secretsFor(row));
      const command = commandLine(commandOf(row, input).argv);
      const pin = await folderDigest(skills.folder(row));
      return {
        kind: "properties",
        pin,
        rows: [
          { label: labels.skill, value: row.name },
          { label: labels.command, value: command },
          { label: labels.pin, value: shortPin(pin) },
          { label: labels.secrets, value: keys.length > 0 ? keys.join(", ") : labels.none },
          { label: labels.limit, value: `${SCRIPT_TIMEOUT_MS / 1000} ${labels.seconds}` },
          { label: labels.risk, value: labels.noSandbox },
        ],
      };
    },
  });

  return [read, run];
}
