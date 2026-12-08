import { useEffect, useRef, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { NAMED_CLIENT_LOGOS, logoBox, type ClientLogo } from "@/lib/client-logos";

/** Grayscale at 72% by default; the logo's own colours on hover (pointer devices
 *  only -- Tailwind's hover variant doesn't apply on touch screens) or while the
 *  strip has keyboard focus. Colour and opacity only: no scaling or movement. */
const TONE =
  "opacity-[0.72] grayscale transition-[filter,opacity] duration-[250ms] ease-[ease] group-hover/logo:opacity-100 group-hover/logo:grayscale-0 group-focus-visible/strip:opacity-100 group-focus-visible/strip:grayscale-0";

function LogoMark({ logo, hidden }: { logo: ClientLogo; hidden: boolean }) {
  const alt = hidden ? "" : `${logo.name} logo`;
  if (!logo.art) {
    // Unmeasured file: plain proportional fit, never stretched.
    return (
      <img
        src={logo.src}
        alt={alt}
        loading="lazy"
        decoding="async"
        draggable={false}
        className={`block h-auto max-h-7 w-auto max-w-[104px] object-contain sm:max-h-9 sm:max-w-[130px] ${TONE}`}
      />
    );
  }
  // A window onto just the visible mark: the box has the mark's exact ratio
  // and the full image is offset/scaled inside it, so the file's built-in
  // padding is cropped away without editing the asset or distorting it.
  const { width, height } = logoBox(logo.art);
  const [t, r, b, l] = logo.art.crop;
  const keepW = 1 - l - r;
  const keepH = 1 - t - b;
  return (
    <span
      className={`relative block overflow-hidden ${TONE}`}
      // logoBox gives desktop-scale px; --logo-scale shows them at 80% on phones.
      style={{ width: `calc(${width}px * var(--logo-scale))`, height: `calc(${height}px * var(--logo-scale))` } as CSSProperties}
    >
      <img
        src={logo.src}
        alt={alt}
        loading="lazy"
        decoding="async"
        draggable={false}
        width={logo.art.size[0]}
        height={logo.art.size[1]}
        className="absolute max-w-none select-none"
        style={{
          width: `${100 / keepW}%`,
          height: `${100 / keepH}%`,
          left: `${(-l / keepW) * 100}%`,
          top: `${(-t / keepH) * 100}%`,
        }}
      />
    </span>
  );
}

function LogoRow({ logos, hidden = false }: { logos: ClientLogo[]; hidden?: boolean }) {
  return (
    // gap + trailing padding are equal so the duplicated row loops seamlessly:
    // 32px on phones, 48px from sm up.
    <ul className="flex shrink-0 items-center gap-8 pr-8 sm:gap-12 sm:pr-12" aria-hidden={hidden || undefined}>
      {logos.map((logo) => (
        <li key={logo.src} className="group/logo flex h-11 shrink-0 items-center justify-center">
          <LogoMark logo={logo} hidden={hidden} />
        </li>
      ))}
    </ul>
  );
}

const EASE_MS = 450;

/**
 * Eases the marquee's speed down to a stop (and back up) instead of freezing
 * it mid-motion. Uses the running CSS animation's playbackRate, which keeps
 * its current position -- no reset, no jump. Nothing to do with reduced
 * motion, where the animation doesn't exist.
 */
function useEasedPause(trackRef: React.RefObject<HTMLElement | null>) {
  const frame = useRef(0);
  const rate = useRef(1);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  return (target: 0 | 1) => {
    const anim = trackRef.current?.getAnimations()[0];
    if (!anim) return;
    cancelAnimationFrame(frame.current);
    const from = rate.current;
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / EASE_MS);
      const eased = 1 - (1 - p) ** 3; // ease-out
      rate.current = from + (target - from) * eased;
      anim.playbackRate = rate.current;
      if (p < 1) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  };
}

/**
 * "Trusted by Companies Across India" -- the real client logos already shown
 * on /clients (confirmed, named clients only; see lib/client-logos.ts).
 * One slow, continuous horizontal row on every screen size: the list is
 * rendered twice and scrolled by exactly one copy's width for a seamless
 * loop (the duplicate is hidden from assistive tech). It eases to a stop on
 * hover or keyboard focus; with reduced motion it doesn't animate and the row
 * can be scrolled by hand (or with the arrow keys once focused) instead.
 */
export function ClientLogoStrip() {
  const trackRef = useRef<HTMLDivElement>(null);
  const setMotion = useEasedPause(trackRef);
  if (NAMED_CLIENT_LOGOS.length === 0) return null;
  return (
    <section aria-labelledby="clients-strip-heading" className="w-full bg-section-white py-12 sm:py-14 lg:py-16">
      <div className="mx-auto w-full max-w-[1600px] px-5 sm:px-8 lg:px-12">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <h2 id="clients-strip-heading" className="font-display text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Trusted by Companies Across India
          </h2>
          <Link
            to="/clients"
            // Right-aligned like Needle's launcher: lets the homepage briefly
            // move the launcher aside if this link scrolls into its corner.
            data-avoid-launcher
            className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            View our clients
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <div
        // Focusable so keyboard users get the same pause + colour reveal as a
        // hover (the logos themselves aren't links, so they aren't tab stops).
        // The site shows no focus rings (styles.css), so the colour reveal is
        // the visible focus state.
        tabIndex={0}
        role="region"
        aria-label="Client logos"
        className="group/strip relative mt-6 overflow-hidden [--logo-scale:0.8] motion-reduce:overflow-x-auto sm:mt-8 sm:[--logo-scale:1] logo-strip-mask"
        data-client-logos
        onPointerEnter={(e) => e.pointerType !== "touch" && setMotion(0)}
        onPointerLeave={(e) => e.pointerType !== "touch" && setMotion(1)}
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && setMotion(0)}
        onBlur={() => setMotion(1)}
      >
        <div
          ref={trackRef}
          // Durations keep the previous scroll speed (~61px/s desktop, ~48px/s
          // phones) now that the rows are shorter.
          className="flex w-max animate-logo-marquee [animation-duration:50s]! motion-reduce:animate-none sm:[animation-duration:53s]!"
        >
          <LogoRow logos={NAMED_CLIENT_LOGOS} />
          <LogoRow logos={NAMED_CLIENT_LOGOS} hidden />
        </div>
      </div>
    </section>
  );
}
