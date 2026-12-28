import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { serveReviewPhoto, rejectReviewCore, adminReviewPhotoUrl } from "./review-photo-access.server";
import { getAdminFileLinksCore } from "./admin-files.server";
import { privateQuoteAssetRef, quoteAssetPathFromUrl } from "./quote-assets.server";

const ID = "11111111-1111-4111-8111-111111111111";
const url = () => new URL(`https://example.test/api/review-photo?review=${ID}&position=0&kind=thumb`);
function reviewClient(status = "approved", cleanupFails = false) {
  let current = status, downloads = 0;
  return { get downloads() { return downloads; }, revoke() { current = null; },
    from(table) {
      return { select: () => {
        const q = { eq: () => q, maybeSingle: async () => ({ data: table === "product_reviews" ? (current ? { status: current } : null) : { thumb_path: "t.webp", full_path: "f.webp" }, error: null }),
          then: (resolve) => resolve({ data: [{ thumb_path: "t.webp", full_path: "f.webp" }], error: null }) };
        return q;
      }, delete: () => ({ eq: async () => { current = null; return { error: null }; } }) };
    },
    storage: { from: () => ({ download: async () => { downloads++; return { data: new Blob(["image"], { type: "image/webp" }), error: null }; }, remove: async () => ({ error: cleanupFails ? { message: "failed" } : null }) }) },
  };
}

test("public approved photo responds with bytes, no redirect or cache", async () => {
  const client = reviewClient();
  const response = await serveReviewPhoto(url(), client);
  assert.equal(response.status, 200);
  assert.equal(await response.text(), "image");
  assert.equal(response.headers.get("Cache-Control"), "private, no-store, max-age=0");
  assert.equal(response.headers.get("Location"), null);
});

test("the same review URL stops working after rejection even if file cleanup fails", async () => {
  const client = reviewClient("approved", true);
  assert.equal((await serveReviewPhoto(url(), client)).status, 200);
  assert.deepEqual(await rejectReviewCore(ID, client), { ok: true, cleanupFailed: true });
  assert.equal((await serveReviewPhoto(url(), client)).status, 404);
  assert.equal(client.downloads, 1, "revoked request never touches storage");
});

test("pending, rejected and missing reviews are inaccessible without moderator authorization", async () => {
  for (const status of ["pending", "rejected", null]) {
    const client = reviewClient(status);
    assert.equal((await serveReviewPhoto(url(), client)).status, 404);
    assert.equal(client.downloads, 0);
  }
});

test("moderator capability is scoped to review/position/type, expires, and cannot override rejection", async () => {
  process.env["SUPABASE_SERVICE_ROLE_KEY"] = "test-only-not-a-real-key";
  const signed = adminReviewPhotoUrl(ID, 0, "thumb");
  const target = new URL(signed, "https://example.test");
  assert.equal((await serveReviewPhoto(target, reviewClient("pending"))).status, 200);
  target.searchParams.set("position", "1");
  assert.equal((await serveReviewPhoto(target, reviewClient("pending"))).status, 404);
  target.searchParams.set("position", "0");
  target.searchParams.set("expires", "1");
  assert.equal((await serveReviewPhoto(target, reviewClient("pending"))).status, 404);
  assert.equal((await serveReviewPhoto(new URL(signed, "https://example.test"), reviewClient("rejected"))).status, 404);
  delete process.env["SUPABASE_SERVICE_ROLE_KEY"];
});

test("private references carry no bearer authorization but remain readable by private paid-order processing", () => {
  const path = "buy-now/my logo.png";
  const ref = privateQuoteAssetRef(path);
  assert.equal(ref.startsWith("https://"), false);
  assert.equal(quoteAssetPathFromUrl(ref), path);
  assert.equal(quoteAssetPathFromUrl("https://example.test/storage/v1/object/sign/corporate-quote-assets/buy-now/logo.png?token=old"), "buy-now/logo.png");
});

test("admin enquiry links are restricted to files on the selected record and expire in five minutes", async () => {
  const signed = [];
  const client = { from(table) {
    const q = { select: () => q, eq: (column, id) => {
      if (column === "id" || column === "enquiry_id") assert.equal(id, "enquiry-a");
      return q;
    }, maybeSingle: async () => ({ data: { status: "new", request_pdf_path: "a/pdf.pdf" }, error: null }),
      then: (resolve) => resolve({ data: [{ storage_path: "a/file.png", file_name: "Artwork" }], error: null }) };
    return q;
  }, storage: { from: () => ({ createSignedUrl: async (path, ttl) => { signed.push([path, ttl]); return { data: { signedUrl: `https://example.test/${path}` }, error: null }; } }) } };
  assert.equal((await getAdminFileLinksCore(client, "enquiry", "enquiry-a")).length, 2);
  assert.deepEqual(signed, [["a/pdf.pdf", 300], ["a/file.png", 300]]);
});

test("revoked or missing file records issue no links", async () => {
  for (const record of [null, { status: "cancelled", request_pdf_path: "secret" }]) {
    const client = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: record, error: null }) }) }) }), storage: { from: () => { throw new Error("must not sign"); } } };
    assert.deepEqual(await getAdminFileLinksCore(client, "enquiry", "a"), []);
  }
});

const payloads = [];
mock.module("resend", { namedExports: { Resend: class { emails = { send: async (payload, options) => { payloads.push({ payload, options }); return { data: { id: "test" }, error: null }; } }; } } });
const { sendBusinessApplicationNotification } = await import("./email-service");
test("business notification reuses sender, goes to the staff inbox, and includes no attachments", async () => {
  process.env["RESEND_API_KEY"] = "test-only-not-a-real-key";
  assert.equal(await sendBusinessApplicationNotification({ companyName: "<img src=x>", gstNumber: "27AAAAA0000A1Z5", customerId: "customer-a" }), true);
  assert.equal(payloads[0].payload.to, "marketing@officeneed.in");
  assert.equal(payloads[0].payload.attachments, undefined);
  assert.ok(!payloads[0].payload.html.includes("<img src=x>"));
  assert.equal(payloads[0].options.idempotencyKey, "business-application-customer-a");
  delete process.env["RESEND_API_KEY"];
});
