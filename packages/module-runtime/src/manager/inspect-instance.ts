import type { Manifest } from "@mosaic/sdk";
import { checkAsks } from "../asks.ts";
import { missingViews } from "../contributions.ts";
import { canSubscribe, type ModuleGrants } from "../grants.ts";
import type { CalendarLayerInfo, ModuleDescription, ModuleInstance } from "../instance.ts";
import { PermissionDenied } from "../permission-denied.ts";

/** What a started module says it contributes, checked against its manifest */
export async function inspectInstance(
  instance: ModuleInstance,
  manifest: Manifest,
  grants: ModuleGrants,
): Promise<{ description: ModuleDescription; layers: CalendarLayerInfo[] }> {
  const { slug } = grants;
  const description = await instance.describe();
  // the host checked these against its own copy of the manifest; the core's word is the one that counts
  for (const type of description.subscriptions) {
    if (!canSubscribe(grants, type)) {
      throw new PermissionDenied(
        `${slug} subscribes to ${type} without permissions.events.subscribe`,
      );
    }
  }
  const declared = manifest.shares.map((share) => share.kind);
  const unnamed = declared.filter((kind) => !description.shares.includes(kind));
  if (unnamed.length > 0) {
    throw new Error(`${slug} declares shares it does not register: ${unnamed.join(", ")}`);
  }
  const layers = await instance.calendarLayers();
  const missing = missingViews(manifest, description.views);
  if (missing.length > 0) {
    throw new Error(`${slug} shows views its code does not register: ${missing.join(", ")}`);
  }
  // without a screen of one thing a linked record could not be opened
  const shown = new Set(manifest.frontend?.contributes.entityLinks?.map((link) => link.entity));
  const nowhere = description.linkables.filter((kind) => !shown.has(kind.entity));
  if (nowhere.length > 0) {
    throw new Error(
      `${slug} links records without frontend.contributes.entityLinks: ${nowhere.map((kind) => kind.entity).join(", ")}`,
    );
  }
  checkAsks(manifest, description.asks, description.tools, [
    ...description.routes.map((route) => route.records),
    ...description.entities.map((entity) => entity.recordedAs),
  ]);
  return { description, layers };
}
