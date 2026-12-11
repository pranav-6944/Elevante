import assert from "node:assert/strict";
import test from "node:test";
import { GOOD_TESTIMONIAL_RATINGS, resolveServicePackages } from "./presets.ts";

test("GOOD_TESTIMONIAL_RATINGS restricts Admin rating options cleanly between 3.0 and 5.0 in 0.5 steps", () => {
  assert.deepEqual(
    GOOD_TESTIMONIAL_RATINGS.map((r) => r.value),
    ["5.0", "4.5", "4.0", "3.5", "3.0"]
  );
});

test("resolveServicePackages falls back cleanly to 3 tiered marketplace scopes", () => {
  const pkgs = resolveServicePackages({
    packagesJson: [],
    title: "Website Development",
    pricingMode: "starting_from",
    startingPriceMinor: 1500000,
    estimatedTimeline: "2–4 weeks",
    deliverables: ["Responsive UI", "SEO Schema", "Handover"],
  });

  assert.equal(pkgs.length, 3);
  assert.equal(pkgs[0].tier, "starter");
  assert.equal(pkgs[0].priceMinor, 1500000);
  assert.equal(pkgs[1].priceMinor, 2625000);
  assert.equal(pkgs[2].priceMinor, null);
});
