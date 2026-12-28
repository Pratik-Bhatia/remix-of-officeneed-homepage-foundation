/** Customer applications are saved for review; only staff create companies in Shopify after approval. */
import { createServerFn } from "@tanstack/react-start";
import { resolveCustomerId } from "@/lib/saves.server";
import { isValidGstin, normalizeGstin } from "@/lib/gst";
import { toIndiaZoneCode } from "@/lib/india-zones";

type BusinessAddressInput = { addressLine1: string; addressLine2?: string; city: string; state: string; pin: string; country: string };

export const saveBusinessRegistration = createServerFn({ method: "POST" })
  .inputValidator((input: {
    token: string;
    companyName: string;
    gstNumber: string;
    contactName?: string;
    phone?: string;
    // Only the "upgrade" (already-signed-in customer adding a business)
    // form collects this -- the compact fresh-registration form doesn't.
    // Stored with the application for staff to review; never applied by the applicant.
    address?: BusinessAddressInput;
  }) => {
    if (!input?.token || typeof input.token !== "string") {
      throw new Error("Missing session token.");
    }
    const companyName = input.companyName?.trim();
    if (!companyName) throw new Error("Company name is required.");
    if (companyName.length > 200) throw new Error("Company name is too long.");
    // Required and format-validated server-side too -- the UI already
    // blocks submission on a missing/invalid GSTIN, but never trust that
    // alone (a client could call this function directly).
    const gstNumberRaw = input.gstNumber?.trim() ?? "";
    if (!gstNumberRaw) throw new Error("GST number is required.");
    if (!isValidGstin(gstNumberRaw)) throw new Error("GST number is not a valid GSTIN.");
    const gstNumber = normalizeGstin(gstNumberRaw);
    const contactName = input.contactName?.trim() || undefined;
    const phone = input.phone?.trim() || undefined;

    let address: BusinessAddressInput | undefined;
    if (input.address) {
      const addressLine1 = input.address.addressLine1?.trim() ?? "";
      const addressLine2 = input.address.addressLine2?.trim() || undefined;
      const city = input.address.city?.trim() ?? "";
      const stateRaw = input.address.state?.trim() ?? "";
      const state = stateRaw ? toIndiaZoneCode(stateRaw) : "";
      if (state === null) throw new Error("Please enter a valid Indian state (e.g. Maharashtra).");
      const pin = input.address.pin?.trim() ?? "";
      const country = input.address.country?.trim() ?? "";
      // Only validated/stored if ALL fields are present -- a partially
      // filled address is dropped rather than stored incomplete, same
      // standard the old setupB2BCompany applied before this was moved
      // here (an empty/partial address must never reach Shopify later).
      if (addressLine1 && city && state && pin && country) {
        if (country.trim().toLowerCase() !== "india") {
          throw new Error("Only India is currently supported for Company registration addresses.");
        }
        address = { addressLine1, ...(addressLine2 ? { addressLine2 } : {}), city, state, pin, country };
      }
    }

    return {
      token: input.token,
      companyName,
      gstNumber,
      ...(contactName ? { contactName } : {}),
      ...(phone ? { phone } : {}),
      ...(address ? { address } : {}),
    };
  })
  .handler(async ({ data }): Promise<{ ok: true; status: "pending" }> => {
    // The token is the only proof of identity we trust -- never accept a
    // client-supplied customer id (same rule b2b.functions.ts follows).
    let customerId = "unresolved";
    try {
      customerId = await resolveCustomerId(data.token);
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { sendBusinessApplicationNotification } = await import("./email-service");
      return await saveBusinessRegistrationRecord(data, customerId, supabaseAdmin as any, sendBusinessApplicationNotification);
    } catch (err) {
      // Log the real cause server-side only (no token / password). The
      // shopper only ever sees a generic message.
      console.error("[B2B intake] FAILED", { customerId, error: err instanceof Error ? err.message : String(err) });
      throw new Error("BUSINESS_APPLICATION_FAILED");
    }
  });

export type BusinessApplication = { companyName: string; gstNumber: string; contactName?: string; phone?: string; address?: BusinessAddressInput };

/** No company writes or Shopify mutations: applicant identity is resolved by the handler. */
export async function saveBusinessRegistrationRecord(
  data: BusinessApplication,
  customerId: string,
  client: any,
  notify?: (data: BusinessApplication & { customerId: string }) => Promise<boolean>,
): Promise<{ ok: true; status: "pending" }> {
  const { data: prior, error: lookupError } = await client.from("business_account_requests")
    .select("staff_notified_at").eq("shopify_customer_id", customerId).maybeSingle();
  if (lookupError) throw new Error(lookupError.message);
  // Omit b2b_company_id: new applications stay unlinked; pre-existing staff
  // associations are never changed by an applicant's resubmission.
  const { error } = await client.from("business_account_requests").upsert(
    {
      shopify_customer_id: customerId,
      company_name: data.companyName,
      gst_number: data.gstNumber,
      contact_name: data.contactName ?? null,
      phone: data.phone ?? null,
      address_line1: data.address?.addressLine1 ?? null,
      address_line2: data.address?.addressLine2 ?? null,
      city: data.address?.city ?? null,
      state: data.address?.state ?? null,
      pin: data.address?.pin ?? null,
      country: data.address?.country ?? null,
      status: "pending",
      reviewed_by: null,
      reviewed_at: null,
      rejection_reason: null,
    },
    { onConflict: "shopify_customer_id" },
  );
  if (error) throw new Error(error.message);
  // Notification failure never loses the saved application. Retries use the
  // same provider key and persist acceptance to avoid sending again later.
  if (notify && !prior?.staff_notified_at) {
    try {
      const accepted = await notify({ ...data, customerId });
      if (accepted) {
        const { error: markError } = await client.from("business_account_requests")
          .update({ staff_notified_at: new Date().toISOString() }).eq("shopify_customer_id", customerId);
        if (markError) console.error("[B2B intake] notification status update failed", markError.message);
      }
    } catch (err) {
      console.error("[B2B intake] staff notification failed", err instanceof Error ? err.message : "Unknown error");
    }
  }
  return { ok: true, status: "pending" };
}
