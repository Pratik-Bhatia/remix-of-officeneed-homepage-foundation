// Run with: npx tsx --test src/lib/whatsapp-enquiry.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  WHATSAPP_ENQUIRY_NUMBER,
  buildProductEnquiryMessage,
  formatVariantOptions,
  isWhatsAppEnquiryEligible,
  whatsappEnquiryUrl,
} from "./whatsapp-enquiry.ts";

test("eligible categories come from Shopify collections; Office Stationery is excluded", () => {
  assert.equal(isWhatsAppEnquiryEligible(["corporate-gifting", "gift-sets"]), true);
  assert.equal(isWhatsAppEnquiryEligible(["perfumes", "european-perfume"]), true);
  assert.equal(isWhatsAppEnquiryEligible(["computer-accessories-1"]), true);
  assert.equal(isWhatsAppEnquiryEligible(["officeneed-exclusive"]), true);
  assert.equal(isWhatsAppEnquiryEligible(["office-stationary", "pen"]), false);
  assert.equal(isWhatsAppEnquiryEligible(["printing-papers"]), false);
  assert.equal(isWhatsAppEnquiryEligible([]), false);
  assert.equal(isWhatsAppEnquiryEligible(undefined), false);
  // also in an eligible category -> offered
  assert.equal(isWhatsAppEnquiryEligible(["office-stationary", "officeneed-exclusive"]), true);
});

test("message matches the approved format with every line present", () => {
  const msg = buildProductEnquiryMessage({
    title: "Premium 2-in-1 Metal Pen & Hook Keychain Gift Set",
    sku: "H935-BLK",
    options: [{ name: "Color", value: "Black" }],
    quantity: 25,
    url: "https://officeneed.store/products/premium-2-in-1-metal-pen-hook-keychain-gift-set",
  });
  assert.equal(
    msg,
    [
      "Hi Officeneed, I have a question about this product:",
      "",
      "• Product: Premium 2-in-1 Metal Pen & Hook Keychain Gift Set",
      "• SKU: H935-BLK",
      "• Variant: Color: Black",
      "• Qty: 25",
      "• Link: https://officeneed.store/products/premium-2-in-1-metal-pen-hook-keychain-gift-set",
      "",
      "Please share more details.",
    ].join("\n"),
  );
});

test("no SKU and no real variant: those lines are omitted, never N/A or undefined", () => {
  for (const sku of [null, undefined, "", "   "]) {
    const msg = buildProductEnquiryMessage({ title: "Armaf Club de Nuit", sku, options: [{ name: "Title", value: "Default Title" }], quantity: 1, url: "u" });
    assert.doesNotMatch(msg, /SKU|Variant|N\/A|undefined|null/);
    assert.match(msg, /• Product: Armaf Club de Nuit\n• Qty: 1\n• Link: u/);
  }
});

test("multiple options read naturally", () => {
  assert.equal(formatVariantOptions([{ name: "Color", value: "Blue" }, { name: "Size", value: "A5" }]), "Color: Blue, Size: A5");
  assert.equal(formatVariantOptions(undefined), "");
});

test("wa.me link uses the business number and a fully URL-encoded message", () => {
  const msg = "Hi & bye?\n• Qty: 2";
  const url = whatsappEnquiryUrl(msg);
  assert.equal(WHATSAPP_ENQUIRY_NUMBER, "919529104734");
  assert.ok(url.startsWith("https://wa.me/919529104734?text="));
  assert.equal(decodeURIComponent(url.split("?text=")[1]), msg);
  assert.doesNotMatch(url.split("?text=")[1], /[ &?\n]/);
});
