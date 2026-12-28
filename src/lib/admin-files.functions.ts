import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

async function assertAdmin(context: { supabase: any; userId: string }) {
  const { data, error } = await context.supabase.from("user_roles").select("role")
    .eq("user_id", context.userId).eq("role", "admin").maybeSingle();
  if (error || !data) throw new Error("Forbidden: admin access required");
}

export const listAdminFileRecords = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ page: z.number().int().min(0).max(100000) }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as any);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const offset = data.page * 25;
    const [enquiries, orders] = await Promise.all([
      supabaseAdmin.from("product_enquiries").select("id, name, company, product_name, created_at, status")
        .order("created_at", { ascending: false }).order("id").range(offset, offset + 24),
      supabaseAdmin.from("paid_order_internal_pdf_log").select("shopify_order_id, shopify_order_number, created_at, status")
        .order("created_at", { ascending: false }).order("shopify_order_id").range(offset, offset + 24),
    ]);
    if (enquiries.error || orders.error) throw new Error("Unable to load file records.");
    return { enquiries: enquiries.data ?? [], orders: orders.data ?? [] };
  });

export const getAdminFileLinks = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ kind: z.enum(["enquiry", "order"]), id: z.string().min(1).max(64) }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as any);
    if (data.kind === "enquiry" ? !/^[0-9a-f-]{36}$/i.test(data.id) : !/^\d+$/.test(data.id)) return [];
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { getAdminFileLinksCore } = await import("./admin-files.server");
    return getAdminFileLinksCore(supabaseAdmin, data.kind, data.id);
  });
