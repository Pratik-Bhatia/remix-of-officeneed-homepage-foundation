import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { ReviewPhotoClient } from "@/lib/review-photo-schema";

async function assertAdmin(context: { supabase: any; userId: string }) {
  const { data, error } = await context.supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", context.userId)
    .eq("role", "admin")
    .maybeSingle();
  if (error) throw new Error("Unable to verify admin access");
  if (!data) throw new Error("Forbidden: admin access required");
}

export const listPendingReviews = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as any);
    // Reviewer emails are column-restricted for regular users; admins read
    // them here through the service role after the admin check above.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("product_reviews")
      .select("id, product_handle, rating, title, body, author_name, author_email, is_verified_buyer, status, created_at")
      .eq("status", "pending")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    const reviews = (data ?? []) as any[];

    // Attach each pending review's photos (short-lived signed URLs) so the
    // moderator sees exactly what approving would publish.
    const ids = reviews.map((r) => r.id);
    if (ids.length) {
      const { data: images } = await (supabaseAdmin as unknown as ReviewPhotoClient)
        .from("product_review_images")
        .select("review_id, position, thumb_path, full_path")
        .in("review_id", ids)
        .order("position", { ascending: true });
      if (images?.length) {
        const { adminReviewPhotoUrl } = await import("./review-photo-access.server");
        for (const r of reviews) {
          r.photos = images
            .filter((i) => i.review_id === r.id)
            .map((i) => ({ thumbUrl: adminReviewPhotoUrl(i.review_id, i.position, "thumb"), fullUrl: adminReviewPhotoUrl(i.review_id, i.position, "full") }))
            .filter((p) => p.thumbUrl && p.fullUrl);
        }
      }
    }

    // Housekeeping on each moderation visit: delete photo files abandoned
    // by an interrupted submission (never anything linked to a review).
    try {
      const { cleanupAbandonedReviewPhotosCore } = await import("@/lib/review-photos.functions");
      const removed = await cleanupAbandonedReviewPhotosCore(supabaseAdmin as any);
      if (removed) console.log(`[admin-reviews] removed ${removed} abandoned review photo file(s)`);
    } catch (err) {
      console.error("[admin-reviews] abandoned photo cleanup failed", err);
    }
    return reviews;
  });

export const approveReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => {
    if (!input?.id) throw new Error("Review id is required");
    return input;
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context as any);
    const { error } = await (context as any).supabase
      .from("product_reviews")
      .update({ status: "approved" })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const rejectReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => {
    if (!input?.id) throw new Error("Review id is required");
    return input;
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context as any);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { rejectReviewCore } = await import("./review-photo-access.server");
    return rejectReviewCore(data.id, supabaseAdmin as any);
  });
