// Run with: npx tsx --test src/lib/filters.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { productMatchesFilters, normalizeFilterValue, deriveFilterAttributes, buildFilterGroups } from "./filters.ts";

const node = (title, tags) => ({ title, tags, description: "" });
const prod = (title, tags) => ({ title, priceAmount: 1000, filterAttributes: deriveFilterAttributes(node(title, tags), "Computer Peripherals") });
// Mirrors real tag shapes seen in the live catalogue.
const printer = prod("PIXMA G3770", ["printer"]);
const mouse = prod("Logitech M185 Wireless Mouse", ["Bluetooth", "Mouse", "Wireless"]);
const mouseOnly = prod("Logitech M170 Wireless Mouse", ["Mouse"]);
const keyboard = prod("Dell KM3322W", ["Bluetooth", "Keyboard", "Wireless"]);
const all = [printer, mouse, mouseOnly, keyboard];
const run = (f) => all.filter((p) => productMatchesFilters(p, f)).map((p) => p.title);

test("normalises case and whitespace", () => {
  assert.equal(normalizeFilterValue("  Wireless   Combo "), "wireless combo");
  assert.deepEqual(prod("x", ["Mouse", "mouse ", "WIRELESS"]).filterAttributes, { connectivity: ["wireless"], type: ["mouse"] });
});
test("different groups combine with AND", () => {
  assert.deepEqual(run({ type: ["mouse"], connectivity: ["wireless"] }), [mouse.title]);
});
test("options within one group combine with OR", () => {
  assert.deepEqual(run({ type: ["printer", "mouse"] }), [printer.title, mouse.title, mouseOnly.title]);
  assert.deepEqual(run({ type: ["printer", "mouse"], connectivity: ["bluetooth"] }), [mouse.title]);
});
test("product missing an attribute does not match that group", () => {
  assert.deepEqual(run({ type: ["printer"], connectivity: ["wireless"] }), []);
});
test("three groups and legacy-cased values", () => {
  assert.deepEqual(run({ type: ["Keyboard"], connectivity: ["Wireless", "bluetooth"], price: ["x"] }).length, 0);
  assert.deepEqual(run({ type: ["Keyboard"], connectivity: ["Wireless"] }), [keyboard.title]);
});
test("no active filters returns everything", () => {
  assert.equal(run({}).length, all.length);
});
test("cased duplicates collapse into one option", () => {
  const g = buildFilterGroups("Computer Peripherals", [prod("a", ["Mouse"]), prod("b", ["mouse"])]);
  assert.deepEqual(g.find((x) => x.id === "type").options, [{ value: "mouse", label: "Mouse" }]);
});

// ---- Brand (Shopify vendor) ----
import { facetCounts } from "./filters.ts";
const frag = (title, vendor, tags = [], price = 1000) => ({
  title, priceAmount: price,
  filterAttributes: deriveFilterAttributes({ title, vendor, tags, description: "" }, "Fragrance Gifting"),
});
const armaf = frag("Club de Nuit", "Armaf", ["Men Deodorant"], 1200);
const armaf2 = frag("Untold", "armaf ", [], 2500);
const versace = frag("Eros", "Versace", ["Women Deodorant"], 4000);
const blank = frag("Unbranded", "  ", [], 900);
const fragAll = [versace, armaf, blank, armaf2];

test("brand comes from the vendor only: trimmed, never blank, never from the title", () => {
  assert.deepEqual(armaf.filterAttributes.brand, ["Armaf"]);
  assert.equal(blank.filterAttributes.brand, undefined);
  assert.equal(frag("Armani Acqua di Gio", "", []).filterAttributes.brand, undefined);
  // no brand kind for Officeneed Exclusive
  assert.equal(deriveFilterAttributes({ title: "x", vendor: "OFFICENEED", tags: [] }, "Officeneed Exclusive").brand, undefined);
});

test("brand options: unique (case-insensitive), alphabetical, no blank option", () => {
  const g = buildFilterGroups("Fragrance Gifting", fragAll).find((x) => x.id === "brand");
  assert.deepEqual(g.options.map((o) => o.label), ["Armaf", "Versace"]);
});

test("brand group is hidden while a view has only one brand", () => {
  assert.equal(buildFilterGroups("Fragrance Gifting", [armaf, armaf2]).some((x) => x.id === "brand"), false);
  assert.equal(buildFilterGroups("Corporate Gifting", [{ filterAttributes: { brand: ["OFFICENEED"] } }]).some((x) => x.id === "brand"), false);
});

test("multi-select brands combine with OR, and AND with other groups", () => {
  const pick = (f) => fragAll.filter((p) => productMatchesFilters(p, f)).map((p) => p.title);
  assert.deepEqual(pick({ brand: ["Armaf", "Versace"] }), ["Eros", "Club de Nuit", "Untold"]);
  assert.deepEqual(pick({ brand: ["Armaf"], gender: ["men"] }), ["Club de Nuit"]);
});

test("brand counts follow the other active filters, not the brand selection itself", () => {
  const buckets = [{ value: "under_2000", test: (a) => a < 2000 }];
  const counts = (f) => Object.fromEntries(facetCounts(fragAll, f, buckets, "brand"));
  assert.deepEqual(counts({}), { versace: 1, armaf: 2 });
  assert.deepEqual(counts({ brand: ["Armaf"] }), { versace: 1, armaf: 2 }); // siblings stay pickable
  assert.deepEqual(counts({ gender: ["women"] }), { versace: 1 });           // armaf drops to 0
  assert.deepEqual(counts({ price: ["under_2000"] }), { armaf: 1 });
});
