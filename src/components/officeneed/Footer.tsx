import { Link } from "@tanstack/react-router";
import { CLARITY_MASK } from "@/lib/clarity";
import { ArrowRight, Facebook, Instagram, Linkedin, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { TrustBenefits } from "@/components/officeneed/TrustBenefits";
import { contactConfig } from "@/config/contact";
import { footerShopTargets, getLiveNavLabel, navCategoryTarget, primaryNavCategories } from "@/lib/navigation";
import { useShopifyCollections } from "@/lib/shopify-overlay";
import { toast } from "sonner";
// Footer-sized copies (about 2x their display size) of the original artwork in
// src/assets -- the originals were up to 919px wide for ~30px-tall icons.
import logoInverse from "@/assets/officeneed-logo-inverse-footer.webp";
import visaAsset from "@/assets/payment-visa-footer.webp";
import mastercardAsset from "@/assets/payment-mastercard-footer.webp";
import amexAsset from "@/assets/payment-amex-footer.png";
import upiAsset from "@/assets/payment-upi-footer.webp";


/** "+91 88064 08055" -> "+918806408055" for tel: links; digits only for wa.me. */
const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;
const whatsappHref = (phone: string) => `https://wa.me/${phone.replace(/\D/g, "")}`;

/**
 * Support contact details from config/contact.ts (the project's single source
 * for them). WhatsApp only renders once a confirmed number is configured.
 */
function FooterContact() {
  const { phone, whatsapp, email, address } = contactConfig;
  const row = "flex items-start gap-3 text-xs text-background/80 sm:text-sm";
  const link = "transition-colors hover:text-background";
  const icon = "mt-0.5 size-4 shrink-0 text-background/60";
  return (
    <address className="mt-6 space-y-3 not-italic" data-footer-contact>
      <p className={row}>
        <Phone className={icon} strokeWidth={1.6} aria-hidden="true" />
        <a href={telHref(phone)} className={link}>
          <span className="sr-only">Call customer support: </span>
          {phone}
        </a>
      </p>
      {whatsapp ? (
        <p className={row}>
          <MessageCircle className={icon} strokeWidth={1.6} aria-hidden="true" />
          <a href={whatsappHref(whatsapp)} target="_blank" rel="noreferrer noopener" className={link}>
            WhatsApp us on {whatsapp}
          </a>
        </p>
      ) : null}
      <p className={row}>
        <Mail className={icon} strokeWidth={1.6} aria-hidden="true" />
        <a href={`mailto:${email}`} className={link}>
          {email}
        </a>
      </p>
      <p className={row}>
        <MapPin className={icon} strokeWidth={1.6} aria-hidden="true" />
        <span>
          {address.line1}, {address.line2}
        </span>
      </p>
    </address>
  );
}

/** Non-category shortcuts, listed under the navbar categories. */
const shopShortcuts = Object.entries(footerShopTargets);

const quickLinks = [
  { label: "Our Story", href: "/about-us" },
  { label: "Our Clients", href: "/clients" },
  { label: "FAQs", href: "/faqs" },
  { label: "Contact Us", href: "/contact-us" },
];

const bottomLinks = [
  { label: "Shipping & Delivery", href: "/shipping-delivery" },
  { label: "Returns & Replacements", href: "/returns-refunds" },
  { label: "Cancellation Policy", href: "/cancellation-policy" },
  { label: "Terms & Conditions", href: "/terms-and-conditions" },
  { label: "Privacy Policy", href: "/privacy-policy" },
];

const socials = [
  { icon: Facebook, label: "Facebook", href: "https://www.facebook.com/share/19QDcgdY8n/" },
  { icon: Instagram, label: "Instagram", href: "https://www.instagram.com/officeneed.in?igsh=Zm1taW1mOXJlY25x" },
  { icon: Linkedin, label: "LinkedIn", href: "https://www.linkedin.com/company/officeneed-in/" },
];

// width/height are each file's intrinsic size, so the browser knows the aspect
// ratio before the image loads; CSS (h-8 w-auto) still sets the displayed size.
const paymentMethods = [
  { label: "Visa", asset: visaAsset, width: 110, height: 64 },
  { label: "Mastercard", asset: mastercardAsset, width: 81, height: 64 },
  { label: "American Express", asset: amexAsset, width: 80, height: 80 },
  { label: "UPI", asset: upiAsset, width: 151, height: 64 },
];

export function Footer() {
  // Same cached collections query the navbar uses, so each category shows
  // the same live Shopify collection name there and here.
  const { collections } = useShopifyCollections();
  const linkClass = "text-xs text-background/80 transition-colors hover:text-background sm:text-sm";
  return (
    <footer>
      <TrustBenefits />

      {/* Main footer */}
      <section className="bg-foreground text-background">
        <div className="mx-auto max-w-[1400px] px-5 py-14 sm:px-8 lg:px-12 lg:py-20">
          <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-[1fr_1fr_1.4fr] lg:gap-0">
            <nav aria-labelledby="footer-shop" className="lg:pr-10">
              <h2
                id="footer-shop"
                className="font-heading text-lg font-semibold tracking-tight"
              >
                Shop
              </h2>
              {/* The navbar's categories, in its order, with its labels and destinations. */}
              <ul className="mt-6 space-y-4" aria-label="Categories" data-footer-categories>
                {primaryNavCategories.map((cat) => (
                  <li key={cat.id}>
                    <Link to="/products" search={navCategoryTarget(cat.id)} className={linkClass}>
                      {getLiveNavLabel(collections, cat.label)}
                    </Link>
                  </li>
                ))}
              </ul>
              {/* Shopping shortcuts, kept apart from the categories by a hairline. */}
              <ul className="mt-6 space-y-4 border-t border-background/15 pt-6" aria-label="Shop shortcuts" data-footer-shortcuts>
                {shopShortcuts.map(([label, search]) => (
                  <li key={label}>
                    <Link to="/products" search={search} className={linkClass}>
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <nav aria-labelledby="footer-quick" className="lg:px-10">
              <h2
                id="footer-quick"
                className="font-heading text-lg font-semibold tracking-tight"
              >
                Quick Links
              </h2>
              <ul className="mt-6 space-y-4">
                {quickLinks.map(({ label, href }) => (
                  <li key={label}>
                    <Link
                      to={href as any}
                      className="text-xs text-background/80 transition-colors hover:text-background sm:text-sm"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <div className="md:col-span-2 lg:col-span-1 lg:border-l lg:border-background/15 lg:pl-14">
              <img
                loading="lazy"
                decoding="async"
                src={logoInverse}
                alt="Officeneed — Expect More..."
                width={444}
                height={96}
                className="h-10 w-auto sm:h-12"
              />
              <p className="mt-6 max-w-md font-heading text-lg font-semibold leading-snug tracking-tight text-background sm:text-xl">
                One Vendor. Multiple Solutions.
              </p>

              <FooterContact />

              <form
                {...CLARITY_MASK}
                className="mt-7 flex max-w-lg items-center gap-3 rounded-full bg-background/10 py-2 pl-6 pr-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const form = e.currentTarget as HTMLFormElement;
                  const input = form.elements.namedItem("email") as HTMLInputElement;
                  const email = input.value.trim();
                  
                  if (!email) {
                    toast.error("Please enter a valid email address.");
                    return;
                  }
                  
                  const btn = form.querySelector('button[type="submit"]') as HTMLButtonElement;
                  btn.disabled = true;
                  const originalContent = btn.innerHTML;
                  btn.innerHTML = `<svg class="animate-spin h-5 w-5 text-foreground" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>`;

                  try {
                    const { subscribeToNewsletter } = await import("@/lib/newsletter.functions");
                    const result = await subscribeToNewsletter({ data: { email } });

                    if (!result.ok) {
                      toast.error(result.error || "Failed to subscribe.");
                    } else {
                      const { trackLead } = await import("@/lib/meta-pixel");
                      trackLead("Newsletter", { email });
                      toast.success(
                        result.alreadySubscribed
                          ? "You're already subscribed!"
                          : "Successfully subscribed to our newsletter!",
                      );
                      form.reset();
                    }
                  } catch (err) {
                    toast.error("An error occurred while subscribing.");
                  } finally {
                    btn.disabled = false;
                    btn.innerHTML = originalContent;
                  }
                }}
              >
                <label htmlFor="footer-email" className="sr-only">
                  Enter your email
                </label>
                <input
                  id="footer-email"
                  name="email"
                  type="email"
                  placeholder="Enter your email"
                  required
                  className="h-10 min-w-0 flex-1 bg-transparent text-xs text-background outline-none placeholder:text-background/50 sm:text-sm disabled:opacity-50"
                />
                <button
                  type="submit"
                  aria-label="Subscribe to the Officeneed newsletter"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-background text-foreground transition-opacity hover:opacity-85 disabled:opacity-50"
                >
                  <ArrowRight className="h-5 w-5" strokeWidth={1.75} />
                </button>
              </form>

              <ul className="mt-8 flex items-center gap-7">
                {socials.map(({ icon: Icon, label, href }) => (
                  <li key={label}>
                    <a
                      href={href}
                      target="_blank"
                      rel="noreferrer noopener"
                      aria-label={`Officeneed on ${label}`}
                      className="inline-flex text-background/80 transition-colors hover:text-background"
                    >
                      <Icon className="h-5 w-5" strokeWidth={1.6} />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="border-t border-background/10 bg-[#171717]/95">
          <div className="mx-auto flex max-w-[1400px] flex-col gap-6 px-5 py-7 sm:px-8 lg:flex-row lg:items-center lg:justify-between lg:px-12">
            <div className="space-y-3">
              <p className="text-xs text-background/75 sm:text-sm">
                © 2026 Officeneed. All rights reserved.
              </p>
              <ul className="flex flex-wrap gap-x-6 gap-y-2">
                {bottomLinks.map(({ label, href }) => (
                  <li key={label}>
                    <Link
                      to={href as any}
                      className="text-[0.7rem] text-background/60 underline-offset-4 transition-colors hover:text-background hover:underline sm:text-xs"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <ul className="flex flex-wrap items-center gap-3">
              {paymentMethods.map(({ label, asset, width, height }) => (
                <li key={label} className="shrink-0">
                  <img
                    src={asset}
                    alt={label}
                    width={width}
                    height={height}
                    loading="lazy"
                    className="h-8 w-auto min-w-[40px] rounded-md border border-background/20 object-contain"
                  />
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </footer>
  );
}

