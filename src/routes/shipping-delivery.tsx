import { createFileRoute, Link } from '@tanstack/react-router'
import { Navbar } from '@/components/officeneed/Navbar'
import { Footer } from '@/components/officeneed/Footer'
import { REPLACEMENT_POLICY, REPLACEMENT_POLICY_PATH, REPLACEMENT_WINDOW_TEXT } from '@/config/replacement-policy'

export const Route = createFileRoute('/shipping-delivery')({
  staticData: { sitemap: true },
  component: ShippingDeliveryPage,
  head: () => ({
    meta: [
      { title: 'Shipping & Delivery — Officeneed' },
      { name: 'description', content: 'Officeneed ships across India only. Read about dispatch, delivery and order tracking.' },
      { property: 'og:title', content: 'Shipping & Delivery — Officeneed' },
      { property: 'og:description', content: 'Officeneed ships across India only. Read about dispatch, delivery and order tracking.' },
      { property: 'og:type', content: 'website' },
      { property: 'og:url', content: 'https://officeneed.store/shipping-delivery' },
      { name: 'twitter:card', content: 'summary' },
    ],
    links: [{ rel: 'canonical', href: 'https://officeneed.store/shipping-delivery' }],
  }),
})

function ShippingDeliveryPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col text-foreground">
      <Navbar />
      <main className="flex-1 w-full py-16 px-4 md:px-8">
        <div className="max-w-3xl mx-auto">
          <h1 className="text-4xl font-light tracking-tight mb-12">Shipping & Delivery</h1>

          <div className="space-y-12">
            <section>
              <h2 className="text-2xl font-medium mb-4">Shipping Coverage</h2>
              <p className="text-muted-foreground leading-relaxed">
                We currently ship across India only. International shipping is not available at this time.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-medium mb-4">Dispatch Time</h2>
              <p className="text-muted-foreground leading-relaxed">
                Orders are dispatched within 24 hours of placing your order. Custom-branded orders are dispatched after
                artwork approval and production, as confirmed on your order or quotation.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-medium mb-4">Shipping Charges</h2>
              <p className="text-muted-foreground leading-relaxed">
                Applicable shipping charges for your order are calculated and displayed before payment.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-medium mb-4">Shipment Confirmation & Order Tracking</h2>
              <p className="text-muted-foreground leading-relaxed">
                You will receive a shipment confirmation with tracking details once your order has been dispatched.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-medium mb-4">Damages in Transit</h2>
              <p className="text-muted-foreground leading-relaxed">
                Please inspect your shipment on delivery. If a product arrives damaged, defective or incorrect, you can
                request a replacement within {REPLACEMENT_WINDOW_TEXT} of delivery under our{' '}
                <Link to={REPLACEMENT_POLICY_PATH} className="text-foreground underline underline-offset-4">
                  {REPLACEMENT_POLICY.title}
                </Link>
                . An unboxing video is mandatory as proof for every claim. Some categories, such as fragrances, branded
                electronics and branded or customized products, have different rules; see the policy for details.
              </p>
            </section>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}
