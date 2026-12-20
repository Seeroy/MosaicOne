/** the core never reads the thing, the manifest of its module only says which screen shows it */
export interface EntityRef {
  /** the id of the module, such as `mosaic.reminders` */
  module: string;
  /** the kind of thing, the module's own word for it */
  entity: string;
  id: string;
}

/** A reference as it is written on a notification, a calendar item or a search hit */
// an alias, so it fits the JSON columns the core stores it in
export type PointedRef = { type: string; id: string };

/** The `type` a reference carries on a notification, a schedule or a calendar item */
export const refType = (module: string, entity: string): string => `${module}/${entity}`;

export const ENTITY_REF_TYPE = /^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)+\/[a-z][a-z0-9-]*$/;

/** The reverse of `refType`; null for a type that names no entity of a module */
export function parseRefType(type: string): { module: string; entity: string } | null {
  if (!ENTITY_REF_TYPE.test(type)) return null;
  const at = type.indexOf("/");
  return { module: type.slice(0, at), entity: type.slice(at + 1) };
}
