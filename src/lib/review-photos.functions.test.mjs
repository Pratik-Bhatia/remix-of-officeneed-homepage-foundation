// Tests for submitReviewWithPhotosCore (src/lib/review-photos.functions.ts)
// with an in-memory fake of the storage + database client -- no network,
// nothing is written anywhere.
// Run with: npx tsx --test src/lib/review-photos.functions.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { submitReviewWithPhotosCore } from "./review-photos.functions";
import { jpegBytes, pngBytes, webpVp8xBytes } from "./review-photos.fixtures.mjs";

const b64 = (bytes) => Buffer.from(bytes).toString("base64");
const photo = (fullBytes = webpVp8xBytes(1600, 1200), thumbBytes = webpVp8xBytes(192, 192)) => ({ full: b64(fullBytes), thumb: b64(thumbBytes) });
const review = {
  productHandle: "premium-pen-set",
  rating: 4,
  title: "Nice gift",
  body: "Well packed and arrived on time.",
  authorName: "Asha",
  authorEmail: "asha@example.com",
};

function fakeClient({ failUploadAt = -1, failReviewInsert = false, failRowsInsert = false } = {}) {
  const state = { files: new Map(), reviews: [], imageRows: [], deletedReviews: [], uploads: 0 };
  const client = {
    state,
    storage: {
      from(bucket) {
        assert.equal(bucket, "review-images");
        return {
          async upload(path, bytes, opts) {
            if (state.uploads++ === failUploadAt) return { error: { message: "boom" } };
            assert.equal(opts.upsert, false);
            state.files.set(path, { bytes, contentType: opts.contentType });
            return { error: null };
          },
          async remove(paths) {
            for (const p of paths) state.files.delete(p);
            return { error: null };
          },
        };
      },
    },
    from(table) {
      return {
        async insert(row) {
          if (table === "product_reviews") {
            if (failReviewInsert) return { error: { message: "rls" } };
            state.reviews.push(row);
          } else if (table === "product_review_images") {
            if (failRowsInsert) return { error: { message: "fk" } };
            state.imageRows.push(...row);
          }
          return { error: null };
        },
        delete() {
          return { eq: async (_col, id) => { state.deletedReviews.push(id); state.reviews = state.reviews.filter((r) => r.id !== id); return { error: null }; } };
        },
      };
    },
  };
  return client;
}

test("1 photo: stores full + thumb, creates a PENDING review and links the photo to it", async () => {
  const client = fakeClient();
  const res = await submitReviewWithPhotosCore({ ...review, photos: [photo()] }, client, () => "rev-1");
  assert.deepEqual(res, { ok: true });
  assert.deepEqual([...client.state.files.keys()].sort(), ["rev-1/0-full.webp", "rev-1/0-thumb.webp"]);
  assert.equal(client.state.files.get("rev-1/0-full.webp").contentType, "image/webp");
  const [r] = client.state.reviews;
  assert.equal(r.id, "rev-1");
  assert.equal(r.status, "pending", "photos are only published after moderation");
  assert.equal(r.is_verified_buyer, false);
  assert.equal(r.product_handle, "premium-pen-set");
  assert.deepEqual(client.state.imageRows, [
    { review_id: "rev-1", product_handle: "premium-pen-set", position: 0, full_path: "rev-1/0-full.webp", thumb_path: "rev-1/0-thumb.webp", width: 1600, height: 1200 },
  ]);
});

test("5 photos of mixed formats: positions 0-4, extensions from the real bytes", async () => {
  const client = fakeClient();
  const photos = [
    photo(),
    photo(jpegBytes(1200, 1600), jpegBytes(192, 192)),
    photo(pngBytes(800, 600), pngBytes(192, 192)),
    photo(),
    photo(),
  ];
  const res = await submitReviewWithPhotosCore({ ...review, photos }, client, () => "rev-5");
  assert.deepEqual(res, { ok: true });
  assert.equal(client.state.files.size, 10);
  assert.deepEqual(client.state.imageRows.map((r) => r.position), [0, 1, 2, 3, 4]);
  assert.equal(client.state.imageRows[1].full_path, "rev-5/1-full.jpg");
  assert.equal(client.state.files.get("rev-5/1-full.jpg").contentType, "image/jpeg");
  assert.equal(client.state.imageRows[2].full_path, "rev-5/2-full.png");
  assert.ok(client.state.imageRows.every((r) => r.review_id === "rev-5" && r.product_handle === "premium-pen-set"));
});

