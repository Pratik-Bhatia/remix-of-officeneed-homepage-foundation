import { useEffect, useRef, useState } from "react";
import { CLARITY_MASK } from "@/lib/clarity";
import { cn } from "@/lib/utils";
import { FieldError, focusField } from "@/components/ui/field-error";
import { toast } from "sonner";
import { Gift, Loader2 } from "lucide-react";
// 1024px WebP render of customer-auth-promo.svg (that SVG wraps 12 embedded
// PNGs, 3.8 MB); shown at most ~450px wide, so this covers 2x screens at 110 KB.
import customerAuthPromoBanner from "@/assets/customer-auth-promo.webp";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { signInCustomer, registerCustomer, requestPasswordRecovery, getCustomerToken, CustomerAuthError } from "@/lib/customer";
import { saveBusinessRegistration } from "@/lib/business-registration.functions";
import { refreshSaves, toggleSave, isHandleSaved } from "@/lib/saves";
import { takePendingSave, clearPendingSave } from "@/lib/pending-save";
import { useQueryClient } from "@tanstack/react-query";
import { splitFullName } from "@/lib/name-utils";
import { isValidGstin } from "@/lib/gst";
import { normalizeIndianPhone } from "@/lib/contact-phone";
import { useB2BStore } from "@/stores/b2bStore";
import { submitBusinessApplication, saveApplicationDraft, clearApplicationDraft, getApplicationDraft, type BusinessApplicationDraft } from "@/lib/business-application-draft";

/**
 * The ONLY thing that differs between the global modal and the embedded
 * /account/* presentation: the surrounding surface. Every branch below
 * renders its form/header/tabs children through this, so there is exactly
 * one JSX implementation of the actual authentication UI -- modal mode
 * wraps it in the real Radix DialogContent (unchanged), embedded mode
 * wraps the identical children in a plain, centered, bordered card sized
 * for an in-page layout instead of the viewport (no max-h/100vw sizing --
 * the page scrolls naturally; no close button -- there's nothing to
 * close).
 */
function AuthSurface({
  embedded,
  className,
  embeddedClassName,
  children,
}: {
  embedded: boolean;
  className: string;
  /** Overrides the embedded wrapper's default split-layout sizing
   * (`lg:max-w-4xl lg:flex-row`) for a call site that intentionally
   * stays single-column even in modal mode (forgot-password, the B2B
   * upgrade form) -- without this, embedded mode previously ignored
   * `className` entirely and forced the split layout on every branch. */
  embeddedClassName?: string;
  children: React.ReactNode;
}) {
  if (embedded) {
    return (
      <div
        className={cn(
          "mx-auto flex w-full flex-col gap-0 overflow-hidden rounded-2xl border border-border bg-background",
          embeddedClassName ?? "lg:max-w-4xl lg:flex-row",
        )}
      >
        {children}
      </div>
    );
  }
  return <DialogContent className={className} {...CLARITY_MASK}>{children}</DialogContent>;
}

