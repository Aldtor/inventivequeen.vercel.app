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
    const flourish = shop.querySelector<SVGElement>(".collection-thread");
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
      const draw = flourish
        ? Math.max(
            0,
            Math.min(
              1,
              (window.innerHeight - flourish.getBoundingClientRect().top) /
                (window.innerHeight * 0.34),
            ),
          )
        : 0;

      if (flourish) flourish.style.strokeDashoffset = String(1 - draw);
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
    let surface: HTMLElement | null = null;
    function release() {
      surface?.style.removeProperty("--lean-x");
      surface?.style.removeProperty("--lean-y");
      surface = null;
    }
    function follow(e: PointerEvent) {
      if (!media.matches || e.pointerType !== "mouse" || !(e.target instanceof Element)) return;
      const next = e.target.closest<HTMLElement>(".collection-tile,.shop-hero,.featured-link");
      if (next !== surface) release();
      if (!next) return;
      surface = next;
      const box = next.getBoundingClientRect();
      next.style.setProperty("--lean-x", String((e.clientX - box.left) / box.width - 0.5));
      next.style.setProperty("--lean-y", String((e.clientY - box.top) / box.height - 0.5));
    }
    shop.addEventListener("pointermove", follow, { passive: true });
    shop.addEventListener("pointerleave", release);
    const resize = typeof ResizeObserver !== "undefined" ? new ResizeObserver(schedule) : null;
    resize?.observe(shop);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    media.addEventListener?.("change", schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      shop.removeEventListener("pointermove", follow);
      shop.removeEventListener("pointerleave", release);
      resize?.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      media.removeEventListener?.("change", schedule);
    };
  }, []);
  return root;
}
