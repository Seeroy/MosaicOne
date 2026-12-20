export type ModuleFilling =
  | { kind: "component"; component: string; bundleUrl: string }
  | { kind: "view"; view: string };

/** null for a component of a module without a bundle */
export function fillingOf(
  item: { component: string } | { view: string },
  bundleUrl: string | undefined,
): ModuleFilling | null {
  if ("view" in item) return { kind: "view", view: item.view };
  return bundleUrl === undefined
    ? null
    : { kind: "component", component: item.component, bundleUrl };
}
