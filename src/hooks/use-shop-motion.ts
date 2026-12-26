import { useEffect, useRef } from "react";

const motionQuery = "(prefers-reduced-motion: no-preference)";
const offscreen = new WeakSet<Element>();
let entrances: IntersectionObserver | undefined;

// A stable React ref also covers tiles that arrive after the initial catalogue.
export function reveal(node: HTMLElement | null) {
  if (!node || !("IntersectionObserver" in window) || !window.matchMedia(motionQuery).matches)
    return;

  entrances ??= new IntersectionObserver(
    (entries, observer) => {
      const counts = new Map<Element, number>();
      for (const entry of entries) {
        const el = entry.target as HTMLElement;
        if (!entry.isIntersecting) {
          offscreen.add(el);
          continue;
        }
        observer.unobserve(el);
        // Don't replay the first screen after hydration or scroll restoration.
        if (!offscreen.delete(el) || !el.parentElement || el.matches(":focus-within")) continue;
        const index = counts.get(el.parentElement) ?? 0;
        counts.set(el.parentElement, index + 1);
        el.style.setProperty("--arrival-delay", Math.min(index, 3) * 65 + "ms");
        el.dataset["arrive"] = "true";
      }
    },
    { rootMargin: "0px 0px -12px" },
  );
  entrances.observe(node);
  return () => entrances?.unobserve(node);
}

export function useShopMotion() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const shop = root.current;
    const thread = shop?.querySelector<HTMLElement>(".scroll-thread");
    if (!shop || !thread) return;
    const hero = shop.querySelector<HTMLElement>(".shop-hero");
    const media = window.matchMedia(motionQuery);
    let frame = 0;
    let lastDepth = -1;

    // Coalesce scroll and size changes. Only the decorative layers move.
    function paint() {
      frame = 0;
      if (!thread || !media.matches) return;
      const extent = document.documentElement.scrollHeight - window.innerHeight;
      const y = Math.max(0, window.scrollY);
      const fraction = extent > 0 ? Math.min(1, y / extent) : 0;
      const depth = hero ? Math.min(1, y / Math.max(1, hero.offsetHeight)) : 0;

      thread.style.opacity = String(Math.min(1, y / 96));
      thread.style.setProperty("--unwind", (fraction - 1) * 100 + "%");
      thread.style.setProperty("--turn", fraction * 3 + "turn");
      if (hero && depth !== lastDepth) {
        lastDepth = depth;
        hero.style.setProperty("--depth", String(depth));
      }
    }
    function schedule() {
      if (media.matches && !frame) frame = requestAnimationFrame(paint);
    }
    const resize = typeof ResizeObserver !== "undefined" ? new ResizeObserver(schedule) : null;
    resize?.observe(shop);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    media.addEventListener?.("change", schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      resize?.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      media.removeEventListener?.("change", schedule);
    };
  }, []);
  return root;
}