export function CustomerAuthModal({
  open = false,
  onOpenChange = () => {},
  embedded = false,
  initialEntryType,
}: {
  /** Modal mode only -- ignored when `embedded` is true. */
  open?: boolean;
  /** Modal mode only -- ignored when `embedded` is true. */
  onOpenChange?: (open: boolean) => void;
  /** Renders the SAME form/content inline (a plain, centered card) instead
   * of inside a Radix Dialog -- for a protected route (e.g. /account/*)
   * that needs this exact authentication UI embedded in the page rather
   * than as an overlay. There is still only one implementation of the
   * actual form: see AuthSurface below, which is the only thing that
   * differs between the two modes. */
  embedded?: boolean;
  /** Which tab (Individual/Corporate) an ANONYMOUS open defaults to --
   * used by the Personal/Business Shopping mode switcher's "use a
   * different email" flow (src/components/officeneed/
   * ShoppingModeSwitcher.tsx), which signs the shopper out first so this
   * modal opens on the right tab for whichever identity they're
   * switching TO, instead of always defaulting to "customer". Ignored
   * whenever the open-effect's own signed-in -> upgrade auto-detection
   * applies (that always forces "company" regardless) -- this only ever
   * matters for a genuinely anonymous open. */
  initialEntryType?: "customer" | "company" | undefined;
}) {
  const [mode, setMode] = useState<"signin" | "register" | "forgot">("signin");
  // Whether the neutral "we've sent a link" confirmation is showing, in
  // place of the forgot-password email form. Reset to false every time
  // "forgot" mode is (re-)entered so a second attempt shows the form
  // again, not a stale confirmation.
  const [recoverySent, setRecoverySent] = useState(false);
  // Inline, field-level -- not a generic toast -- per the GST requirement.
  // Re-validated (and cleared) on every submit attempt, not on every
  // keystroke, so the error doesn't flicker while the shopper is still
  // mid-typing their GSTIN.
  const [gstError, setGstError] = useState<string | null>(null);
  // Same "inline, field-level, re-validated on every submit attempt" shape
  // as gstError -- see normalizeIndianPhone's own doc comment
  // (src/lib/contact-phone.ts) for exactly what it accepts (spaces,
  // non-breaking spaces, hyphens, a redundant +91/91/0 prefix) and what it
  // normalizes to. Reused as-is rather than re-implemented here, so this
  // form and every other phone field in the app (account.profile.tsx)
  // apply the identical rule.
  const [phoneError, setPhoneError] = useState<string | null>(null);
  // Which tab is selected is PURELY a UI entry point -- it is NEVER sent to
  // Shopify, never read by signInCustomer/registerCustomer, and never sets
  // any pricing flag. Whether someone actually gets B2B pricing is
  // determined entirely server-side after sign-in (see
  // src/lib/b2b.functions.ts) from Shopify's real Customer -> Company
  // Contact -> Role Assignment -> Company Location relationship. The
  // Company tab's "Create Business Account" form creates an ordinary
  // Shopify customer through the SAME registerCustomer() every B2C signup
  // uses, plus a company name/GST intake record (see
  // src/lib/business-registration.functions.ts) for the merchant to
  // review -- it DOES create/reuse a Shopify Company+Location there (so
  // it's visible in Shopify Admin immediately), but it does NOT itself
  // grant B2B pricing: no contact or role is assigned until an admin
  // manually approves in Shopify Admin.
  const [entryType, setEntryType] = useState<"customer" | "company">("customer");
  const [busy, setBusy] = useState(false);
  // Opened while already signed in = a B2C customer upgrading their OWN
  // account to business (from the account page). Identity comes only from
  // the existing session token, so no email/password fields are shown.
  const [upgrade, setUpgrade] = useState(false);
  // Prefills the upgrade form with a previously failed application (see
  // src/lib/business-application-draft.ts) so the customer can just retry.
  const b2bCustomerId = useB2BStore((s) => s.customerId);
  const draftPrefill = upgrade ? getApplicationDraft(b2bCustomerId) : null;
  const queryClient = useQueryClient();

  // ROOT CAUSE of stale mode/tab/error state surviving a close+reopen:
  // Navbar.tsx renders <CustomerAuthModal open={authOpen} .../> unconditionally
  // (not `{authOpen && <CustomerAuthModal/>}`), so this component instance --
  // and every one of its useState calls above -- lives for the entire page
  // session. Only Radix's <DialogContent> (its child) actually
  // mounts/unmounts with `open`; this wrapping component never does. So
  // without this effect, closing the dialog mid-registration (or while
  // showing the "forgot password" confirmation) and reopening it later
  // resumed exactly where it left off -- wrong tab, wrong mode, a stale
  // GST error, or the old recovery confirmation screen. This is a React
  // component-state bug (not localStorage/sessionStorage/Zustand/browser
  // autofill/Supabase -- none of those store this data; confirmed by
  // reading every candidate store in this codebase). Native form field
  // VALUES (email/name/phone/GST/password) are a separate, likely cause:
  // DialogContent itself does unmount on close, so those uncontrolled
  // <input> DOM nodes are destroyed -- any value reappearing there is the
  // browser's own autocomplete history for that field's autoComplete
  // token, not anything this app stores or restores.
  //
  // Resets only this modal's own UI/form-mode state -- never the actual
  // customerAccessToken (customer.ts's setCustomerToken/getCustomerToken)
  // and never cart/shopping data, neither of which this component touches.
  const wasOpen = useRef(open);
  useEffect(() => {
    if (!embedded && open && !wasOpen.current) {
      const signedIn = !!getCustomerToken();
      setUpgrade(signedIn);
      setMode(signedIn ? "register" : "signin");
      // A signed-in open always forces "company" (the existing upgrade
      // flow) regardless of initialEntryType -- that prop only ever
      // matters for a genuinely anonymous open (the mode switcher's "use
      // a different email" flow signs out BEFORE dispatching this, so in
      // practice `signedIn` is already false by the time this runs for
      // that flow -- this ternary is just defense in depth).
      setEntryType(signedIn ? "company" : (initialEntryType ?? "customer"));
      setGstError(null);
      setPhoneError(null);
      setRecoverySent(false);
    }
    // Modal closing (backdrop click, Escape, the X) without ever reaching
    // handleSubmit's success path above -- a cancelled/abandoned auth
    // attempt. That success path already consumes (and clears) a pending
    // wishlist save via takePendingSave() the moment it completes, so
    // this only ever fires for a genuine cancel; clearing it here is what
    // "closing without selecting leaves the save unchanged" means for a
    // guest who opened this modal from the heart icon -- otherwise it'd
    // sit there and get silently replayed on some later, unrelated sign-in.
    if (!embedded && !open && wasOpen.current) {
      clearPendingSave();
    }
    wasOpen.current = open;
  }, [open, embedded]);

  // Embedded has no open/close transition to key off -- it's rendered
  // exactly when the caller already knows the visitor is signed out (see
  // account.tsx's `status === "out"` gate), so this just initializes once
  // on mount, same values the modal's own effect above would set for an
  // anonymous visitor.
  useEffect(() => {
    if (!embedded) return;
    setUpgrade(false);
    setMode("signin");
    setEntryType("customer");
    setGstError(null);
    setPhoneError(null);
    setRecoverySent(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();

    if (mode === "forgot") {
      setBusy(true);
      try {
        await requestPasswordRecovery(email);
        // Success here deliberately does NOT mean "this email has an
        // account" -- see requestPasswordRecovery's doc comment. The
        // confirmation below is shown identically whether or not one
        // exists, which is the whole point.
        setRecoverySent(true);
      } catch (error) {
        // Only a genuine transport/infra failure reaches here (never a
        // "this email doesn't exist" case) -- safe to show a distinct
        // message without leaking account existence either way.
        console.error("Password recovery request failed:", error);
        toast.error("We couldn't process your request right now. Please try again in a moment.");
      } finally {
        setBusy(false);
      }
      return;
    }

    const password = String(form.get("password") ?? "");
    // Radix's Checkbox submits a hidden native input only when checked, so
    // an unchecked (or absent -- sign-in, upgrade) box is always false.
    const acceptsMarketing = form.get("acceptsMarketing") === "on";
    setGstError(null);
    setPhoneError(null);

    // Defensive, not just reactive: in normal use the modal is never
    // opened while already signed in (both window.dispatchEvent(new
    // CustomEvent("open-auth-modal")) call sites and the Navbar account
    // icon only open it when status === "out") -- but never silently
    // reuse/overwrite an existing session's data for a second
    // registration if this is ever reached anyway.
    if (mode === "register" && getCustomerToken() && !upgrade) {
      toast.error("You're already signed in. Please sign out first to create a different account.");
      return;
    }

    if (entryType === "company" && mode === "register") {
      const gstNumberRaw = String(form.get("gstNumber") ?? "").trim();
      if (!gstNumberRaw) {
        setGstError("GST number is required.");
        focusField("gstNumber");
        return;
      }
      if (!isValidGstin(gstNumberRaw)) {
        setGstError("Enter a valid 15-character GSTIN (e.g. 22AAAAA0000A1Z5).");
        focusField("gstNumber");
        return;
      }
      // Phone is required on this form (unlike the optional phone fields
      // in account.profile.tsx) -- normalizeIndianPhone already strips
      // ordinary/non-breaking spaces and hyphens and tolerates a redundant
      // +91/91/0 prefix (autofill's most common formatting quirks), so a
      // null result here means the 10-digit number itself genuinely isn't
      // valid, not just oddly formatted -- never silently coerced, the
      // shopper is asked to fix it.
      if (!normalizeIndianPhone(String(form.get("phone") ?? ""))) {
        setPhoneError("Enter a valid 10-digit Indian mobile number.");
        focusField("phone");
        return;
      }
    }

    setBusy(true);
    try {
      if (mode === "signin") {
        await signInCustomer(email, password);
        // Signing in via the Company tab never grants B2B pricing by
        // itself (see the comment on entryType above) -- but if this
        // signed-in customer genuinely has no Shopify company/location
        // relationship, say so plainly instead of a silent "Successfully
        // logged in" that implies they got business pricing when they
        // didn't. B2B eligibility is still resolved exclusively from
        // Shopify's real Customer -> Company Contact -> Role Assignment ->
        // Company Location chain (src/lib/b2b.functions.ts) -- this only
        // reads that result, never grants anything itself.
        if (entryType === "company") {
          const signedInToken = getCustomerToken();
          if (signedInToken) await useB2BStore.getState().resolve(signedInToken);
          if (useB2BStore.getState().status === "b2c") {
            toast.warning(
              "Your account is not currently linked to a business account. Please contact Officeneed to complete your business setup.",
            );
          } else {
            toast.success("Successfully logged in");
          }
        } else {
          // Same reasoning as the Company branch above: the Individual tab
          // is just a login form, not a source of truth for account type
          // (see src/lib/b2b.functions.ts -- classification is derived
          // solely from the token, server-side). A customer who happens to
          // be B2B but signed in here must not have account-dependent UI
          // (pricing, etc.) briefly assume B2C before the same global
          // resolve() this app always runs has had a chance to finish --
          // so wait for it here too, exactly like the Company branch,
          // before declaring success. useB2BPriceOverlayMap already
          // gates on `resolved` independently of this await; this just
          // keeps the modal's own success signal honest and consistent.
          const signedInToken = getCustomerToken();
          if (signedInToken) await useB2BStore.getState().resolve(signedInToken);
          toast.success("Successfully logged in");
        }
      } else if (entryType === "company") {
        const confirmPassword = String(form.get("confirmPassword") ?? "");
        if (!upgrade && password !== confirmPassword) throw new Error("Passwords don't match.");
        const fullName = String(form.get("fullName") ?? "").trim();
        const companyName = String(form.get("companyName") ?? "").trim();
        // Already validated non-null above (entryType==="company" &&
        // mode==="register" always covers this branch, upgrade included --
        // see the guard a few lines up) -- `?? ""` only guards the type,
        // never actually hit in normal flow. Submitted in E.164 (+91...),
        // the format Shopify's customerCreate/company-contact phone fields
        // expect, not whatever raw formatting the shopper typed/autofilled.
        const phone = (() => {
          const normalized = normalizeIndianPhone(String(form.get("phone") ?? ""));
          return normalized ? `+${normalized}` : "";
        })();
        const gstNumber = String(form.get("gstNumber") ?? "").trim();
        const addressLine1 = String(form.get("addressLine1") ?? "").trim();
        const addressLine2 = String(form.get("addressLine2") ?? "").trim();
        const city = String(form.get("city") ?? "").trim();
        const state = String(form.get("state") ?? "").trim();
        const pin = String(form.get("pin") ?? "").trim();
        const country = String(form.get("country") ?? "").trim();
        const { firstName, lastName } = splitFullName(fullName);
        if (!upgrade) {
          try {
            await registerCustomer({
              email,
              password,
              ...(firstName ? { firstName } : {}),
              ...(lastName ? { lastName } : {}),
              ...(phone ? { phone } : {}),
              acceptsMarketing,
            });
          } catch (registerErr) {
            // registerCustomer() itself already anticipates that Shopify
            // can commit customerCreate (and fire its own welcome email)
            // even though the response -- or its own internal sign-in
            // probe -- never confirmed that back to us in time (see that
            // function's own comment on REGISTRATION_UNCONFIRMED /
            // SIGN_IN_AFTER_CREATE_TIMEOUT). Losing the business details
            // the shopper already typed behind a real, already-created
            // Shopify customer would be exactly the "customer gets the
            // welcome email but the application vanishes" failure mode --
            // one more sign-in attempt, now that a little more time has
            // passed, recovers the common case. On success this falls
            // through to the EXACT same application-submit code below as
            // a normal registration; on failure it re-throws the
            // ORIGINAL error unchanged, preserving today's existing
            // fallback messaging for the rarer double-failure case.
            if (
              entryType === "company" &&
              registerErr instanceof CustomerAuthError &&
              (registerErr.code === "REGISTRATION_UNCONFIRMED" || registerErr.code === "SIGN_IN_AFTER_CREATE_TIMEOUT")
            ) {
              try {
                await signInCustomer(email, password);
              } catch {
                throw registerErr;
              }
            } else {
              throw registerErr;
            }
          }
        }
        // The Shopify customer is already created and signed in at this
        // point. Registering here NEVER grants B2B pricing by itself
        // anymore (manual approval restored -- see
        // src/lib/business-registration.functions.ts and
        // OfficeNeed approves in Shopify Admin): this intake write is the
        // ONLY thing that happens, creating a 'pending' application an
        // admin must explicitly approve before any real Shopify Company/
        // Contact/Role relationship -- and therefore any Corporate
        // Pricing -- exists. A failure here must never claim the
        // application was submitted when it wasn't.
        const token = getCustomerToken();
        if (token) {
          const draft: BusinessApplicationDraft = {
            companyName,
            gstNumber,
            contactName: fullName,
            ...(phone ? { phone } : {}),
            // Only the `upgrade` form renders address inputs; the compact
            // form leaves them "" so this is omitted. Applied to Shopify
            // only once an admin approves.
            ...(addressLine1 ? { address: { addressLine1, ...(addressLine2 ? { addressLine2 } : {}), city, state, pin, country } } : {}),
          };
          // One application per customer (upsert on customer id), so a
          // retry updates the same row and never creates a duplicate. A
          // retry never calls registerCustomer again.
          const submitApplication = async (): Promise<void> => {
            const outcome = await submitBusinessApplication(
              (d) => saveBusinessRegistration({ data: { token, ...d } }),
              draft,
            );
            await useB2BStore.getState().resolve(token).catch(() => {});
            const customerId = useB2BStore.getState().customerId;
            if (outcome === "submitted") {
              clearApplicationDraft(customerId);
              toast.success("Business Application Submitted", {
                description: "Your business application is pending approval. You can continue shopping with your currently available account, but business pricing and benefits will be available only after approval. We'll notify you when your application has been reviewed.",
                id: "b2b-application-submitted",
                duration: 8000,
                // Bottom placement keeps it clear of the navigation and hero heading.
                position: "bottom-center",
              });
            } else {
              // Keeps a "Finish your business application" banner on the
              // account page until it succeeds.
              if (customerId) saveApplicationDraft(customerId, draft);
              toast.error("Your account is ready, but your business application couldn't be submitted. Please try again.", {
                duration: Infinity,
                action: { label: "Retry", onClick: () => { void submitApplication(); } },
              });
            }
          };
          await submitApplication();
        } else {
          toast.success("Account created successfully");
        }
      } else {
        const firstName = String(form.get("firstName") ?? "").trim();
        const lastName = String(form.get("lastName") ?? "").trim();
        await registerCustomer({
          email,
          password,
          ...(firstName ? { firstName } : {}),
          ...(lastName ? { lastName } : {}),
          acceptsMarketing,
        });
        toast.success("Account created successfully");
      }
      // Embedded: there's no dialog to close, and the visitor is already on
      // the /account/* route they asked for (e.g. /account/orders) -- the
      // parent's own status==="in" check (useCustomer(), which the token
      // event this sign-in/register just fired will refresh) is what makes
      // the requested child route render next, with no navigation needed
      // or wanted here. Navigating to the bare /account index would be the
      // "unnecessary redirect" this was explicitly asked not to do.
      if (!embedded) onOpenChange(false);
      await refreshSaves(true);
      // Complete a guest's pending wishlist save, if the heart icon is
      // what opened this modal in the first place -- exactly once
      // (takePendingSave clears it as it reads it, so a second,
      // unrelated sign-in later in the session can never replay it), and
      // only if it isn't already saved (this customer could already have
      // it saved from another device/session -- toggling would un-save
      // it, which is never the intent here).
      const pendingSaveHandle = takePendingSave();
      if (pendingSaveHandle && !isHandleSaved(pendingSaveHandle)) {
        try {
          await toggleSave(pendingSaveHandle);
          toast.success("Saved to your account.");
        } catch (saveErr) {
          // Non-fatal: the sign-in/registration itself already succeeded.
          console.error("Failed to complete pending wishlist save:", saveErr);
        }
      }
      // Neither sign-in NOR register navigates anymore (this used to
      // hardcode `navigate({ to: "/account" })` for sign-in only -- that
      // was the same "redirects you away from what you were doing"
      // problem register already got fixed for, just not yet applied
      // here). In every non-embedded case this modal is an overlay on top
      // of whatever route the shopper was already on (a product page, a
      // collection, mid-cart, the homepage) -- that route was never left,
      // so simply never calling navigate() here is what "stay on the same
      // page" means, for B2C and B2B alike, sign-in and register alike.
      //
      // The one case that DOES land a shopper on /account -- visiting
      // /account (or /account/orders, /account/profile, ...) directly
      // while signed out -- was never this modal's job to redirect for at
      // all: `embedded` mode renders this exact form inline on that same
      // route instead of as a Radix Dialog (see AuthSurface above), and
      // the `!embedded` guard already skips every line in this block, so
      // signing in there just re-renders that same already-correct route
      // with status flipped to "in" -- no navigate() ever needed or
      // called for that path, before or after this change.
      //
      // Corporate pricing still resolves correctly without a navigation:
      // the B2B store reset()/resolve() and queryClient.invalidateQueries
      // above already ran before this line, so any already-mounted price
      // display on the current page (e.g. useB2BPriceOverlayMap on a PDP)
      // picks up the new contextual price via its own React Query
      // invalidation, with no route change required to trigger it.
    } catch (error) {
      // The Shopify customer WAS created here -- this is a distinct
      // outcome from every other error below, which all mean registration
      // itself failed. Reported as its own case, not folded into the
      // generic toast, so it never reads like something went wrong.
      if (error instanceof CustomerAuthError && error.code === "PENDING_ACTIVATION") {
        toast.success(
          entryType === "company"
            ? "Your account has been created. Check your email to activate it, then sign in and add your business details from Account Settings → Business Account."
            : "Your account has been created. Please check your email to activate it, then sign in.",
        );
        // Nothing left to fill in on this form -- activation happens by
        // email, not here. Signing in now will correctly still say "not
        // activated yet" (see signInErrorMessage's own CUSTOMER_DISABLED
        // branch) until they've actually clicked that link, so this isn't
        // a false promise, just the right screen to land on meanwhile.
        setMode("signin");
        return;
      }
      // An email that's already registered should send the shopper to
      // sign in, not leave them stuck on a failed "Create Account" form.
      if (error instanceof CustomerAuthError && (error.code === "TAKEN" || error.code === "REGISTRATION_UNCONFIRMED" || error.code === "SIGN_IN_AFTER_CREATE_TIMEOUT")) {
        setMode("signin");
      }
      if (mode === "signin" && !(error instanceof CustomerAuthError)) {
        // Not a Shopify-identified auth failure (those are already mapped
        // to friendly text in signInCustomer) -- a network/proxy/infra
        // failure instead. Never show its raw message.
        console.error("Sign-in failed:", error);
        toast.error("We couldn't sign you in right now. Please try again in a moment.");
      } else {
        if (error instanceof CustomerAuthError) toast.error(error.message);
        else {
          console.error("Account request failed:", error);
          toast.error("We couldn't complete your request. Please try again.");
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const isCompanyRegister = entryType === "company" && mode === "register";
  // Gates the redesigned two-column Customer layout below. Scoped tightly
  // to entryType==="customer" && mode!=="forgot" so Company sign-in/
  // register and the (currently entryType-agnostic) forgot-password
  // screen keep rendering through the untouched branch further down --
  // neither their markup nor their behavior changes.
  const showCustomerAuthLayout = entryType === "customer" && mode !== "forgot";
  // Same idea for the redesigned two-column Company layout -- excludes
  // `upgrade` (a signed-in B2C customer adding a business from the account
  // page) on purpose: that flow has different copy/fields (no email,
  // no password) and isn't one of the two states this redesign covers, so
  // it keeps rendering through the untouched branch, same as forgot.
  const showCompanyAuthLayout = entryType === "company" && mode !== "forgot" && !upgrade;
  // Remount the form whenever the mode/tab changes so no field value
  // (notably email/password) is carried between Sign in, Customer
  // register and Company register -- same-position inputs were
  // otherwise reused by React and kept their typed/autofilled values.
  const formKey = `${entryType}-${mode}`;

  // Browsers (Chrome's password manager) silently fill saved credentials
  // into editable email/password fields the moment they appear. Starting
  // read-only and unlocking on first focus stops that silent fill while
  // still letting the shopper pick a saved login from the dropdown.
  const noAutofill = {
    readOnly: true,
    onFocus: (e: React.FocusEvent<HTMLInputElement>) => e.currentTarget.removeAttribute("readonly"),
    onPointerDown: (e: React.PointerEvent<HTMLInputElement>) => e.currentTarget.removeAttribute("readonly"),
  };

  const sectionLabel = (text: string) => (
    <div className="flex items-center gap-3 pt-2">
      <span className="text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{text}</span>
      <span className="h-px flex-1 bg-border" />
    </div>
  );

  const passwordField = mode === "forgot" ? null : (
    <div className="space-y-2">
      <Label htmlFor="password">Password</Label>
      <PasswordInput
        id="password"
        name="password"
        required
        minLength={5}
        defaultValue=""
        autoComplete={mode === "signin" ? "current-password" : "new-password"}
        {...noAutofill}
      />
      {mode === "signin" ? (
        <div className="text-right">
          <button
            type="button"
            className="text-sm text-primary hover:underline"
            onClick={() => {
              setRecoverySent(false);
              setMode("forgot");
            }}
          >
            Forgot your password?
          </button>
        </div>
      ) : null}
    </div>
  );

  // Optional email-marketing opt-in, rendered only on forms that create a
  // new Shopify customer (never sign-in, forgot, or the signed-in upgrade).
  // Unchecked by default and independent of every required field; the
  // form remounts on tab/mode change (formKey), so it always starts
  // unchecked. Radix renders a <button>, which the <Label htmlFor> labels;
  // the description/helper are attached via aria-describedby so the
  // accessible name stays the short label.
  const marketingConsentField = (
    <div className="rounded-xl border border-border bg-muted/40 p-4">
      <div className="flex items-start gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-background">
          <Gift className="size-4 text-foreground" strokeWidth={1.75} aria-hidden="true" />
        </span>
        <div className="space-y-0.5">
          <p className="text-sm font-semibold leading-snug text-foreground">Get more from Officeneed</p>
          <p className="text-xs leading-snug text-muted-foreground">Exclusive offers for your business and everyday needs.</p>
        </div>
      </div>
      <div className="mt-3 flex items-start gap-3 border-t border-border pt-3">
        <Checkbox
          id="acceptsMarketing"
          name="acceptsMarketing"
          className="mt-0.5"
          aria-describedby="acceptsMarketing-description acceptsMarketing-helper"
        />
        <div className="space-y-1">
          <Label htmlFor="acceptsMarketing" className="cursor-pointer text-sm font-medium leading-snug text-foreground">
            Send me exclusive offers &amp; updates
          </Label>
          <p id="acceptsMarketing-description" className="text-xs leading-relaxed text-muted-foreground">
            Be the first to hear about gifting deals, special promotions, new arrivals and exclusive savings from Officeneed.
          </p>
          <p id="acceptsMarketing-helper" className="text-[0.7rem] text-muted-foreground/80">
            Optional. Unsubscribe anytime.
          </p>
        </div>
      </div>
    </div>
  );

  const authContent = (
    <>
      {showCustomerAuthLayout ? (
        <AuthSurface embedded={embedded} className="flex max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-1.5rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-md lg:max-w-4xl lg:flex-row">
          {/* Compact image banner -- mobile/tablet only (below lg:). Fixed,
              modest height so the form stays the priority; no text overlay
              here (the DialogHeader below already carries the copy at this
              size). Same image asset as the desktop panel, never swapped
              when switching Sign In <-> Create Account. */}
          {/* Promotional banner: shown whole with object-contain on its #F5F5F5 background. */}
          <div className="relative aspect-[3/2] max-h-[32dvh] w-full shrink-0 overflow-hidden bg-[#F5F5F5] lg:hidden">
            <img
              src={customerAuthPromoBanner}
              alt="Officeneed Promotional Offers"
              width={768}
              height={768}
              decoding="async"
              className="h-full w-full object-contain"
            />
          </div>

          {/* Visual panel -- desktop only (lg:+): the promotional banner alone, edge to edge with object-contain. */}
          <div className="relative hidden shrink-0 items-center justify-center overflow-hidden bg-[#F5F5F5] lg:flex lg:w-1/2">
            <img
              src={customerAuthPromoBanner}
              alt="Officeneed Promotional Offers"
              width={768}
              height={768}
              decoding="async"
              className="h-auto max-h-full w-full object-contain"
            />
          </div>

          {/* Form column -- same handleSubmit, same field names, same
              passwordField/noAutofill helpers the Company/forgot branch
              below uses; only the markup/spacing around them is new. */}
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="shrink-0 space-y-4 px-5 pb-4 pt-6 sm:px-8 sm:pt-8">
              <div className="flex flex-col space-y-1.5 text-center sm:text-left">
                <h2 className="text-lg font-semibold leading-none tracking-tight">{mode === "signin" ? "Welcome back" : "Create your account"}</h2>
                <p className="text-sm text-muted-foreground">
                  {mode === "signin"
                    ? "Sign in to access your orders, saved products, and account details."
                    : "Join Officeneed to track orders, save products, and manage your account."}
                </p>
              </div>
              <Tabs
                value={entryType}
                onValueChange={(v) => {
                  setEntryType(v as "customer" | "company");
                  setMode("signin");
                  setGstError(null);
                  setPhoneError(null);
                }}
                className="w-full"
              >
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="customer">Individual</TabsTrigger>
                  <TabsTrigger value="company">Corporate</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            <form key={formKey} onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col" autoComplete="on">
              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 pb-4 pt-1 sm:px-8" data-scrollable="true">
                {mode === "register" ? (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="firstName">First Name</Label>
                      <Input id="firstName" name="firstName" autoComplete="given-name" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="lastName">Last Name</Label>
                      <Input id="lastName" name="lastName" autoComplete="family-name" />
                    </div>
                  </div>
                ) : null}
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" name="email" type="email" required autoComplete="email" defaultValue="" placeholder="you@example.com" {...noAutofill} />
                </div>
                {passwordField}
                {mode === "register" ? marketingConsentField : null}
              </div>

              <div className="shrink-0 px-5 pb-5 pt-3 sm:px-8">
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? <Loader2 className="size-4 animate-spin mr-2" /> : null}
                  {mode === "signin" ? "Sign In" : "Create Account"}
                </Button>
              </div>
            </form>

            <div className="shrink-0 px-5 pb-6 text-center text-sm text-muted-foreground sm:px-8">
              <button
                type="button"
                className="text-primary hover:underline font-medium"
                onClick={() => setMode(mode === "signin" ? "register" : "signin")}
              >
                {mode === "signin" ? "New here? Create an account" : "Already have an account? Sign in"}
              </button>
            </div>
          </div>
        </AuthSurface>
      ) : showCompanyAuthLayout ? (
        <AuthSurface embedded={embedded} className="flex max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-1.5rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-md lg:max-w-4xl lg:flex-row">
          {/* Compact image banner -- mobile/tablet only (below lg:). */}
          <div className="relative aspect-[3/2] max-h-[32dvh] w-full shrink-0 overflow-hidden bg-[#F5F5F5] lg:hidden">
            <img
              src={customerAuthPromoBanner}
              alt="Officeneed Promotional Offers"
              width={768}
              height={768}
              decoding="async"
              className="h-full w-full object-contain"
            />
          </div>

          {/* Visual panel -- desktop only (lg:+): the promotional banner alone, edge to edge with object-contain. */}
          <div className="relative hidden shrink-0 items-center justify-center overflow-hidden bg-[#F5F5F5] lg:flex lg:w-1/2">
            <img
              src={customerAuthPromoBanner}
              alt="Officeneed Promotional Offers"
              width={768}
              height={768}
              decoding="async"
              className="h-auto max-h-full w-full object-contain"
            />
          </div>

          {/* Form column -- same handleSubmit/field names/validation the
              untouched branch below uses for upgrade and for forgot
              password; only the markup/organization is new. */}
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="shrink-0 space-y-4 px-5 pb-4 pt-6 sm:px-8 sm:pt-8">
              <div className="flex flex-col space-y-1.5 text-center sm:text-left">
                <h2 className="text-lg font-semibold leading-none tracking-tight">{mode === "signin" ? "Welcome back, business" : "Create your business account"}</h2>
                <p className="text-sm text-muted-foreground">
                  {mode === "signin"
                    ? "Sign in to access your corporate pricing, orders, and account details."
                    : "Register your business to access corporate pricing, streamlined ordering, and more."}
                </p>
              </div>
              <Tabs
                value={entryType}
                onValueChange={(v) => {
                  setEntryType(v as "customer" | "company");
                  setMode("signin");
                  setGstError(null);
                  setPhoneError(null);
                }}
                className="w-full"
              >
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="customer">Individual</TabsTrigger>
                  <TabsTrigger value="company">Corporate</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            <form key={formKey} onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col" autoComplete="on">
              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 pb-4 pt-1 sm:px-8" data-scrollable="true">
                {mode === "signin" ? (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="email">Business Email</Label>
                      <Input id="email" name="email" type="email" required autoComplete="email" defaultValue="" placeholder="you@company.com" {...noAutofill} />
                    </div>
                    {passwordField}
                  </>
                ) : (
                  <>
                    {sectionLabel("Business information")}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="fullName">Full Name</Label>
                        <Input id="fullName" name="fullName" autoComplete="name" required defaultValue={draftPrefill?.contactName ?? ""} />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="companyName">Company Name</Label>
                        <Input id="companyName" name="companyName" autoComplete="organization" required defaultValue={draftPrefill?.companyName ?? ""} />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="email">Email</Label>
                        <Input id="email" name="email" type="email" required autoComplete="email" defaultValue="" placeholder="you@company.com" {...noAutofill} />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="phone">Phone Number</Label>
                        <Input
                          id="phone"
                          name="phone"
                          type="tel"
                          required
                          autoComplete="tel"
                          defaultValue={draftPrefill?.phone ?? "+91 "}
                          placeholder="+91 98765 43210"
                          aria-invalid={phoneError ? true : undefined}
                          aria-describedby={phoneError ? "phone-error" : undefined}
                          onChange={() => { if (phoneError) setPhoneError(null); }}
                        />
                        <FieldError id="phone-error" message={phoneError} />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="gstNumber">GST Number</Label>
                      <Input
                        id="gstNumber"
                        name="gstNumber"
                      defaultValue={draftPrefill?.gstNumber ?? ""}
                        required
                        autoComplete="off"
                        placeholder="22AAAAA0000A1Z5"
                        aria-invalid={gstError ? true : undefined}
                        aria-describedby={gstError ? "gst-error" : undefined}
                        onChange={() => { if (gstError) setGstError(null); }}
                      />
                      <FieldError id="gst-error" message={gstError} />
                    </div>

                    {/* Deliberately no Business Address section here --
                        registration no longer collects the registered
                        business address (see saveBusinessRegistration's
                        optional `address` input). It's added later from Account
                        Settings -> Business Account -> Edit Details
                        (BusinessDetailsFormDialog in account.profile.tsx /
                        updateB2BLocationDetails), which is unrelated to and
                        never overwritten by a B2B order's delivery address
                        at checkout. */}
                    {sectionLabel("Account security")}
                    <div className="grid gap-4 sm:grid-cols-2">
                      {passwordField}
                      <div className="space-y-2">
                        <Label htmlFor="confirmPassword">Confirm Password</Label>
                        <PasswordInput id="confirmPassword" name="confirmPassword" required minLength={5} defaultValue="" autoComplete="new-password" {...noAutofill} />
                      </div>
                    </div>
                    {marketingConsentField}
                  </>
                )}
              </div>

              <div className="shrink-0 border-t border-border bg-background px-5 pb-5 pt-3 sm:px-8">
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? <Loader2 className="size-4 animate-spin mr-2" /> : null}
                  {mode === "signin" ? "Sign In" : "Create Business Account"}
                </Button>
              </div>
            </form>

            <div className="shrink-0 px-5 pb-6 text-center text-sm text-muted-foreground sm:px-8">
              <button
                type="button"
                className="text-primary hover:underline font-medium"
                onClick={() => setMode(mode === "signin" ? "register" : "signin")}
              >
                {mode === "signin" ? "New business? Create a business account" : "Already have an account? Sign in"}
              </button>
            </div>
          </div>
        </AuthSurface>
      ) : (
      <AuthSurface
        embedded={embedded}
        className={
          "flex max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-1.5rem)] flex-col gap-0 overflow-hidden p-0 " +
          (isCompanyRegister ? "sm:max-w-[580px]" : "sm:max-w-md")
        }
        embeddedClassName="max-w-xl"
      >
        <div className="shrink-0 space-y-4 px-5 pb-4 pt-6 sm:px-6">
          <div className="flex flex-col space-y-1.5 text-center sm:text-left">
            <h2 className="text-lg font-semibold leading-none tracking-tight">
              {mode === "forgot"
                ? "Reset your password"
                : entryType === "company"
                  ? mode === "signin" ? "Sign in to your business account" : upgrade ? "Register your business" : "Create your business account"
                  : mode === "signin" ? "Sign in to your account" : "Create your account"}
            </h2>
            <p className="text-sm text-muted-foreground">
              {mode === "forgot"
                ? recoverySent
                  ? "Check your email for the next step."
                  : "Enter your email and we'll send you a link to reset your password."
                : entryType === "company"
                  ? mode === "signin"
                    ? "Sign in with your business email to see your orders and saved products."
                    : "Register your business for corporate access and pricing."
                  : mode === "signin"
                    ? "Sign in to see your orders and saved products."
                    : "Create an account to track your orders and keep a list of saved products."}
            </p>
          </div>

          {mode === "forgot" || upgrade ? null : (
            <Tabs
              value={entryType}
              onValueChange={(v) => {
                setEntryType(v as "customer" | "company");
                setMode("signin");
                setGstError(null);
                setPhoneError(null);
              }}
              className="w-full"
            >
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="customer">Individual</TabsTrigger>
                <TabsTrigger value="company">Corporate</TabsTrigger>
              </TabsList>
            </Tabs>
          )}
        </div>

        {mode === "forgot" && recoverySent ? (
          <p className="px-5 py-4 text-sm text-foreground sm:px-6">
            We've sent a password reset link if an account exists for this email.
          </p>
        ) : (
          <form key={formKey} onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col" autoComplete="on">
            <div
              className={
                "min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 pb-4 sm:px-6 " +
                (isCompanyRegister ? "border-t border-border pt-4" : "pt-1")
              }
              data-scrollable="true"
            >
              {isCompanyRegister ? (
                <>
                  {sectionLabel("Business information")}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="fullName">Full Name</Label>
                      <Input id="fullName" name="fullName" autoComplete="name" required defaultValue={draftPrefill?.contactName ?? ""} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="companyName">Company Name</Label>
                      <Input id="companyName" name="companyName" autoComplete="organization" required defaultValue={draftPrefill?.companyName ?? ""} />
                    </div>
                    {upgrade ? null : (
                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input id="email" name="email" type="email" required autoComplete="email" defaultValue="" placeholder="you@company.com" {...noAutofill} />
                    </div>
                    )}
                    <div className="space-y-2">
                      <Label htmlFor="phone">Phone Number</Label>
                      <Input
                        id="phone"
                        name="phone"
                        type="tel"
                        required
                        autoComplete="tel"
                        defaultValue={draftPrefill?.phone ?? "+91 "}
                        placeholder="+91 98765 43210"
                        aria-invalid={phoneError ? true : undefined}
                          aria-describedby={phoneError ? "phone-error" : undefined}
                        onChange={() => { if (phoneError) setPhoneError(null); }}
                      />
                      <FieldError id="phone-error" message={phoneError} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="gstNumber">GST Number</Label>
                    <Input
                      id="gstNumber"
                      name="gstNumber"
                      defaultValue={draftPrefill?.gstNumber ?? ""}
                      required
                      autoComplete="off"
                      placeholder="22AAAAA0000A1Z5"
                      aria-invalid={gstError ? true : undefined}
                        aria-describedby={gstError ? "gst-error" : undefined}
                      onChange={() => { if (gstError) setGstError(null); }}
                    />
                    <FieldError id="gst-error" message={gstError} />
                  </div>

                  {sectionLabel("Business address")}
                  <div className="space-y-2">
                    <Label htmlFor="addressLine1">Address Line 1</Label>
                    <Input id="addressLine1" name="addressLine1" required autoComplete="address-line1" defaultValue={draftPrefill?.address?.addressLine1 ?? ""} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="addressLine2">Address Line 2 (optional)</Label>
                    <Input id="addressLine2" name="addressLine2" autoComplete="address-line2" defaultValue={draftPrefill?.address?.addressLine2 ?? ""} />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="city">City</Label>
                      <Input id="city" name="city" required autoComplete="address-level2" defaultValue={draftPrefill?.address?.city ?? ""} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="state">State</Label>
                      <Input id="state" name="state" required autoComplete="address-level1" defaultValue={draftPrefill?.address?.state ?? ""} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="pin">PIN / Postal Code</Label>
                      <Input id="pin" name="pin" required autoComplete="postal-code" inputMode="numeric" defaultValue={draftPrefill?.address?.pin ?? ""} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="country">Country</Label>
                      <Input id="country" name="country" required autoComplete="country-name" defaultValue="India" />
                    </div>
                  </div>

                  {upgrade ? null : (<>
                  {sectionLabel("Account security")}
                  <div className="grid gap-4 sm:grid-cols-2">
                    {passwordField}
                    <div className="space-y-2">
                      <Label htmlFor="confirmPassword">Confirm Password</Label>
                      <PasswordInput id="confirmPassword" name="confirmPassword" required minLength={5} defaultValue="" autoComplete="new-password" {...noAutofill} />
                    </div>
                  </div>
                  {marketingConsentField}
                  </>)}
                </>
              ) : (
                <>
                  {mode === "register" ? (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="firstName">First Name</Label>
                        <Input id="firstName" name="firstName" autoComplete="given-name" />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="lastName">Last Name</Label>
                        <Input id="lastName" name="lastName" autoComplete="family-name" />
                      </div>
                    </div>
                  ) : null}
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input id="email" name="email" type="email" required autoComplete={mode === "signin" ? "username" : "email"} defaultValue="" placeholder="you@example.com" {...noAutofill} />
                  </div>
                  {passwordField}
                  {mode === "register" ? marketingConsentField : null}
                </>
              )}
            </div>

            <div className={"shrink-0 px-5 pb-5 pt-3 sm:px-6 " + (isCompanyRegister ? "border-t border-border bg-background" : "")}>
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? <Loader2 className="size-4 animate-spin mr-2" /> : null}
                {mode === "forgot" ? "Send Reset Link" : mode === "signin" ? "Sign In" : isCompanyRegister ? (upgrade ? "Register My Business" : "Create Business Account") : "Create Account"}
              </Button>
            </div>
          </form>
        )}

        {upgrade ? null : (
        <div className="shrink-0 px-5 pb-5 text-center text-sm text-muted-foreground sm:px-6">
          <button
            type="button"
            className="text-primary hover:underline font-medium"
            onClick={() => {
              setGstError(null);
              setPhoneError(null);
              if (mode === "forgot") {
                setRecoverySent(false);
                setMode("signin");
              } else {
                setMode(mode === "signin" ? "register" : "signin");
              }
            }}
          >
            {mode === "forgot"
              ? "Back to sign in"
              : mode === "signin"
                ? entryType === "company" ? "New business? Create a business account" : "New here? Create an account"
                : "Already have an account? Sign in"}
          </button>
        </div>
        )}
      </AuthSurface>
      )}
    </>
  );

  if (embedded) return authContent;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {authContent}
    </Dialog>
  );
}

/**
 * The Navbar loads this modal on demand (React.lazy) the first time it is
 * needed. CustomerAuthModal initializes its mode (sign-in / register /
 * company upgrade) on the closed -> open transition, so a component that
 * mounts already open would skip that step. This wrapper mounts it closed,
 * then passes the real `open` on the next render, so the transition -- and
 * every initialization it drives -- happens exactly as when always mounted.
 */
export function DeferredCustomerAuthModal({
  open,
  onOpenChange,
  initialEntryType,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialEntryType?: "customer" | "company" | undefined;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return <CustomerAuthModal open={mounted && open} onOpenChange={onOpenChange} initialEntryType={initialEntryType} />;
}
