import { defineBackend, defineProvider } from "@mosaic/sdk";

/** A provider module for tests: billing in its own unit, an address the owner may change */
export default defineBackend({
  activate(ctx) {
    ctx.ai.providers.register(
      defineProvider({
        id: "acme",
        label: "Acme AI",
        baseUrl: "https://acme.test/v1",
        editableUrl: true,
        reportsCost: true,
        billing: {
          unit: "credits",
          label: "cr.",
          read: (usage) =>
            "credits" in usage && typeof usage.credits === "number" ? usage.credits : null,
        },
      }),
    );
  },
});
