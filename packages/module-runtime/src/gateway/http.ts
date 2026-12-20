import { performOutbound } from "../outbound.ts";
import { OutboundRequestSchema } from "../outbound-wire.ts";
import { PermissionDenied } from "../permission-denied.ts";
import { boundUser } from "../user-binding.ts";
import { type Handler, method } from "./method.ts";

export const HTTP_HANDLERS = {
  "http.fetch": method(OutboundRequestSchema, async ({ grants, services }, request) => {
    const listed = grants.permissions.network;
    if (listed.length === 0) {
      throw new PermissionDenied(`${grants.slug} has no permissions.network`);
    }
    // what the account of the call may do, and how often
    await services.admitOutbound(
      { slug: grants.slug, readsWeb: grants.permissions.web },
      boundUser(),
    );
    return performOutbound({ slug: grants.slug, listed, transport: services.outbound }, request);
  }),
} satisfies Record<string, Handler>;
