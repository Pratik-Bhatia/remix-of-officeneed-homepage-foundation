import { useEffect } from "react";

/** Same corner size the product page uses for the launcher (products.$slug.tsx). */
const WIDGET_CORNER_PX = 110;

/**
 * Hides the floating Needle launcher (ChatWidget, fixed bottom-right) while
 * any control marked `data-avoid-launcher` sits in its corner -- e.g. the
 * homepage product rows' "Next" arrows as the page scrolls past them.
 * Reuses ChatWidget's existing `officeneed:cta-widget-overlap-toggle` event
 * (the product page's source for the same purpose; the two never mount
 * together), so the launcher and its behaviour are otherwise untouched.
 */
export function useLauncherCornerAvoidance() {
  useEffect(() => {
    let frame = 0;
    let last: boolean | null = null;
    const check = () => {
      frame = 0;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const overlaps = [...document.querySelectorAll<HTMLElement>("[data-avoid-launcher]")].some((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.right > vw - WIDGET_CORNER_PX && r.bottom > vh - WIDGET_CORNER_PX && r.top < vh && r.left < vw;
      });
      if (overlaps !== last) {
        last = overlaps;
        window.dispatchEvent(new CustomEvent("officeneed:cta-widget-overlap-toggle", { detail: { open: overlaps } }));
      }
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(check);
    };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    schedule();
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame) window.cancelAnimationFrame(frame);
      // Leaving the page must never leave the launcher hidden.
      window.dispatchEvent(new CustomEvent("officeneed:cta-widget-overlap-toggle", { detail: { open: false } }));
    };
  }, []);
}
