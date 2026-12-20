/** A script of a skill in a process of its own: a copy of the folder, a throwaway home, a time limit */
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { cleanEnv } from "./clean-env.ts";
import { checkPin, folderDigest } from "./pin.ts";
import { UV_ENV, which } from "./runtimes.ts";

export const SCRIPT_TIMEOUT_MS = 60_000;
const MAX_OUTPUT_CHARS = 16_000;

export interface ScriptCommand {
  /** the program that really runs */
  program: string;
  /** the command as the owner reads it on the card */
  argv: string[];
  /** what the interpreter itself is told, never anything of the core's */
  env: Readonly<Record<string, string>>;
}

interface Interpreter {
  name: string;
  program: string | null;
  before: readonly string[];
  env: Readonly<Record<string, string>>;
}

export interface ScriptResult {
  /** null when the process was killed */
  exitCode: number | null;
  timedOut: boolean;
  output: string;
  cut: boolean;
}

/** What runs a file of this kind; null when the hub has nothing for it */
export function scriptCommand(script: string, args: readonly string[]): ScriptCommand | null {
  const bun = { name: "bun", program: process.execPath, before: [], env: {} };
  const interpreters: Record<string, Interpreter> = {
    ".ts": bun,
    ".js": bun,
    ".mjs": bun,
    ".cjs": bun,
    ".sh": { name: "sh", program: "sh", before: [], env: {} },
    ".bash": { name: "bash", program: "bash", before: [], env: {} },
    // like Bun, uv installs what the script itself declares (PEP 723) into the throwaway home
    ".py": { name: "uv", program: which("uv"), before: ["run", "--script"], env: UV_ENV },
  };
  const found = interpreters[extname(script).toLowerCase()];
  if (!found?.program) return null;
  // the "./" keeps a file whose name begins with a dash from being read as an option
  return {
    program: found.program,
    argv: [found.name, ...found.before, `./${script}`, ...args],
    env: found.env,
  };
}

export async function runScript(options: {
  folder: string;
  command: ScriptCommand;
  secrets: Record<string, string>;
  timeoutMs?: number | undefined;
  /** the fingerprint of the files the card showed */
  pin?: string | undefined;
}): Promise<ScriptResult> {
  const work = await mkdtemp(join(tmpdir(), "mosaic-skill-"));
  const [copy, home, tmp] = [join(work, "skill"), join(work, "home"), join(work, "tmp")];
  try {
    // the script may write where it stands without touching the installed skill
    await cp(options.folder, copy, { recursive: true });
    // the copy is what runs, so it is what gets compared
    if (options.pin !== undefined) checkPin(options.pin, await folderDigest(copy));
    await Promise.all([mkdir(home), mkdir(tmp)]);
    return await new Promise<ScriptResult>((resolve, reject) => {
      const child = spawn(options.command.program, options.command.argv.slice(1), {
        cwd: copy,
        env: cleanEnv(home, tmp, { ...options.command.env, ...options.secrets }),
        stdio: ["ignore", "pipe", "pipe"],
        // a group of its own, so that what the script started dies with it
        detached: true,
      });
      let output = "";
      let cut = false;
      let timedOut = false;
      const take = (chunk: Buffer): void => {
        const text = chunk.toString();
        const room = MAX_OUTPUT_CHARS - output.length;
        if (text.length > room) cut = true;
        output += text.slice(0, Math.max(room, 0));
      };
      const killGroup = (): void => {
        if (child.pid === undefined) return;
        try {
          process.kill(-child.pid, "SIGKILL");
        } catch {
          // the group is already gone
        }
      };
      const timer = setTimeout(() => {
        timedOut = true;
        killGroup();
      }, options.timeoutMs ?? SCRIPT_TIMEOUT_MS);
      child.stdout.on("data", take);
      child.stderr.on("data", take);
      child.on("error", (error) => {
        clearTimeout(timer);
        reject(error);
      });
      // a child of the script that keeps the pipes open would otherwise keep us waiting
      child.on("exit", killGroup);
      child.on("close", (exitCode) => {
        clearTimeout(timer);
        resolve({ exitCode, timedOut, output, cut });
      });
    });
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}
