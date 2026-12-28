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
    // Artwork links are NOT issued with the list: see getCorporateQuoteArtworkLinks.
    return (data ?? []).map((q: any) => ({ ...q, customization_data: q.customization_data ? {
      ...q.customization_data, components: q.customization_data.components?.map((c: any) => ({ ...c, previewUrl: null })),
    } : null })) as any[];
  });

/** How long an admin's artwork link stays usable after it is issued. */
const ADMIN_ARTWORK_LINK_SECONDS = 5 * 60;

/**
 * Artwork bucket is private. Links are issued for ONE quote, only when an
 * admin opens it, and expire after five minutes -- so a link already handed
 * out stops working almost immediately after someone's admin access is
 * removed, instead of an hour later for every quote on the list.
 */
export const getCorporateQuoteArtworkLinks = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => {
    if (!input?.id || typeof input.id !== "string" || input.id.length > 64) throw new Error("Invalid quote");
    return { id: input.id };
  })
  .handler(async ({ data, context }): Promise<{ preview_image_url: string | null; logo_url: string | null; pdf_url: string | null; components: Array<{ name: string; url: string }> }> => {
    await assertAdmin(context as any);
    const none = { preview_image_url: null, logo_url: null, pdf_url: null, components: [] };
    if (!/^[0-9a-f-]{36}$/i.test(data.id)) return none;
    const { data: quote, error } = await (context as any).supabase
      .from("corporate_quote_requests")
      .select("preview_image_path, logo_storage_path, request_pdf_path, customization_data, status")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw new Error("Unable to load quote artwork");
    if (!quote || quote.status === "cancelled") return none;
    const { getUploadClient } = await import("./attachments.server");
    const { signQuoteAsset } = await import("./quote-assets.server");
    const admin = getUploadClient();
    if (!admin) return none;
    const { quoteAssetPathFromUrl } = await import("./quote-assets.server");
    const components: Array<{ name: string; url: string }> = [];
    for (const c of quote.customization_data?.components ?? []) {
      const path = typeof c.previewUrl === "string" ? quoteAssetPathFromUrl(c.previewUrl) : null;
      const url = path ? await signQuoteAsset(admin, path, ADMIN_ARTWORK_LINK_SECONDS) : null;
      if (url) components.push({ name: c.component, url });
    }
    return {
      components,
      pdf_url: quote.request_pdf_path ? await signQuoteAsset(admin, quote.request_pdf_path, ADMIN_ARTWORK_LINK_SECONDS) : null,
      preview_image_url: quote.preview_image_path ? await signQuoteAsset(admin, quote.preview_image_path, ADMIN_ARTWORK_LINK_SECONDS) : null,
      logo_url: quote.logo_storage_path ? await signQuoteAsset(admin, quote.logo_storage_path, ADMIN_ARTWORK_LINK_SECONDS) : null,
    };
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
