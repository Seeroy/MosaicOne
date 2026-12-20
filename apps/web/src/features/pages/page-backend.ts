import {
  readHomePageData,
  readPageStorage,
  removePageStorage,
  writePageStorage,
} from "@mosaic/api-client";
import { z } from "zod";
import { toProblem } from "@/shared/api/problem";
import { BridgeError, type BridgeFailure, type PageBackend } from "./bridge";

const Json = z.json();

/** A frame the owner allowed data: for which widget, which version of the page and under which names */
export interface PageGrantOf {
  widgetId: string;
  versionId: string;
  names: readonly string[];
}

// the page gets a short code from a fixed list, never hub error text
function failureOf(code: string): BridgeFailure {
  switch (code) {
    case "PAGE_ACCESS_OUTDATED":
      return "access_changed";
    case "PAGE_STORAGE_FULL":
      return "storage_full";
    case "RATE_LIMITED":
      return "rate_limited";
    default:
      return "unavailable";
  }
}

export function pageBackend(
  artifactId: string,
  grant: PageGrantOf | null,
  onOutdated: () => void,
): PageBackend {
  const query = grant ? { versionId: grant.versionId } : {};
  const call = async <T>(request: () => Promise<T>): Promise<T> => {
    try {
      return await request();
    } catch (error: unknown) {
      const failure = failureOf(toProblem(error).code);
      if (failure === "access_changed") onOutdated();
      throw new BridgeError(failure);
    }
  };
  return {
    data: grant
      ? () =>
          call(async () => {
            const { data } = await readHomePageData({
              path: { id: grant.widgetId },
              query: { versionId: grant.versionId },
              throwOnError: true,
            });
            if (data.data === null) throw new BridgeError("unavailable");
            return data.data;
          })
      : null,
    load: () =>
      call(async () => {
        const { data } = await readPageStorage({
          path: { id: artifactId },
          query,
          throwOnError: true,
        });
        return data.entries;
      }),
    save: (key, value) =>
      call(async () => {
        await writePageStorage({
          path: { id: artifactId, key },
          query,
          body: { value: Json.parse(value) },
          throwOnError: true,
        });
      }),
    forget: (key) =>
      call(async () => {
        await removePageStorage({ path: { id: artifactId, key }, query, throwOnError: true });
      }),
  };
}
