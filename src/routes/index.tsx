import { createFileRoute } from "@tanstack/react-router";
import { Navbar } from "@/components/officeneed/Navbar";
import { Hero } from "@/components/officeneed/Hero";
import { ShoppingPathways } from "@/components/officeneed/ShoppingPathways";
import { ClientLogoStrip } from "@/components/officeneed/ClientLogoStrip";
import { BusinessProductsRail, LuxuryProductsRail } from "@/components/officeneed/HomeProductRails";
import { CorporateGiftingCollections } from "@/components/officeneed/CorporateGiftingCollections";
import { Footer } from "@/components/officeneed/Footer";
import { useLauncherCornerAvoidance } from "@/hooks/useLauncherCornerAvoidance";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Officeneed — One Vendor. Multiple Solutions." },
      {
        name: "description",
        content:
          "Corporate procurement made simpler: gifting, office stationery, IT infrastructure, printing & branding and luxury gifting from one accountable partner.",
      },
      { property: "og:title", content: "Officeneed — One Vendor. Multiple Solutions." },
      {
        property: "og:description",
        content:
          "Premium corporate procurement across gifting, stationery, IT, printing and luxury — under one platform.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:url", content: "https://officeneed.store/" },
    ],
    links: [{ rel: "canonical", href: "https://officeneed.store/" }],
  }),
  component: Index,
});

/**
 * B2B-first homepage: the two buyer journeys straight after the hero, then
 * business products, the corporate gifting proposition, and personal &
 * luxury gifting last -- business and luxury products never share a row.
 */
function Index() {
  useLauncherCornerAvoidance();
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main>
        <Hero />
        <ShoppingPathways />
        <ClientLogoStrip />
        <BusinessProductsRail />
        <CorporateGiftingCollections />
        <LuxuryProductsRail />
      </main>
      <Footer />
    </div>
  );
}
