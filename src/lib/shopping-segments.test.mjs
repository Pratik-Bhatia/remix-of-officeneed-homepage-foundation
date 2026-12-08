// Run with: npx tsx --test src/lib/shopping-segments.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { businessRailFilters, selectBusinessProducts } from "./bestsellers.ts";
import {
  BUSINESS_PATHWAY_LINKS,
  PERSONAL_PATHWAY_LINKS,
  isBusinessProduct,
  isLuxuryProduct,
  isShoppingSegment,
  liveLinks,
  productInSegment,
  selectGiftingCollections,
  selectLuxuryProducts,
} from "./shopping-segments.ts";

const p = (slug, handles, name = slug) => ({ slug, name, collectionHandles: handles });
const mouse = p("mouse", ["computer-accessories-1"]);
const paper = p("copier-paper", ["printing-papers"]);
const giftset = p("gift-set", ["gift-sets"]);
const exclusive = p("excl", ["officeneed-exclusive"]);
const armani = p("armani", ["perfumes", "european-perfume"]);
const oud = p("oud", ["perfumes", "eastern-perfume"]);
const perfumeSet = p("perfume-set", ["perfumes", "perfume-gift-set-1"]);
const deodorant = p("deo", ["perfumes", "body-deodorant"]);
const unmapped = p("unmapped", [], "Luxury Perfume Gift Set Pen");
const catalogue = [armani, mouse, oud, paper, perfumeSet, giftset, deodorant, exclusive, unmapped];
const slugs = (xs) => xs.map((x) => x.slug);

test("Popular for Business never contains a fragrance, in any tab", () => {
  for (const tab of ["All", "Corporate Gifting", "Computer Peripherals"]) {
    const out = slugs(selectBusinessProducts(catalogue, tab));
    for (const s of ["armani", "oud", "perfume-set", "deo"]) assert.ok(!out.includes(s), `${tab} contains ${s}`);
  }
});

test("Popular for Business has exactly three tabs -- no Office Stationery", () => {
  assert.deepEqual(businessRailFilters, ["All", "Corporate Gifting", "Computer Peripherals"]);
});

test("All Business excludes every Office Stationery product, including ones that share another collection", () => {
  const ledger = p("ledger-paper", ["office-stationary"]);
  const springFile = p("spring-file", ["office-stationary", "files-and-folders", "officeneed-exclusive"]);
  const statGift = p("stationery-gift", ["gift-sets", "pen"]); // in a business AND a stationery collection
  const out = slugs(selectBusinessProducts([paper, ledger, springFile, statGift, giftset, mouse, exclusive], "All"));
  assert.deepEqual(out, ["gift-set", "mouse"]);
  for (const s of ["copier-paper", "ledger-paper", "spring-file", "stationery-gift"]) assert.ok(!out.includes(s), s);
});

test("the single-category tabs keep their existing behaviour", () => {
  const statGift = p("stationery-gift", ["gift-sets", "pen"]);
  assert.deepEqual(slugs(selectBusinessProducts([giftset, statGift, mouse, paper], "Corporate Gifting")), ["gift-set", "stationery-gift"]);
  assert.deepEqual(slugs(selectBusinessProducts([giftset, mouse, paper], "Computer Peripherals")), ["mouse"]);
});

test("Personal & Luxury shows perfume collections only -- no stationery, hardware or deodorant", () => {
  assert.deepEqual(slugs(selectLuxuryProducts(catalogue, "All")), ["armani", "oud", "perfume-set"]);
  assert.deepEqual(slugs(selectLuxuryProducts(catalogue, "Middle Eastern Perfume")), ["oud"]);
  assert.deepEqual(slugs(selectLuxuryProducts(catalogue, "Perfume Gift Set")), ["perfume-set"]);
});

test("classification uses Shopify collections only, never names", () => {
  assert.equal(isBusinessProduct(unmapped.collectionHandles), false);
  assert.equal(isLuxuryProduct(unmapped.collectionHandles), false);
  assert.equal(isBusinessProduct(exclusive.collectionHandles), true);
  assert.equal(isLuxuryProduct(deodorant.collectionHandles), false);
});

test("the business segment listing covers every business category and no fragrance", () => {
  const inBusiness = catalogue.filter((x) => productInSegment(x, "business"));
  assert.deepEqual(slugs(inBusiness), ["mouse", "copier-paper", "gift-set", "excl"]);
  assert.equal(isShoppingSegment("business"), true);
  assert.equal(isShoppingSegment("personal"), false);
  assert.equal(isShoppingSegment("__proto__"), false);
});

test("curated links and tiles appear only once their Shopify collection exists", () => {
  const today = new Set(["corporate-gifting", "office-stationary", "computer-accessories", "perfumes", "perfume-gift-set-1", "gift-sets", "luxury-pens", "diaries", "bags"]);
  assert.deepEqual(liveLinks(BUSINESS_PATHWAY_LINKS, today).map((l) => l.label), ["Corporate Gifting", "Office Stationery", "Computer Peripherals"]);
  assert.deepEqual(liveLinks(PERSONAL_PATHWAY_LINKS, today).map((l) => l.label), ["Perfumes & Fragrances", "Perfume Gift Sets"]);
  assert.deepEqual(selectGiftingCollections(today).map((l) => l.handle), ["gift-sets", "luxury-pens", "diaries", "bags"]);

  const later = new Set([...today, "executive-cxo-gifting", "employee-welcome-kits", "customized-corporate-gifts"]);
  assert.deepEqual(selectGiftingCollections(later).map((l) => l.handle), ["executive-cxo-gifting", "employee-welcome-kits", "customized-corporate-gifts", "gift-sets"]);
  assert.ok(liveLinks(BUSINESS_PATHWAY_LINKS, later).some((l) => l.label === "Customized Merchandise"));
});

test("collectionInSegment: business categories and their subcategories stay in Business Products", async () => {
  const { collectionInSegment } = await import("./shopping-segments.ts");
  for (const h of ["corporate-gifting", "gift-sets", "office-stationary", "files-and-folders", "computer-accessories", "computer-accessories-1", "officeneed-exclusive", "featured-exclusives"]) {
    assert.equal(collectionInSegment(h, "business"), true, h);
  }
  for (const h of ["perfumes", "european-perfume", "body-deodorant", "not-a-collection"]) {
    assert.equal(collectionInSegment(h, "business"), false, h);
  }
});
