import type { LoginPort } from "../ports/access.ts";

/** for a bot under test that is never asked to sign anybody in */
export const NO_SIGN_IN: LoginPort = {
  open: async () => ({ kind: "expired" }),
  answer: async () => null,
  decline: async () => "expired",
};
