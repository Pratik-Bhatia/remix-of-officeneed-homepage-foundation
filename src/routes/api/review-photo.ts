import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/review-photo")({
  staticData: { sitemap: false },
  server: { handlers: { GET: async ({ request }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { serveReviewPhoto } = await import("@/lib/review-photo-access.server");
    return serveReviewPhoto(new URL(request.url), supabaseAdmin);
  } } },
});
