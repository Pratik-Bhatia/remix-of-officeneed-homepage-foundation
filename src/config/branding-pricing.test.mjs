// Run with: npx tsx --test src/config/branding-pricing.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { brandingChargeFor, brandingChargesFor, brandingCartLines, BRANDING_VARIANTS, BRANDING_LINE_PROPERTY } from "./branding-pricing.ts";

test("brief's scenarios: charge per customer type, method and quantity", () => {
  const cases = [
    ["b2c", "Laser Engraving", 1, 20],
    ["b2c", "Laser Engraving", 10, 200],
    ["b2c", "UV Printing", 1, 500],
    ["b2c", "UV Printing", 10, 500],
    ["b2c", "UV Printing", 50, 500],
    ["b2b", "Laser Engraving", 10, 150],
    ["b2b", "UV Printing", 10, 200],
    ["b2b", "UV Printing", 50, 1000],
    ["b2b", "Laser Engraving", 50, 750],
    ["b2c", "Laser Engraving", 5, 100],
  ];
  for (const [type, method, qty, expected] of cases) {
    assert.equal(brandingChargeFor(method, qty, type).total, expected, `${type} ${method} x${qty}`);
  }
});

test("B2C UV is a fixed setup charge shown with its effective per-unit cost", () => {
  for (const [qty, perUnit] of [[1, 500], [5, 100], [10, 50], [20, 25], [50, 10]]) {
    const c = brandingChargeFor("UV Printing", qty, "b2c");
    assert.equal(c.model, "per-order");
    assert.equal(c.total, 500);
    assert.equal(c.effectivePerUnit, perUnit);
  }
  assert.equal(brandingChargeFor("UV Printing", 3, "b2c").effectivePerUnit, 166.67);
});

test("gift sets: one charge per branded component", () => {
  const r = brandingChargesFor(["UV Printing", "Laser Engraving"], 10, "b2c");
  assert.equal(r.total, 500 + 200);
  assert.equal(brandingChargesFor(["Laser Engraving", "Laser Engraving"], 10, "b2b").total, 300);
});

test("Shopify lines: unconfigured variants refuse (never a silent free charge)", () => {
  assert.equal(brandingCartLines(["Laser Engraving"], 10, "b2c", "Pen"), null);
});

test("Shopify lines: per-unit lines carry the units, the B2C UV setup is one line, merged per variant", () => {
  Object.assign(BRANDING_VARIANTS, { laserPerUnit: "gid://L", uvSetup: "gid://UVS", uvPerUnit: "gid://UVU" });
  try {
    assert.deepEqual(brandingCartLines(["Laser Engraving"], 10, "b2c", "Pen").map((l) => [l.merchandiseId, l.quantity]), [["gid://L", 10]]);
    assert.deepEqual(brandingCartLines(["UV Printing"], 50, "b2c", "Pen").map((l) => [l.merchandiseId, l.quantity]), [["gid://UVS", 1]]);
    assert.deepEqual(brandingCartLines(["UV Printing"], 50, "b2b", "Pen").map((l) => [l.merchandiseId, l.quantity]), [["gid://UVU", 50]]);
    assert.deepEqual(brandingCartLines(["Laser Engraving", "Laser Engraving"], 10, "b2c", "Set").map((l) => [l.merchandiseId, l.quantity]), [["gid://L", 20]]);
    const [line] = brandingCartLines(["Laser Engraving"], 3, "b2c", "Pen");
    assert.deepEqual(line.attributes, [{ key: BRANDING_LINE_PROPERTY, value: "Laser Engraving" }, { key: "Branding for", value: "Pen" }]);
  } finally {
    Object.assign(BRANDING_VARIANTS, { laserPerUnit: null, uvSetup: null, uvPerUnit: null });
  }
});
