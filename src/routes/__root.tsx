import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import openSansLatin from "../assets/fonts/open-sans-latin.woff2?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { Toaster } from "@/components/ui/sonner";
import { useCartSync } from "@/hooks/useCartSync";
import { useCouponPolicy } from "@/hooks/useCouponPolicy";
import { useB2BSync } from "@/hooks/useB2BSync";
import { LazyChatWidget } from "@/components/officeneed/LazyChatWidget";
import { ReviewToast } from "@/components/officeneed/ReviewToast";
import { DiscountLinkHandler } from "@/components/officeneed/DiscountLinkHandler";
import { MetaPixel } from "@/components/officeneed/MetaPixel";
import { GoogleAnalytics } from "@/components/officeneed/GoogleAnalytics";
import { Clarity } from "@/components/officeneed/Clarity";
import { META_PIXEL_ID } from "@/lib/meta-pixel";



function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Officeneed — Corporate Procurement, Gifting & Office Supplies" },
      { name: "description", content: "Corporate procurement made simpler." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      // Google Search Console ownership verification for https://officeneed.store/
      { name: "google-site-verification", content: "wKVyjGtv1eWOXoI9rOa6pxmIEUVphl3C7lNINjOaimM" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      // Open Sans is self-hosted (@font-face in styles.css) instead of a
      // render-blocking Google Fonts stylesheet on two extra origins. Only the
      // latin subset -- needed by every page's text -- is preloaded; the
      // others (₹, ★, →) load on demand via unicode-range.
      { rel: "preload", href: openSansLatin, as: "font", type: "font/woff2", crossOrigin: "anonymous" },
      // `?v=3` busts the browser's long-lived favicon cache after the emblem was replaced or refined.
      { rel: "icon", type: "image/x-icon", sizes: "16x16 32x32 48x48", href: "/favicon.ico?v=3" },
      { rel: "icon", type: "image/png", sizes: "16x16", href: "/favicon-16x16.png?v=3" },
      { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon-32x32.png?v=3" },
      { rel: "icon", type: "image/png", sizes: "48x48", href: "/favicon-48.png?v=3" },
      { rel: "icon", type: "image/png", sizes: "64x64", href: "/favicon.png?v=3" },
      { rel: "icon", type: "image/png", sizes: "192x192", href: "/favicon-192.png?v=3" },
      { rel: "apple-touch-icon", type: "image/png", sizes: "180x180", href: "/apple-touch-icon.png?v=3" },
      { rel: "manifest", href: "/site.webmanifest" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {META_PIXEL_ID ? (
          <noscript>
            <img height="1" width="1" style={{ display: "none" }} alt="" src={`https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1`} />
          </noscript>
        ) : null}
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
      <LazyChatWidget />
      {/* Desktop-only real-review highlight, bottom-left; session-throttled. */}
      <ReviewToast />
      <CartSync />
      <DiscountLinkHandler />
      <B2BSync />
      <MetaPixel />
      <GoogleAnalytics />
      <Clarity />
      <Toaster position="top-center" />
    </QueryClientProvider>
  );
}

function CartSync() {
  useCartSync();
  useCouponPolicy();
  return null;
}

function B2BSync() {
  useB2BSync();
  return null;
}
