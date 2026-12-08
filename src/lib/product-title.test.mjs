// Run with: npx tsx --test src/lib/product-title.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { displayProductTitle, productDisplayTitle } from "./product-title.ts";
import { formatDisplayPrice, formatMoney } from "./shopify.ts";

test("strips the product's own trailing SKU in every separator style", () => {
  assert.equal(displayProductTitle("Premium 3-in-1 Diary, Bottle & Pen Gift Set -  H941", ["H941"]), "Premium 3-in-1 Diary, Bottle & Pen Gift Set");
  assert.equal(displayProductTitle("Premium Leather Diary & Pen Gift Set - Executive Edition -H3139", ["H3139"]), "Premium Leather Diary & Pen Gift Set - Executive Edition");
  assert.equal(displayProductTitle("Premium 4-in-1 Executive Diary, Pen, Keychain & Card Holder Set- H977", ["H977"]), "Premium 4-in-1 Executive Diary, Pen, Keychain & Card Holder Set");
  assert.equal(displayProductTitle("Premium Executive 2-in-1 Metal Pen & PU Keychain Gift Set - H922", ["H922", "H923", "H924"]), "Premium Executive 2-in-1 Metal Pen & PU Keychain Gift Set");
});

test("H-number codes with a typo or sibling SKU are still recognised", () => {
  assert.equal(displayProductTitle("Premium A5 PU Leather Notebook Diary - H1007", ["H1008"]), "Premium A5 PU Leather Notebook Diary");
  assert.equal(displayProductTitle("Premium 6-in-1 Executive Gift Set with 16GB Pendrive - 935", ["H935"]), "Premium 6-in-1 Executive Gift Set with 16GB Pendrive");
});

test("model numbers, pack sizes and specs are never stripped", () => {
  for (const [title, skus] of [
    ["PIXMA G570", []],
    ["Canon imageCLASS MF3010", []],
    ["Epson Magenta 70 ml Ink Bottle T6733 - 673", []],
    ["Cello Gripper Ballpoint Pen - Pack of 10", []],
    ["Steel Vacuum Flask - 500ml H419", []],
    ["BILT Copy Power Paper - A4, 75 gsm, 500 Sheets, White, For home/office use", []],
    ["Logitech M171 Wireless Mouse - 910", ["LOG-M171"]],
  ]) {
    assert.equal(displayProductTitle(title, skus), title.replace(/\s+/g, " ").trim(), title);
  }
});

test("productDisplayTitle reads the product's sku and variantSkus", () => {
  assert.equal(productDisplayTitle({ name: "Metal Keychain - H550", sku: "H550" }), "Metal Keychain");
  assert.equal(productDisplayTitle({ name: "Metal Keychain - H550", variantSkus: ["H550"] }), "Metal Keychain");
  assert.equal(productDisplayTitle({ name: "Metal Keychain - H550" }), "Metal Keychain - H550");
});

test("display prices are whole rupees, rounded to the nearest rupee", () => {
  assert.equal(formatDisplayPrice("5695.25"), "₹5,695");
  assert.equal(formatDisplayPrice("12112.50"), "₹12,113");
  assert.equal(formatDisplayPrice(5462.5), "₹5,463");
  assert.equal(formatDisplayPrice("11210.0"), "₹11,210");
  assert.equal(formatDisplayPrice("not a number"), "");
});

test("formatMoney (cart, totals, orders) still keeps paise", () => {
  assert.equal(formatMoney("5695.25", "INR"), "₹5,695.25");
  assert.equal(formatMoney(280, "INR"), "₹280");
});
