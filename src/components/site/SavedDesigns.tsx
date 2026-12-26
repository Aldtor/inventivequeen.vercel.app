import { Queenie, StitchIcon } from "@/components/site/Atelier";
import { Link } from "@tanstack/react-router";
import { useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useProducts } from "@/lib/cms-products";
import { examples } from "@/lib/collections";
import { RequestMessage } from "./RequestMessage";
import logo from "@/assets/logo.png";

const KEY = "iq_saved_designs";
type Design = { id?: string; name: string; image: string };
function token(d: Design) {
  return d.id ? "product:" + d.id : "idea:" + d.name;
}
function snapshot() {
  try {
    return localStorage.getItem(KEY) || "[]";
  } catch {
    return "[]";
  }
}
function read(raw: string): Design[] {
  try {
    const data = JSON.parse(raw);
    return Array.isArray(data)
      ? data.filter(
          (v) =>
            typeof v?.name === "string" &&
            typeof v.image === "string" &&
            (!v.id || typeof v.id === "string"),
        )
      : [];
  } catch {
    return [];
  }
}
function subscribe(notify: () => void) {
  window.addEventListener(KEY, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(KEY, notify);
    window.removeEventListener("storage", notify);
  };
}
function useSaved() {
  return read(useSyncExternalStore(subscribe, snapshot, () => "[]"));
}
export function SaveDesign({ design }: { design: Design }) {
  const saved = useSaved();
  const active = saved.some((d) => token(d) === token(design));
  function toggle() {
    const updated = active ? saved.filter((d) => token(d) !== token(design)) : [design, ...saved];
    try {
      localStorage.setItem(KEY, JSON.stringify(updated));
      window.dispatchEvent(new Event(KEY));
      if (!active) toast.success("Saved to your favourites", { duration: 1600 });
    } catch {
      toast.error("This browser couldn’t save your favourites.");
    }
  }
  return (
    <button
      type="button"
      aria-label={(active ? "Unsave " : "Save ") + design.name}
      aria-pressed={active}
      className="save-design frost"
      onClick={toggle}
    >
      <StitchIcon name="heart" size={20} filled={active} />
    </button>
  );
}

export function SavedDesigns() {
  const saved = useSaved();
  const { products } = useProducts();
  const [open, setOpen] = useState(false);
  if (!saved.length && !open) return null;
  const designs = saved.map((d) => {
    const p = products.find((p) => p.id === d.id);
    const example = !d.id ? examples.find((e) => e.name === d.name) : undefined;
    return {
      design: { ...d, name: p?.name || d.name, image: p?.images[0] || example?.image || d.image },
      product: p,
    };
  });
  const request = [
    "Hi Inventive Queen! Could you tell me about pricing and timing for these designs?",
    ...designs.map(({ design }) => "• " + design.name),
  ].join("\n");
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button aria-label="Saved designs">
          <StitchIcon name="heart" filled />
          <span key={saved.length}>{saved.length}</span>
        </button>
      </DialogTrigger>
      <DialogContent className="shop-dialog saved-dialog">
        <DialogTitle className="queenie-title">
          <Queenie pose="love" /> Saved designs
        </DialogTitle>
        <DialogDescription>
          {saved.length
            ? "Your favourites on this device. Tap a heart to remove a design."
            : "Tap a heart as you browse to save a favourite here."}
        </DialogDescription>
        {!!saved.length && (
          <>
            <div className="shop-results saved-list">
              {designs.map(({ design, product }) => (
                <div key={token(design)} className="saved-row">
                  <img
                    src={design.image || logo}
                    onError={(e) => {
                      e.currentTarget.src = logo;
                    }}
                    alt=""
                  />
                  {product ? (
                    <Link
                      to="/product/$productId"
                      params={{ productId: product.id }}
                      onClick={() => setOpen(false)}
                    >
                      <strong>{product.name}</strong>
                      <p>{product.price} · View details</p>
                    </Link>
                  ) : (
                    <div>
                      <strong>{design.name}</strong>
                      <p>Request a quote</p>
                    </div>
                  )}
                  <SaveDesign design={design} />
                </div>
              ))}
            </div>
            <RequestMessage message={request} />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
