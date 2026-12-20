import { z } from "zod";
import { RequestContext, runAsSystem } from "../context/request-context.ts";
import type { Database } from "../db/user-scope.ts";
import { readUserSetting, writeUserSetting } from "../db/user-setting.ts";
import { AppError } from "../errors/app-error.ts";
import { type ModulePolicy, readRights, RightsErrors } from "./rights.ts";

// a package is installed once for the hub; who it works for is decided per account (ADR-0077)

export type ModuleState = "on" | "off" | "denied";

const OFF_KEY = "modules.off";
const OffSchema = z.array(z.string());

export const readModulesOff = (prisma: Database, userId: string): Promise<string[]> =>
  readUserSetting(prisma, userId, OFF_KEY, OffSchema, []);

const given = (policy: ModulePolicy, row: { slug: string; trust: string }): boolean => {
  switch (policy.mode) {
    case "all":
      return true;
    case "builtin":
      return row.trust === "builtin";
    case "chosen":
      return policy.slugs.includes(row.slug);
    default:
      return policy satisfies never;
  }
};

/** what every installed package is to one account */
export async function moduleStates(
  prisma: Database,
  userId: string,
): Promise<ReadonlyMap<string, ModuleState>> {
  const [rights, rows] = await Promise.all([
    readRights(prisma, userId),
    runAsSystem(() => prisma.modulePackage.findMany({ select: { slug: true, trust: true } })),
  ]);
  const off = new Set(rights.administrator ? [] : await readModulesOff(prisma, userId));
  return new Map(
    rows.map((row): [string, ModuleState] => {
      if (!rights.administrator && !given(rights.modules, row)) return [row.slug, "denied"];
      return [row.slug, off.has(row.slug) ? "off" : "on"];
    }),
  );
}

/** the slugs of the installed packages that do nothing for this account */
export async function hiddenModules(
  prisma: Database,
  userId: string,
): Promise<ReadonlySet<string>> {
  const states = await moduleStates(prisma, userId);
  return new Set([...states].flatMap(([slug, state]) => (state === "on" ? [] : [slug])));
}

/** why a package does not work for this account, null when it does */
export async function moduleRefusal(
  prisma: Database,
  userId: string,
  slug: string,
): Promise<AppError | null> {
  const state = (await moduleStates(prisma, userId)).get(slug);
  if (state === undefined || state === "on") return null;
  const code = state === "off" ? RightsErrors.MODULE_SWITCHED_OFF : RightsErrors.MODULE_NOT_ALLOWED;
  return new AppError(code, { params: { module: slug } });
}

/** the person's own switch; it cannot give what the administrator did not */
export async function setModuleSwitch(
  prisma: Database,
  userId: string,
  slug: string,
  on: boolean,
): Promise<void> {
  const off = new Set(await readModulesOff(prisma, userId));
  if (on) off.delete(slug);
  else off.add(slug);
  await writeUserSetting(prisma, userId, OFF_KEY, [...off].toSorted());
}

/** lets what lists modules for the current user leave out those that do nothing for them */
export async function loadModuleScope(prisma: Database): Promise<void> {
  // nothing is hidden from the administrator, and every request of theirs would pay for asking
  if (RequestContext.current()?.administrator === true) return;
  RequestContext.hideModules(await hiddenModules(prisma, RequestContext.userId()));
}