test("rejects more than 5 photos, invalid or disguised files and oversized images -- before storing anything", async () => {
  const cases = [
    [{ photos: Array.from({ length: 6 }, () => photo()) }, /up to 5/],
    [{ photos: [] }, /No photos/],
    [{ photos: [{ full: b64(Buffer.from("<script>alert(1)</script>")), thumb: b64(webpVp8xBytes(192, 192)) }] }, /isn't a valid/],
    [{ photos: [photo(new Uint8Array(Buffer.from("GIF89a" + "x".repeat(40))))] }, /isn't a valid/],
    [{ photos: [photo(new Uint8Array(3 * 1024 * 1024))] }, /too large/],
    [{ photos: [photo(webpVp8xBytes(1600, 1200), webpVp8xBytes(1600, 1200))] }, /could not be processed/],
    [{ rating: 9, photos: [photo()] }, /rating/],
    [{ authorEmail: "nope", photos: [photo()] }, /email/],
  ];
  for (const [override, message] of cases) {
    const client = fakeClient();
    const res = await submitReviewWithPhotosCore({ ...review, ...override }, client, () => "x");
    assert.equal(res.ok, false);
    assert.match(res.error, message);
    assert.equal(client.state.files.size, 0, "nothing stored");
    assert.equal(client.state.reviews.length, 0, "no review created");
  }
});

test("an upload failure rolls back the files already stored and creates no review", async () => {
  const client = fakeClient({ failUploadAt: 3 });
  const res = await submitReviewWithPhotosCore({ ...review, photos: [photo(), photo()] }, client, () => "rev-x");
  assert.equal(res.ok, false);
  assert.equal(client.state.files.size, 0);
  assert.equal(client.state.reviews.length, 0);
});

test("a failed review insert removes the stored files", async () => {
  const client = fakeClient({ failReviewInsert: true });
  const res = await submitReviewWithPhotosCore({ ...review, photos: [photo()] }, client, () => "rev-y");
  assert.equal(res.ok, false);
  assert.equal(client.state.files.size, 0);
});

test("a failed photo-row insert removes the files AND the just-created review", async () => {
  const client = fakeClient({ failRowsInsert: true });
  const res = await submitReviewWithPhotosCore({ ...review, photos: [photo()] }, client, () => "rev-z");
  assert.equal(res.ok, false);
  assert.equal(client.state.files.size, 0);
  assert.deepEqual(client.state.deletedReviews, ["rev-z"]);
  assert.equal(client.state.reviews.length, 0);
});

// ---- getApprovedReviewPhotosCore: the only path photos reach the storefront ----
import { getApprovedReviewPhotosCore } from "./review-photos.functions";

function fakeReadClient({ reviews, images, signFails = false }) {
  const signedPaths = [];
  const query = (rows) => {
    let out = rows;
    const q = {
      select: () => q,
      eq: (col, val) => { out = out.filter((r) => r[col] === val); return q; },
      in: (col, vals) => { out = out.filter((r) => vals.includes(r[col])); return q; },
      order: (col) => { out = [...out].sort((a, b) => a[col] - b[col]); return q; },
      then: (resolve) => resolve({ data: out, error: null }),
    };
    return q;
  };
  return {
    signedPaths,
    from: (table) => query(table === "product_reviews" ? reviews : images),
    storage: {
      from: () => ({
        createSignedUrls: async (paths) => {
          if (signFails) return { data: null, error: { message: "denied" } };
          signedPaths.push(...paths);
          return { data: paths.map((p) => ({ path: p, signedUrl: `https://signed/${p}`, error: null })), error: null };
        },
      }),
    },
  };
}
const img = (review_id, position) => ({ review_id, position, product_handle: "pen", full_path: `${review_id}/${position}-full.webp`, thumb_path: `${review_id}/${position}-thumb.webp`, width: 1200, height: 900 });

test("only APPROVED reviews' photos return revocation-aware URLs, grouped and in upload order", async () => {
  const client = fakeReadClient({
    reviews: [
      { id: "ok-1", product_handle: "pen", status: "approved" },
      { id: "wait-1", product_handle: "pen", status: "pending" },
      { id: "other-product", product_handle: "diary", status: "approved" },
    ],
    images: [img("ok-1", 1), img("ok-1", 0), img("wait-1", 0), img("other-product", 0)],
  });
  const res = await getApprovedReviewPhotosCore("pen", client);
  assert.deepEqual(Object.keys(res), ["ok-1"]);
  assert.deepEqual(res["ok-1"].map((p) => p.thumbUrl), ["/api/review-photo?review=ok-1&position=0&kind=thumb", "/api/review-photo?review=ok-1&position=1&kind=thumb"]);
  assert.equal(res["ok-1"][0].fullUrl, "/api/review-photo?review=ok-1&position=0&kind=full");
  assert.deepEqual(client.signedPaths, [], "no public storage links are issued");
});

test("no approved reviews means no photos; the proxy does not require storage signing", async () => {
  const none = fakeReadClient({ reviews: [{ id: "wait-1", product_handle: "pen", status: "pending" }], images: [img("wait-1", 0)] });
  assert.deepEqual(await getApprovedReviewPhotosCore("pen", none), {});
  assert.deepEqual(none.signedPaths, []);
  const failing = fakeReadClient({ reviews: [{ id: "ok-1", product_handle: "pen", status: "approved" }], images: [img("ok-1", 0)], signFails: true });
  assert.ok((await getApprovedReviewPhotosCore("pen", failing))["ok-1"].length);
});

test("server rejects a full image over 1600x1600 by its real pixel size; exactly 1600 is accepted", async () => {
  const over = await submitReviewWithPhotosCore({ ...review, photos: [photo(webpVp8xBytes(1601, 900))] }, fakeClient(), () => "x");
  assert.equal(over.ok, false);
  assert.match(over.error, /1600/);
  const tall = await submitReviewWithPhotosCore({ ...review, photos: [photo(webpVp8xBytes(900, 2400))] }, fakeClient(), () => "x");
  assert.equal(tall.ok, false);
  const exact = await submitReviewWithPhotosCore({ ...review, photos: [photo(webpVp8xBytes(1600, 1600))] }, fakeClient(), () => "x");
  assert.deepEqual(exact, { ok: true });
});

// ---- cleanupAbandonedReviewPhotosCore ----
import { cleanupAbandonedReviewPhotosCore } from "./review-photos.functions";

function fakeBucketClient({ folders, linked, linkedError = false }) {
  const removed = [];
  return {
    removed,
    from: () => ({ select: () => ({ in: async () => (linkedError ? { data: null, error: { message: "x" } } : { data: linked.map((id) => ({ review_id: id })), error: null }) }) }),
    storage: {
      from: () => ({
        list: async (path) =>
          path === ""
            ? { data: [...Object.keys(folders).map((name) => ({ name, id: null })), { name: "stray.txt", id: "f1" }], error: null }
            : { data: folders[path], error: null },
        remove: async (paths) => (removed.push(...paths), { error: null }),
      }),
    },
  };
}
const NOW = Date.parse("2026-10-28T12:00:00Z");
const ago = (mins) => new Date(NOW - mins * 60_000).toISOString();
const LINKED = "11111111-1111-4111-8111-111111111111";
const ORPHAN_OLD = "22222222-2222-4222-8222-222222222222";
const ORPHAN_NEW = "33333333-3333-4333-8333-333333333333";

test("cleanup removes only old, unlinked review folders -- never linked, recent or foreign ones", async () => {
  const client = fakeBucketClient({
    folders: {
      [LINKED]: [{ name: "0-full.webp", created_at: ago(5000) }],
      [ORPHAN_OLD]: [{ name: "0-full.webp", created_at: ago(120) }, { name: "0-thumb.webp", created_at: ago(120) }],
      [ORPHAN_NEW]: [{ name: "0-full.webp", created_at: ago(2) }],
      "not-a-review-folder": [{ name: "x.png", created_at: ago(9999) }],
    },
    linked: [LINKED],
  });
  const n = await cleanupAbandonedReviewPhotosCore(client, NOW);
  assert.equal(n, 2);
  assert.deepEqual(client.removed.sort(), [`${ORPHAN_OLD}/0-full.webp`, `${ORPHAN_OLD}/0-thumb.webp`]);
});

test("cleanup deletes nothing if it cannot check which folders are linked", async () => {
  const client = fakeBucketClient({ folders: { [ORPHAN_OLD]: [{ name: "0-full.webp", created_at: ago(500) }] }, linked: [], linkedError: true });
  assert.equal(await cleanupAbandonedReviewPhotosCore(client, NOW), 0);
  assert.deepEqual(client.removed, []);
});
