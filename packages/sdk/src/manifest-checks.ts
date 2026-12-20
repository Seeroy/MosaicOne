import type { z } from "zod";
import type { ManifestObject } from "./manifest-object.ts";

type Checked = z.output<typeof ManifestObject>;
type Contributes = NonNullable<Checked["frontend"]>["contributes"];
type Refuse = (at: Array<string | number>, message: string) => void;

function checkSettingKeys(manifest: Checked, context: z.RefinementCtx): void {
  const seen = new Set<string>();
  for (const [index, setting] of manifest.settingsSchema.entries()) {
    if (seen.has(setting.key)) {
      context.addIssue({
        code: "custom",
        path: ["settingsSchema", index, "key"],
        message: "setting keys must be unique",
      });
    }
    seen.add(setting.key);
  }
}

const filledOf = (contributes: Contributes | undefined) => [
  ...(contributes?.screens ?? []).map((item, index) => ({ item, at: ["screens", index] })),
  ...(contributes?.slots ?? []).map((item, index) => ({ item, at: ["slots", index] })),
];

function checkFillings(manifest: Checked, refuse: Refuse): void {
  for (const { item, at } of filledOf(manifest.frontend?.contributes)) {
    const path = ["contributes", ...at];
    if ((item.component === undefined) === (item.view === undefined)) {
      refuse(path, "needs either a component or a view");
    } else if (item.view !== undefined && !item.view.startsWith(`${manifest.slug}.`)) {
      refuse([...path, "view"], `a module shows only its own views, ${manifest.slug}.<name>`);
    }
  }
}

function checkNavigation(contributes: Contributes | undefined, refuse: Refuse): void {
  const placed = (contributes?.screens ?? []).flatMap((screen, index) =>
    screen.nav ? [{ path: screen.path, nav: screen.nav, index }] : [],
  );
  for (const { path, nav, index } of placed) {
    const at = ["contributes", "screens", index];
    if (path.includes(":")) refuse([...at, "path"], "a place in the navigation has no :param");
    if (placed.length > 1 && (nav.title === undefined || nav.icon === undefined)) {
      refuse([...at, "nav"], "a sub-section needs a title and an icon");
    }
  }
}

function checkEntityLinks(contributes: Contributes | undefined, refuse: Refuse): void {
  const linked = new Set<string>();
  for (const [index, link] of (contributes?.entityLinks ?? []).entries()) {
    const at = ["contributes", "entityLinks", index];
    if (linked.has(link.entity)) refuse([...at, "entity"], "an entity has one screen");
    linked.add(link.entity);
    if (!contributes?.screens.some((screen) => screen.path === link.path)) {
      refuse([...at, "path"], "names no screen of the module");
    } else if (link.path.split("/").filter((part) => part.startsWith(":")).length !== 1) {
      refuse([...at, "path"], "needs exactly one :param for the id");
    }
  }
}

function checkTour(contributes: Contributes | undefined, refuse: Refuse): void {
  const tour = contributes?.tour;
  if (!tour) return;
  const at = ["contributes", "tour", "path"];
  if (!contributes.screens.some((screen) => screen.path === "/")) {
    refuse(["contributes", "tour"], "only a module with a screen `/` is in the tour");
  } else if (tour.path.includes(":")) {
    refuse(at, "a step of the tour has no :param");
  } else if (!contributes.screens.some((screen) => screen.path === tour.path)) {
    refuse(at, "names no screen of the module");
  }
}

/** one kind per name and one place per table; a member hangs under the root or under a member named before it */
function checkShares(manifest: Checked, context: z.RefinementCtx): void {
  const refuse: Refuse = (at, message) => {
    context.addIssue({ code: "custom", path: ["shares", ...at], message });
  };
  const kinds = new Set<string>();
  const tables = new Set<string>();
  for (const [index, share] of manifest.shares.entries()) {
    if (kinds.has(share.kind)) refuse([index, "kind"], "a kind is declared once");
    kinds.add(share.kind);
    if (tables.has(share.root.table))
      refuse([index, "root", "table"], "a table belongs to one kind");
    tables.add(share.root.table);
    const above = new Set([share.root.table]);
    for (const [place, member] of share.members.entries()) {
      const at = [index, "members", place];
      if (tables.has(member.table)) refuse([...at, "table"], "a table belongs to one kind");
      if (!above.has(member.parent))
        refuse([...at, "parent"], "is not the root or a member named before");
      tables.add(member.table);
      above.add(member.table);
    }
  }
}

/** The rules of a manifest that no single field can hold */
export function checkManifest(manifest: Checked, context: z.RefinementCtx): void {
  const refuse: Refuse = (at, message) => {
    context.addIssue({ code: "custom", path: ["frontend", ...at], message });
  };
  const contributes = manifest.frontend?.contributes;
  checkSettingKeys(manifest, context);
  checkShares(manifest, context);
  checkFillings(manifest, refuse);
  checkNavigation(contributes, refuse);
  checkEntityLinks(contributes, refuse);
  checkTour(contributes, refuse);
  const needsBundle = filledOf(contributes).some(({ item }) => item.component !== undefined);
  if (needsBundle && manifest.frontend?.entry === undefined) {
    refuse(["entry"], "components need a bundle");
  }
  if (manifest.id.startsWith("mosaic.") && manifest.slug !== manifest.id.slice("mosaic.".length)) {
    context.addIssue({
      code: "custom",
      path: ["slug"],
      message: "slug of a mosaic.* id must match its tail",
    });
  }
}
