import { Resend } from "resend";

/** Escape user-supplied values before interpolating them into email HTML. */
function esc(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

let resendClient: Resend | null = null;

function getResendClient() {
  if (resendClient) return resendClient;
  const apiKey = process.env["RESEND_API_KEY"];
  if (!apiKey) return null;
  resendClient = new Resend(apiKey);
  return resendClient;
}

/** The one display name every website-generated email is sent under. */
export const EMAIL_FROM_NAME = "Officeneed Assistant";
const DEFAULT_EMAIL_FROM = `${EMAIL_FROM_NAME} <contact@officeneed.in>`;

/**
 * Builds the `From` header: always the canonical display name, with the
 * ADDRESS taken from the configured EMAIL_FROM (so the verified sender
 * address/domain is never changed here). Accepts "Any Name <a@b.co>" or a
 * bare "a@b.co"; anything unparseable is passed through untouched rather
 * than risking a broken sender.
 */
export function buildEmailFrom(raw: string | undefined): string {
  const value = raw?.trim();
  if (!value) return DEFAULT_EMAIL_FROM;
  const angle = value.match(/<\s*([^<>\s@]+@[^<>\s@]+)\s*>\s*$/);
  const address = angle?.[1] ?? (/^[^<>\s@]+@[^<>\s@]+$/.test(value) ? value : null);
  return address ? `${EMAIL_FROM_NAME} <${address}>` : value;
}

function getEmailFrom() {
  return buildEmailFrom(process.env["EMAIL_FROM"]);
}

function getInternalEmail() {
  return process.env["OFFICENEED_ENQUIRY_EMAIL"] || "care@officeneed.in";
}

export type EmailAttachment = { filename: string; content: Buffer };

/**
 * Resend's `post()` sends the whole payload through a plain `JSON.stringify`
 * (see node_modules/resend/dist/index.mjs). A raw Node `Buffer` has its own
 * `toJSON()` that `JSON.stringify` invokes automatically, turning it into
 * `{"type":"Buffer","data":[...]}` instead of file bytes -- Resend's API
 * expects `content` as a base64 STRING in the JSON body (confirmed by the
 * SDK's own internal forward-email code path, which does
 * `Buffer.from(...).toString("base64")` before attaching). Passing a Buffer
 * straight through silently produces a malformed/unusable attachment. Every
 * attachment is converted here so no caller has to remember this.
 */
export function toResendAttachments(attachments?: EmailAttachment[]) {
  if (!attachments?.length) return undefined;
  return attachments.map((a) => ({ filename: a.filename, content: a.content.toString("base64") }));
}

/** Send a simple HTML email to the internal team inbox. */
export async function sendInternalHtmlEmail(
  subject: string,
  html: string,
  attachments?: EmailAttachment[],
  options?: { to: string; idempotencyKey: string },
): Promise<boolean> {
  const resend = getResendClient();
  if (!resend) return false;
  const resendAttachments = toResendAttachments(attachments);
  if (attachments?.length) {
    console.log(
      `[EmailService] sending internal email with ${attachments.length} attachment(s):`,
      attachments.map((a) => `${a.filename} (${a.content.length} bytes)`).join(", "),
    );
  }
  const { data, error } = await resend.emails.send({
    from: getEmailFrom(),
    to: options?.to ?? getInternalEmail(),
    subject,
    html,
    ...(resendAttachments ? { attachments: resendAttachments } : {}),
  }, options ? { idempotencyKey: options.idempotencyKey } : undefined);
  if (error) {
    console.error("[EmailService] Internal html email error:", error);
    return false;
  }
  if (attachments?.length) {
    console.log(`[EmailService] internal email accepted by Resend, id=${data?.id}`);
  }
  return true;
}

/** Send a simple HTML email to a customer. */
export async function sendCustomerHtmlEmail(
  to: string,
  subject: string,
  html: string,
  attachments?: EmailAttachment[],
): Promise<boolean> {
  const resend = getResendClient();
  if (!resend) return false;
  const resendAttachments = toResendAttachments(attachments);
  if (attachments?.length) {
    console.log(
      `[EmailService] sending customer email with ${attachments.length} attachment(s):`,
      attachments.map((a) => `${a.filename} (${a.content.length} bytes)`).join(", "),
    );
  }
  const { data, error } = await resend.emails.send({
    from: getEmailFrom(),
    to,
    subject,
    html,
    ...(resendAttachments ? { attachments: resendAttachments } : {}),
  });
  if (error) {
    console.error("[EmailService] Customer html email error:", error);
    return false;
  }
  if (attachments?.length) {
    console.log(`[EmailService] customer email accepted by Resend, id=${data?.id}`);
  }
  return true;
}

export async function sendCustomerConfirmationEmail(params: {
  email: string;
  name: string;
  enquiryId: string;
  purpose?: string;
  quantity?: number;
  timeline?: string;
  pdfBuffer: Buffer | null;
}): Promise<boolean> {
  const resend = getResendClient();
  if (!resend) {
    console.warn("[EmailService] RESEND_API_KEY is not set. Skipping customer email.");
    return false;
  }

  try {
    const { data, error } = await resend.emails.send({
      from: getEmailFrom(),
      to: params.email,
      subject: `Your Officeneed enquiry has been received — #${params.enquiryId}`,
      html: `
        <div style="font-family: sans-serif; max-w-2xl; margin: 0 auto; color: #333;">
          <h2 style="color: #000;">OFFICENEED</h2>
          <p>Hi ${esc(params.name)},</p>
          <p>Thank you for sharing your requirements with Officeneed.</p>
          <p>We've received your enquiry and our team will review the products and requirements you've shared.</p>
          <hr style="border: none; border-top: 1px solid #eaeaea; margin: 20px 0;" />
          <p><strong>Enquiry ID:</strong> ${esc(params.enquiryId)}</p>
          <p><strong>Requirement:</strong> ${esc(params.purpose)}</p>
          <p><strong>Quantity:</strong> ${esc(params.quantity)}</p>
          <p><strong>Timeline:</strong> ${esc(params.timeline)}</p>
          <hr style="border: none; border-top: 1px solid #eaeaea; margin: 20px 0;" />
          ${params.pdfBuffer ? "<p>We've included your enquiry summary for reference as a PDF attachment.</p>" : ""}
          <p>Our team will get back to you shortly.</p>
          <p>Regards,<br/>Team Officeneed</p>
        </div>
      `,
      ...(params.pdfBuffer
        ? { attachments: [{ filename: `Officeneed-Enquiry-${params.enquiryId}.pdf`, content: params.pdfBuffer.toString("base64") }] }
        : {}),
    }, { idempotencyKey: `enquiry-customer-${params.enquiryId}` });
    if (error) {
      console.error(`[EmailService] customer confirmation rejected enquiry=${params.enquiryId}:`, error.name, error.message);
      return false;
    }
    console.log(`[EmailService] customer confirmation accepted enquiry=${params.enquiryId} id=${data?.id}`);
    return true;
  } catch (err) {
    console.error("[EmailService] Customer email exception:", err);
    return false;
  }
}

export async function sendInternalNotificationEmail(params: {
  enquiryId: string;
  customerName: string;
  companyName?: string;
  email: string;
  phone?: string;
  purpose?: string;
  quantity?: number;
  budget?: string;
  timeline?: string;
  notes?: string;
  subtotal: number;
  pdfBuffer: Buffer | null;
  attachments?: Array<{ filename: string; content: Buffer }>;
}): Promise<boolean> {
  const resend = getResendClient();
  if (!resend) {
    console.warn("[EmailService] RESEND_API_KEY is not set. Skipping internal email.");
    return false;
  }

  const companyDisplay = params.companyName ? params.companyName : params.customerName;

  try {
    const { data, error } = await resend.emails.send({
      from: getEmailFrom(),
      to: getInternalEmail(),
      subject: `New AI Enquiry — ${String(companyDisplay).replace(/[\r\n]+/g, " ").slice(0, 120)} — #${params.enquiryId}`,
      html: `
        <div style="font-family: sans-serif; color: #333;">
          <h2>NEW AI SHOPPING ENQUIRY</h2>
          
          <h3>Customer Details</h3>
          <p><strong>Customer:</strong> ${esc(params.customerName)}</p>
          <p><strong>Company:</strong> ${esc(params.companyName)}</p>
          <p><strong>Email:</strong> ${esc(params.email)}</p>
          <p><strong>Phone:</strong> ${esc(params.phone)}</p>
          
          <h3>Requirements</h3>
          <p><strong>Purpose:</strong> ${esc(params.purpose)}</p>
          <p><strong>Quantity:</strong> ${esc(params.quantity)}</p>
          <p><strong>Budget:</strong> ${esc(params.budget)}</p>
          <p><strong>Timeline:</strong> ${esc(params.timeline)}</p>
          
          <h3>Pricing Summary</h3>
          <p><strong>Subtotal:</strong> ₹${params.subtotal.toLocaleString("en-IN")}</p>
          
          <h3>Additional Notes</h3>
          <p>${esc(params.notes)}</p>
          
          <h3>Customer Reference Files</h3>
          <p>${
            params.attachments?.length
              ? params.attachments.map((a) => `📎 ${esc(a.filename)}`).join("<br/>") +
                "<br/><em>Original files are attached to this email and embedded in the enquiry PDF.</em>"
              : "No files uploaded."
          }</p>

          <p><em>Customer files and the enquiry PDF are available only after signing in to the admin files page.</em></p>
        </div>
      `,
      ...(() => {
        const atts = toResendAttachments([
          ...(params.pdfBuffer ? [{ filename: `Officeneed-Enquiry-${params.enquiryId}.pdf`, content: params.pdfBuffer }] : []),
          ...(params.attachments ?? []),
        ]);
        return atts ? { attachments: atts } : {};
      })(),
    }, { idempotencyKey: `enquiry-internal-${params.enquiryId}` });
    if (error) {
      console.error(`[EmailService] internal notification rejected enquiry=${params.enquiryId}:`, error.name, error.message);
      return false;
    }
    console.log(`[EmailService] internal notification accepted enquiry=${params.enquiryId} id=${data?.id}`);
    return true;
  } catch (err) {
    console.error("[EmailService] Internal email exception:", err);
    return false;
  }
}

/** Uses the existing sender; intake failure and email failure stay separate. */
export async function sendBusinessApplicationNotification(application: {
  companyName: string; gstNumber: string; customerId: string; contactName?: string; phone?: string;
  address?: { addressLine1: string; addressLine2?: string; city: string; state: string; pin: string; country: string };
}): Promise<boolean> {
  const html = `<h2>New business application — pending approval</h2>
    <p>Company: ${esc(application.companyName)}</p><p>GSTIN: ${esc(application.gstNumber)}</p>
    <p>Shopify customer: ${esc(application.customerId)}</p><p>Contact: ${esc(application.contactName)}</p>
    <p>Phone: ${esc(application.phone)}</p>
    ${application.address ? `<p>Address: ${esc(Object.values(application.address).join(", "))}</p>` : ""}
    <p>Review this application before creating a company in Shopify. Applying grants no business access.</p>`;
  return sendInternalHtmlEmail("New business application — pending approval", html, undefined, {
    to: "marketing@officeneed.in", idempotencyKey: `business-application-${application.customerId.replace(/[^a-zA-Z0-9-]/g, "-")}`,
  });
}
