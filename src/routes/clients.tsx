import { createFileRoute } from '@tanstack/react-router'
import { Navbar } from '@/components/officeneed/Navbar'
import { Footer } from '@/components/officeneed/Footer'
import { ALL_CLIENT_LOGOS } from '@/lib/client-logos'

export const Route = createFileRoute('/clients')({
  staticData: { sitemap: true },
  component: ClientsPage,
  head: () => ({
    meta: [
      { title: 'Our Clients — Officeneed' },
      { name: 'description', content: 'See the businesses that trust Officeneed.' },
      { property: 'og:title', content: 'Our Clients — Officeneed' },
      { property: 'og:description', content: 'Businesses across banking, insurance, education and industry that trust Officeneed for corporate procurement.' },
      { property: 'og:type', content: 'website' },
      { property: 'og:url', content: 'https://officeneed.store/clients' },
    ],
    links: [{ rel: 'canonical', href: 'https://officeneed.store/clients' }],
  }),
})

// Same list the homepage logo strip uses (see lib/client-logos.ts); this page
// keeps showing every file, as before.
const logos = ALL_CLIENT_LOGOS

function ClientsPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />
      <main className="flex-1 w-full">
        <section className="py-20 px-6 max-w-7xl mx-auto text-center">
          <h1 className="text-4xl md:text-5xl font-light mb-6 text-foreground tracking-tight">Trusted by Industry Leaders</h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto font-light">We are proud to partner with forward-thinking businesses, providing them with the premium workspace solutions they need to thrive.</p>
        </section>
        
        <section className="py-16 px-6 max-w-7xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {logos.map((logo, i) => (
              <div key={i} className="aspect-[3/2] bg-background border border-border/50 rounded-lg flex items-center justify-center p-6 hover:shadow-sm transition-shadow">
                <img src={logo.src} alt={logo.name ? `${logo.name} logo` : ''} className="max-w-full max-h-full object-contain filter grayscale hover:grayscale-0 transition-all duration-300 opacity-70 hover:opacity-100" />
              </div>
            ))}
          </div>
        </section>

        <section className="py-24 px-6 max-w-4xl mx-auto text-center">
          <h2 className="text-2xl font-medium mb-4">Join our network of B2B partners</h2>
          <p className="text-muted-foreground mb-8">Discover how Officeneed can streamline your corporate procurement process.</p>
          <button className="px-8 py-3 bg-foreground text-background rounded-md text-sm font-medium hover:opacity-90 transition-opacity">
            Become a Client
          </button>
        </section>
      </main>
      <Footer />
    </div>
  )
}
