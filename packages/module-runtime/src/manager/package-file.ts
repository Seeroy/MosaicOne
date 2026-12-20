import { realpath } from "node:fs/promises";
import { join } from "node:path";

/** a path made of plain names: no empty, `.` or `..` part, no backslash or NUL */
function isPlainRelative(path: string): boolean {
  return (
    path.length > 0 &&
    !path.includes("\\") &&
    !path.includes("\0") &&
    path.split("/").every((part) => part !== "" && part !== "." && part !== "..")
  );
}

/** The file at `relative` under `root`, only when it lies inside `within` and no link leads out of it */
export async function fileInside(
  root: string,
  relative: string,
  within: string,
): Promise<string | null> {
  if (!isPlainRelative(relative)) return null;
  const base = within === "" ? root : join(root, within);
  const path = join(root, relative);
  if (!path.startsWith(`${base}/`)) return null;
  if (!(await Bun.file(path).exists())) return null;
  const [real, realBase] = await Promise.all([realpath(path), realpath(base)]).catch(() => []);
  return real !== undefined && realBase !== undefined && real.startsWith(`${realBase}/`)
    ? path
    : null;
}
