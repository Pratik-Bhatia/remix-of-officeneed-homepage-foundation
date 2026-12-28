/** Called only after staff authentication and role verification. Client supplies a record id, never a file path. */
export async function getAdminFileLinksCore(client: any, kind: "enquiry" | "order", id: string) {
  const files: Array<{ name: string; url: string }> = [];
  const bucket = kind === "enquiry" ? "enquiry-attachments" : "corporate-quote-assets";
  const table = kind === "enquiry" ? "product_enquiries" : "paid_order_internal_pdf_log";
  const key = kind === "enquiry" ? "id" : "shopify_order_id";
  const { data: record, error } = await client.from(table).select("request_pdf_path, status").eq(key, id).maybeSingle();
  if (error) throw new Error("Unable to load files.");
  if (!record || ["cancelled", "rejected", "deleted"].includes(record.status)) return files;
  const add = async (path: string | null, name: string) => {
    if (!path) return;
    const { data, error: signError } = await client.storage.from(bucket).createSignedUrl(path, 300);
    if (signError) throw new Error("Unable to create file link.");
    if (data?.signedUrl) files.push({ name, url: data.signedUrl });
  };
  await add(record.request_pdf_path, kind === "enquiry" ? "Enquiry PDF" : "Paid-order PDF");
  if (kind === "enquiry") {
    const { data: attachments, error: attachmentError } = await client.from("product_enquiry_attachments")
      .select("file_name, storage_path").eq("enquiry_id", id).eq("upload_status", "stored");
    if (attachmentError) throw new Error("Unable to load attachments.");
    for (const file of attachments ?? []) await add(file.storage_path, file.file_name);
  } else {
    const { data: customization, error: customizationError } = await client.from("buy_now_customization_records")
      .select("logo_url, logo_filename, preview_image_url, customization_data").eq("shopify_order_id", id).maybeSingle();
    if (customizationError) throw new Error("Unable to load order artwork.");
    const { quoteAssetPathFromUrl } = await import("./quote-assets.server");
    const addRef = async (ref: unknown, name: string) => {
      if (typeof ref === "string") await add(quoteAssetPathFromUrl(ref), name);
    };
    await addRef(customization?.logo_url, customization?.logo_filename ?? "Logo");
    await addRef(customization?.preview_image_url, "Customization preview");
    for (const c of customization?.customization_data ?? []) await addRef(c.previewUrl, `${c.component} preview`);
  }
  return files;
}
