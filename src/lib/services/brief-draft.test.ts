import assert from "node:assert/strict";
import test from "node:test";
import {
  buildBriefDraftStorageKey,
  hasNonEmptyDraftResponses,
  sanitizeDraftResponses,
} from "./brief-draft.ts";

test("brief draft helpers normalize storage keys and omit empty or file fields cleanly", () => {
  assert.equal(
    buildBriefDraftStorageKey("Website-Development"),
    "elevante:brief-draft:website-development"
  );

  const cleaned = sanitizeDraftResponses(
    {
      pages: "6",
      notes: "   ",
      agreed: true,
      unchecked: false,
      features: ["seo", "cms"],
      emptyTags: [],
      specUpload: ["secret.pdf"],
    },
    new Set(["specUpload"])
  );

  assert.deepEqual(cleaned, {
    pages: "6",
    agreed: true,
    features: ["seo", "cms"],
  });
  assert.equal(hasNonEmptyDraftResponses(cleaned), true);
  assert.equal(hasNonEmptyDraftResponses({ notes: " ", unchecked: false, tags: [] }), false);
});
