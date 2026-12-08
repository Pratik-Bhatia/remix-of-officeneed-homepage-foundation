import { createFileRoute } from '@tanstack/react-router'
import { Navbar } from '@/components/officeneed/Navbar'
import { Footer } from '@/components/officeneed/Footer'
import {
  REPLACEMENT_EXCEPTIONS,
  REPLACEMENT_POLICY,
  REPLACEMENT_SUPPORT_EMAIL,
  REPLACEMENT_WINDOW_HOURS,
  REPLACEMENT_WINDOW_TEXT,
} from '@/config/replacement-policy'

const META_DESCRIPTION = `Officeneed's ${REPLACEMENT_WINDOW_HOURS}-hour replacement guarantee for damaged, defective or incorrect products, counted from delivery. An unboxing video is required. Fragrances, branded electronics and branded or customized products have their own rules.`

export const Route = createFileRoute('/returns-refunds')({
  staticData: { sitemap: true },
  component: ReturnsRefundsPage,
  head: () => ({
    meta: [
      { title: 'Returns & Replacements — Officeneed' },
      { name: 'description', content: META_DESCRIPTION },
      { property: 'og:title', content: 'Returns & Replacements — Officeneed' },
      { property: 'og:description', content: META_DESCRIPTION },
      { property: 'og:type', content: 'website' },
      { property: 'og:url', content: 'https://officeneed.store/returns-refunds' },
      { name: 'twitter:card', content: 'summary' },
    ],
    links: [{ rel: 'canonical', href: 'https://officeneed.store/returns-refunds' }],
  }),
})

function ReturnsRefundsPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col text-foreground">
      <Navbar />
      <main className="flex-1 w-full py-16 px-4 md:px-8">
        <div className="max-w-3xl mx-auto">
          <h1 className="text-4xl font-light tracking-tight mb-12">Returns & Replacements</h1>

          <div className="space-y-12">
            <section>
              <h2 className="text-2xl font-medium mb-4">{REPLACEMENT_POLICY.title}</h2>
              <p className="text-muted-foreground leading-relaxed">{REPLACEMENT_POLICY.summary}</p>
              <p className="text-muted-foreground leading-relaxed mt-4">{REPLACEMENT_POLICY.windowStart}</p>
            </section>

            <section>
              <h2 className="text-2xl font-medium mb-4">What Is Covered</h2>
              <ul className="list-disc pl-5 space-y-2 text-muted-foreground leading-relaxed">
                <li>Products that arrive damaged.</li>
                <li>Products that are defective.</li>
                <li>Incorrect products, where the item delivered is not the item you ordered.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-medium mb-4">How to Request a Replacement</h2>
              <ol className="list-decimal pl-5 space-y-2 text-muted-foreground leading-relaxed">
                <li>
                  Email us at{' '}
                  <a href={`mailto:${REPLACEMENT_SUPPORT_EMAIL}`} className="text-foreground underline underline-offset-4">
                    {REPLACEMENT_SUPPORT_EMAIL}
                  </a>{' '}
                  within {REPLACEMENT_WINDOW_TEXT} of delivery.
                </li>
                <li>Include your order number and a short description of the problem.</li>
                <li>
                  Include your unboxing video. It is mandatory for every damaged, defective or incorrect product
                  claim, because it is how we verify the claim and prevent fraudulent requests. Requests without an
                  unboxing video cannot be verified.
                </li>
              </ol>
              <p className="text-muted-foreground leading-relaxed mt-4">
                Our team will review your request and contact you with the next steps.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-medium mb-4">What Is Not Covered</h2>
              <p className="text-muted-foreground leading-relaxed">
                {REPLACEMENT_POLICY.notChangeOfMind} Replacement requests made more than {REPLACEMENT_WINDOW_TEXT}
                after delivery are not covered by this guarantee.
              </p>
            </section>

            {/* Category exceptions (wording: config/replacement-policy.ts;
                which products they apply to: lib/replacement-eligibility.ts). */}
            {REPLACEMENT_EXCEPTIONS.map((exception) => (
              <section key={exception.title}>
                <h2 className="text-2xl font-medium mb-4">{exception.title}</h2>
                <p className="text-muted-foreground leading-relaxed">{exception.text}</p>
              </section>
            ))}

            <section>
              <h2 className="text-2xl font-medium mb-4">Contact Us</h2>
              <p className="text-muted-foreground leading-relaxed">
                For any questions about this policy, contact us at {REPLACEMENT_SUPPORT_EMAIL}.
              </p>
            </section>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}
