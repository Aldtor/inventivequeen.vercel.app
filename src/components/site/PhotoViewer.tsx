import { useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ProductPhoto } from "./ProductPhoto";

export function PhotoControls({
  index,
  count,
  step,
}: {
  index: number;
  count: number;
  step: (direction: number) => void;
}) {
  if (count < 2) return null;
  return (
    <div className="studio-controls frost">
      <button type="button" aria-label="Previous photo" onClick={() => step(-1)}>
        <ChevronLeft size={20} />
      </button>
      <span aria-live="polite">
        {index + 1} / {count}
      </span>
      <button type="button" aria-label="Next photo" onClick={() => step(1)}>
        <ChevronRight size={20} />
      </button>
    </div>
  );
}

export function PhotoViewer({
  images,
  index,
  name,
  step,
  open,
  onOpenChange,
}: {
  images: string[];
  index: number;
  name: string;
  step: (direction: number) => void;
  open: boolean;
  onOpenChange: (value: boolean) => void;
}) {
  const [zoom, setZoom] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  function changePhoto(n: number) {
    setZoom(false);
    step(n);
  }
  function toggleZoom() {
    setZoom((z) => !z);
  }
  // Centre the enlarged image as soon as React has committed the new size.
  useLayoutEffect(() => {
    const el = frame.current;
    if (!el || !zoom) return;
    el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
    el.scrollTop = (el.scrollHeight - el.clientHeight) / 2;
  }, [zoom]);
  const src = images[index] ?? images[0];
  if (!src) return null;
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setZoom(false);
        onOpenChange(value);
      }}
    >
      <DialogContent
        className="photo-dialog studio-viewer"
        onKeyDown={(e) => {
          if (zoom || images.length < 2 || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
          e.preventDefault();
          changePhoto(e.key === "ArrowRight" ? 1 : -1);
        }}
      >
        <DialogTitle className="sr-only">{name}</DialogTitle>
        <DialogDescription className="sr-only">
          Swipe or use the arrow keys to change photos. Zoom in to explore the stitching.
        </DialogDescription>
        <div
          className="viewer-frame"
          ref={frame}
          data-zoom={zoom}
          tabIndex={zoom ? 0 : -1}
          onPointerDown={(e) => {
            if (!zoom || e.pointerType !== "mouse" || e.button !== 0) return;
            const el = e.currentTarget;
            drag.current = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop };
            el.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d || !zoom) return;
            e.currentTarget.scrollLeft = d.left + d.x - e.clientX;
            e.currentTarget.scrollTop = d.top + d.y - e.clientY;
          }}
          onLostPointerCapture={() => {
            drag.current = null;
          }}
        >
          {zoom ? (
            <img className="viewer-detail" src={src} draggable={false} alt={name + " detail"} />
          ) : (
            <ProductPhoto
              src={src}
              name={name}
              onZoom={toggleZoom}
              onStep={images.length > 1 ? changePhoto : undefined}
            />
          )}
        </div>
        <div className="viewer-bar">
          <PhotoControls index={index} count={images.length} step={changePhoto} />
          <button className="frost" type="button" onClick={toggleZoom}>
            {zoom ? (
              <>
                <ZoomOut size={18} />
                Fit photo
              </>
            ) : (
              <>
                <ZoomIn size={18} />
                Zoom in
              </>
            )}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
