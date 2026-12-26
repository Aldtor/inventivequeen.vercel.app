import { useRef, useState } from "react";

type PhotoProps = {
  src: string;
  name: string;
  onZoom: () => void;
  onStep?: ((step: number) => void) | undefined;
};

export function ProductPhoto({ src, name, onZoom, onStep }: PhotoProps) {
  const [previous, setPrevious] = useState(src);
  const start = useRef<{ x: number; y: number } | null>(null);

  function showPhoto(image: HTMLImageElement) {
    if (previous === src) return;
    if (!image.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPrevious(src);
      return;
    }
    // Keep the last decoded photo underneath until the new one has settled.
    const fade = image.animate(
      [
        { opacity: 0, scale: 1.035 },
        { opacity: 1, scale: 1 },
      ],
      { duration: 380, easing: "cubic-bezier(.22,.72,.2,1)" },
    );
    fade.onfinish = () => {
      if (image.isConnected) setPrevious(src);
    };
  }

  return (
    <button
      type="button"
      className="gallery-photo"
      aria-label={`Enlarge ${name} photo`}
      onClick={onZoom}
      onTouchStart={(event) => {
        const touch = event.touches[0];
        start.current =
          onStep && touch && event.touches.length === 1
            ? { x: touch.clientX, y: touch.clientY }
            : null;
      }}
      onTouchCancel={() => {
        start.current = null;
      }}
      onTouchEnd={(event) => {
        const point = start.current;
        start.current = null;
        const touch = event.changedTouches[0];
        if (!point || !touch || !onStep) return;
        const dx = touch.clientX - point.x;
        const dy = touch.clientY - point.y;
        if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.5) {
          event.preventDefault();
          onStep(dx < 0 ? 1 : -1);
        }
      }}
    >
      {previous !== src && <img src={previous} alt="" />}
      <img key={src} src={src} alt={name} onLoad={(e) => showPhoto(e.currentTarget)} />
    </button>
  );
}
