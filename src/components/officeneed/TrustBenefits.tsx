import { useEffect, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { Globe, PackageCheck, RefreshCcw, ShieldCheck, type LucideIcon } from "lucide-react";
import { REPLACEMENT_WINDOW_HOURS } from "@/config/replacement-policy";
import { PREPAID_CHECKOUT, PRIORITY_DISPATCH, SHOW_PRIORITY_DISPATCH } from "@/config/prepaid-checkout";
import { cn } from "@/lib/utils";

type Benefit = { icon: LucideIcon; title: string; description: string };

const benefits: Benefit[] = [
  { icon: Globe, title: "All Over India Shipping", description: "We currently ship across India." },
  SHOW_PRIORITY_DISPATCH
    ? { icon: PackageCheck, title: PRIORITY_DISPATCH.title, description: PRIORITY_DISPATCH.description }
    : { icon: PackageCheck, title: "Next Day Dispatch", description: "Orders are dispatched within 24 hours of placing your order." },
  {
    icon: RefreshCcw,
    title: "Quality Assured",
    description: `Every item undergoes quality checks before dispatch. Damaged, defective or incorrect items can be replaced within ${REPLACEMENT_WINDOW_HOURS} hours of delivery, on eligible products.`,
  },
  { icon: ShieldCheck, title: PREPAID_CHECKOUT.title, description: PREPAID_CHECKOUT.paymentMethods },
];

/** Time each slide stays before the carousel advances. */
const AUTOPLAY_MS = 3000;

/** Icon / heading / description -- the one markup both layouts render. */
function BenefitContent({ benefit, className }: { benefit: Benefit; className?: string }) {
  const Icon = benefit.icon;
  return (
    <>
      <Icon className={cn("mb-2.5 size-7 shrink-0 self-start justify-self-center text-foreground", className)} strokeWidth={1.4} aria-hidden="true" />
      <p className="mb-1 font-heading text-base font-semibold tracking-tight text-foreground">{benefit.title}</p>
      {/* text-balance: every line of a description gets a similar length (checked in the
          rendered layout at 1280-1920px), so none ends on a short stub like "of delivery.". */}
      <p className="text-balance text-sm leading-[1.6] text-muted-foreground">{benefit.description}</p>
    </>
  );
}

/**
 * Tablet (2 columns) and desktop (4 columns). Each item is a 3-row subgrid
 * of the list, so icons, headings and descriptions sit on shared rows: a
 * heading that wraps to two lines pushes every description in that row down
 * together instead of leaving the columns misaligned.
 */
function BenefitsGrid() {
  return (
    <ul className="hidden md:grid md:grid-cols-2 lg:grid-cols-4" data-benefits-grid>
      {benefits.map((benefit, i) => (
        <li
          key={benefit.title}
          className={cn(
            "row-span-3 grid grid-rows-subgrid px-5 text-center lg:px-4 xl:px-5",
            i >= 2 && "md:pt-6 lg:pt-0",
            i % 2 === 1 && "md:border-l md:border-border/70",
            i === 2 && "lg:border-l lg:border-border/70",
          )}
        >
          <BenefitContent benefit={benefit} />
        </li>
      ))}
    </ul>
  );
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return reduced;
}

function usePageVisible() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const update = () => setVisible(document.visibilityState === "visible");
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  return visible;
}

/**
 * Mobile: one benefit at a time, swipeable (Embla, already a dependency),
 * looping, advancing every AUTOPLAY_MS. Autoplay pauses while the shopper is
 * dragging, hovering or has keyboard focus inside, while the tab is hidden,
 * and entirely under prefers-reduced-motion. Every slide change -- automatic,
 * swipe or dot -- restarts the clock, so a manual move always gets a full
 * AUTOPLAY_MS before the next automatic one. Slides stretch to the tallest
 * one, so the section height never changes between slides.
 */
function BenefitsCarousel() {
  const reducedMotion = usePrefersReducedMotion();
  const pageVisible = usePageVisible();
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true, align: "start" });
  const [selected, setSelected] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => setSelected(emblaApi.selectedScrollSnap());
    const onPointerDown = () => setDragging(true);
    const onPointerUp = () => setDragging(false);
    onSelect();
    emblaApi.on("select", onSelect).on("reInit", onSelect).on("pointerDown", onPointerDown).on("pointerUp", onPointerUp);
    return () => {
      emblaApi.off("select", onSelect).off("reInit", onSelect).off("pointerDown", onPointerDown).off("pointerUp", onPointerUp);
    };
  }, [emblaApi]);

  const paused = dragging || hovered || focused || reducedMotion || !pageVisible;
  useEffect(() => {
    if (!emblaApi || paused) return;
    const id = window.setTimeout(() => emblaApi.scrollNext(), AUTOPLAY_MS);
    return () => window.clearTimeout(id);
  }, [emblaApi, paused, selected]);

  return (
    <div
      className="md:hidden"
      data-benefits-carousel
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
      }}
    >
      <div className="overflow-hidden" ref={emblaRef} role="region" aria-roledescription="carousel" aria-label="Service benefits">
        <div className="flex touch-pan-y">
          {benefits.map((benefit, i) => (
            <div
              key={benefit.title}
              className="grid min-w-0 shrink-0 grow-0 basis-full content-start px-4 text-center"
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${benefits.length}`}
              aria-hidden={i !== selected}
            >
              <BenefitContent benefit={benefit} />
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3 flex justify-center" aria-label="Choose a benefit">
        {benefits.map((benefit, i) => (
          <button
            key={benefit.title}
            type="button"
            aria-label={`Show ${benefit.title}`}
            aria-current={i === selected ? "true" : undefined}
            onClick={() => emblaApi?.scrollTo(i, reducedMotion)}
            className="flex items-center justify-center p-1.5"
          >
            {/* Colour-only transition: animating the active dot's width ran on
                the main thread (non-composited) every slide change. */}
            <span
              className={cn(
                "block h-2 rounded-full transition-colors duration-300",
                i === selected ? "w-5 bg-foreground" : "w-2 bg-foreground/25",
              )}
            />
          </button>
        ))}
      </div>
    </div>
  );
}

export function TrustBenefits() {
  return (
    <section className="border-t border-border bg-section-white" aria-label="Why shop with Officeneed">
      <div className="mx-auto max-w-[1600px] px-5 py-6 sm:px-8 md:py-7 lg:py-8">
        <BenefitsGrid />
        <BenefitsCarousel />
      </div>
    </section>
  );
}
