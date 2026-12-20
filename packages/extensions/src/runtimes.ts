/** What of the machine the hub needs beyond Bun: uv brings PyPI packages, the interpreter is the system's (ADR-0062) */
import { AppError } from "@mosaic/core";
import { ExtensionErrors } from "./errors.ts";

// read at every call, so what was installed meanwhile is found without a restart
export const which = (program: string): string | null =>
  Bun.which(program, { PATH: process.env["PATH"] ?? "" });

const NEEDS: Readonly<Record<string, ReadonlyArray<"uv" | "uvx" | "python3">>> = {
  uv: ["uv", "python3"],
  uvx: ["uvx", "python3"],
  python3: ["python3"],
};

const NAMES = { uv: "uv", uvx: "uv", python3: "Python" } as const;

/** Refuses a command whose runtime this machine does not have, before anything is started */
export function requireRuntime(command: string): void {
  const missing = (NEEDS[command] ?? []).find((program) => which(program) === null);
  if (missing === undefined) return;
  const runtime = NAMES[missing];
  throw new AppError(ExtensionErrors.EXTENSION_RUNTIME_MISSING, {
    params: { runtime },
    detail: `${runtime} is not installed on the machine of the hub, so this cannot be started. The Docker images carry it, a hub run from the sources needs it installed`,
  });
}

/** What uv gets in every process of somebody else: no config files of the machine, no downloaded interpreters */
export const UV_ENV = {
  UV_NO_CONFIG: "1",
  UV_NO_PROGRESS: "1",
  UV_PYTHON_DOWNLOADS: "never",
} as const;
