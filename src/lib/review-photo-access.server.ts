import { createHmac, timingSafeEqual } from "node:crypto";
import { REVIEW_PHOTO_BUCKET } from "./review-photos";

function signature(value: string): string | null {
  const key = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  return key ? createHmac("sha256", key).update(`review-photo:${value}`).digest("hex") : null;
}

/** Issued only after the existing moderator role check; expires in five minutes. */
export function adminReviewPhotoUrl(review: string, position: number, kind: "thumb" | "full"): string | null {
  const expires = Math.floor(Date.now() / 1000) + 300;
  const token = signature(`${review}:${position}:${kind}:${expires}`);
  return token ? `/api/review-photo?review=${encodeURIComponent(review)}&position=${position}&kind=${kind}&expires=${expires}&token=${token}` : null;
}

/** Current status is checked for every request. Never redirect to a storage URL. */
export async function serveReviewPhoto(url: URL, client: any): Promise<Response> {
  const headers = { "Cache-Control": "private, no-store, max-age=0", "X-Content-Type-Options": "nosniff" };
  const deny = () => new Response("Photo unavailable", { status: 404, headers });
  const review = url.searchParams.get("review") ?? "";
  const kind = url.searchParams.get("kind");
  const position = Number(url.searchParams.get("position") ?? -1);
  if (!/^[0-9a-f-]{36}$/i.test(review) || (kind !== "thumb" && kind !== "full") || !Number.isInteger(position) || position < 0 || position > 4) return deny();
  const { data: row, error } = await client.from("product_reviews").select("status").eq("id", review).maybeSingle();
  if (error || !row || !["approved", "pending"].includes(row.status)) return deny();
  if (row.status !== "approved") {
    const expires = Number(url.searchParams.get("expires"));
    const token = url.searchParams.get("token") ?? "";
    const expected = signature(`${review}:${position}:${kind}:${expires}`);
    if (!Number.isInteger(expires) || expires < Date.now() / 1000 || expires > Date.now() / 1000 + 300 || !expected || !/^[a-f0-9]{64}$/.test(token) || !timingSafeEqual(Buffer.from(expected), Buffer.from(token))) return deny();
  }
  const { data: photo, error: photoError } = await client.from("product_review_images").select("thumb_path, full_path").eq("review_id", review).eq("position", position).maybeSingle();
  if (photoError || !photo) return deny();
  const { data: blob, error: downloadError } = await client.storage.from(REVIEW_PHOTO_BUCKET).download(kind === "thumb" ? photo.thumb_path : photo.full_path);
  if (downloadError || !blob) return deny();
  // Recheck after download in case moderation raced the storage request.
  const { data: current, error: currentError } = await client.from("product_reviews").select("status").eq("id", review).maybeSingle();
  if (currentError || !current || current.status !== row.status) return deny();
  return new Response(blob, { headers: { ...headers, "Content-Type": blob.type || "image/webp" } });
}

/** Delete the public source of authorization even if storage cleanup fails. */
export async function rejectReviewCore(id: string, client: any): Promise<{ ok: true; cleanupFailed: boolean }> {
  const { data: images, error: lookupError } = await client.from("product_review_images").select("thumb_path, full_path").eq("review_id", id);
  const { error: deleteError } = await client.from("product_reviews").delete().eq("id", id);
  if (deleteError) throw new Error("Unable to reject review.");
  let cleanupFailed = Boolean(lookupError);
  const paths = (images ?? []).flatMap((i: { thumb_path: string; full_path: string }) => [i.thumb_path, i.full_path]);
  if (paths.length) {
    try {
      const { error } = await client.storage.from(REVIEW_PHOTO_BUCKET).remove(paths);
      cleanupFailed ||= Boolean(error);
    } catch { cleanupFailed = true; }
  }
  if (cleanupFailed) console.error("[admin-reviews] Review rejected; stored photo cleanup failed.");
  return { ok: true, cleanupFailed };
}
