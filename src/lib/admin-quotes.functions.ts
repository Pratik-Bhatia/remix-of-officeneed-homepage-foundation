import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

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

export const listCorporateQuotes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as any);
    const { data, error } = await (context as any).supabase
      .from("corporate_quote_requests")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    const { getUploadClient } = await import("./attachments.server");
    const { signQuoteAsset } = await import("./quote-assets.server");
    const admin = getUploadClient();
    if (!admin) return (data ?? []) as any[];
    // Artwork bucket is private: hand admins short-lived links only.
    return Promise.all(((data ?? []) as any[]).map(async (q) => ({
      ...q,
      preview_image_url: q.preview_image_path ? await signQuoteAsset(admin, q.preview_image_path, 60 * 60) : null,
      logo_url: q.logo_storage_path ? await signQuoteAsset(admin, q.logo_storage_path, 60 * 60) : null,
    })));
  });

export const updateCorporateQuoteStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; status: string }) => {
    const allowed = ["new", "contacted", "quoted", "approved", "completed", "cancelled"];
    if (!input?.id || !allowed.includes(input.status)) {
      throw new Error("Invalid status update");
    }
    return input;
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context as any);
    const { error } = await (context as any).supabase
      .from("corporate_quote_requests")
      .update({ status: data.status })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
