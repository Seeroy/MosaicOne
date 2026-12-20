import { describe, expect, test } from "bun:test";
import type { ModulePackageReview } from "@mosaic/api-client";
import { confirmationsOf, lacksConsent } from "./consents.ts";
import { type Choice, NO_CHOICE } from "./model.ts";

const review: ModulePackageReview = {
  moduleId: "acme.a",
  name: { ru: "A", en: "A" },
  description: { ru: "A", en: "A" },
  version: "1.1.0",
  sha256: "a",
  installedVersion: "1.0.0",
  trust: "isolated",
  signature: "unsigned",
  publisherKey: null,
  official: false,
  signatureConcern: "unsigned",
  coreFits: true,
  engine: ">=0.0.0",
  requires: [],
  permissions: [{ id: "notify", items: [], elevated: false, limit: null, added: true }],
  removed: [],
  ownScreens: false,
};

const yes: Choice = {
  ...NO_CHOICE,
  included: true,
  confirmUnsigned: true,
  confirmPermissions: true,
};

describe("consents", () => {
  test("every warning needs its own yes, the promotion of an unsigned package too", () => {
    expect(lacksConsent(review, { ...yes, confirmUnsigned: false })).toBe(true);
    expect(lacksConsent(review, { ...yes, confirmPermissions: false })).toBe(true);
    expect(lacksConsent(review, yes)).toBe(false);
    expect(lacksConsent(review, { ...yes, trusted: true })).toBe(true);
    expect(lacksConsent(review, { ...yes, trusted: true, confirmTrustUnsigned: true })).toBe(false);
  });

  test("no flag goes out for a warning that was not there", () => {
    const clean: ModulePackageReview = {
      ...review,
      installedVersion: null,
      signatureConcern: null,
    };
    expect(confirmationsOf(clean, yes)).toEqual({
      confirmUnsigned: false,
      confirmPermissions: false,
    });
  });
});
