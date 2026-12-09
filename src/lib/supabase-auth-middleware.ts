import { createMiddleware } from "@tanstack/react-start";

/**
 * Same job as the generated src/integrations/supabase/auth-attacher.ts
 * (attach the signed-in Supabase session's bearer token to every server
 * function call), without making every visitor download supabase-js.
 *
 * Registered globally in src/start.ts, the generated attacher's static import
 * put the whole supabase-js client (~210 KB raw, ~55 KB gzipped) into the
 * entry chunk of EVERY page, and nearly every page calls a server function
 * (catalogue, collections) right after load. Shoppers sign in with Shopify,
 * not Supabase, so they never have a Supabase session: for them no token was
 * ever attached, and none is now -- without loading the client at all.
 *
 * The client is still loaded (and the token attached exactly as before)
 * whenever a session could exist: a stored `sb-<project>-auth-token` key
 * (Supabase's default storage key, written on sign-in), a Lovable preview
 * host (sessions are brokered from the editor, not stored locally), or a
 * browser that blocks storage (sessions then live only in memory).
 */
const PREVIEW_ZONES = ["lovableproject.com", "lovableproject-dev.com", "lovable.app", "gpt-eng.com", "gptengineer.run"];

function mayHaveSupabaseSession(): boolean {
  if (typeof window === "undefined") return true;
  const host = window.location.hostname;
  if (PREVIEW_ZONES.some((z) => host === z || host.endsWith(`.${z}`))) return true;
  try {
    const storage = window.localStorage;
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key && key.startsWith("sb-") && key.endsWith("-auth-token")) return true;
    }
    return false;
  } catch {
    return true;
  }
}

export const attachSupabaseAuthLazily = createMiddleware({ type: "function" }).client(async ({ next }) => {
  if (!mayHaveSupabaseSession()) return next({ headers: {} });
  const { supabase } = await import("@/integrations/supabase/client");
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return next({
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
});
