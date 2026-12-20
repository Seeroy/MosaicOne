import { RequestContext } from "@mosaic/core";
import type { ServerView } from "@mosaic/extensions";

type ServerDetails = Record<string, string | boolean | null | string[]>;

/** names the server in the audit line of the route, with where its check stands */
export function noteServer(view: ServerView, details?: ServerDetails): ServerView {
  RequestContext.auditNote({
    resourceId: view.id,
    resourceName: view.title,
    details: { status: view.checking ? "checking" : view.status, ...details },
  });
  return view;
}
