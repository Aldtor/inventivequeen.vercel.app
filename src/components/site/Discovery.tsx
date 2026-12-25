import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Check, Copy, Instagram, Search, X } from "lucide-react";
import { useState, type ReactElement } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useProducts } from "@/lib/cms-products";
import { getProductPricing } from "@/lib/product-display";
import { parsePrice } from "@/lib/cart";
import type { ProductType } from "@/lib/products";
import { collections, INSTAGRAM_URL } from "@/lib/collections";
import queenie from "@/assets/queenie.webp";
import logo from "@/assets/logo.png";

const filters: Record<ProductType | "all", string> = {
  all: "All",
  doll: "Dolls",
  plushie: "Plushies",
  bouquet: "Flowers",
  keychain: "Keychains",
  misc: "Other",
};

export function ShopSearch({ children }: { children: ReactElement }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="shop-dialog">
        <DialogTitle>Find a keepsake</DialogTitle>
        <DialogDescription className="sr-only">
          Search and filter the current crochet collection.
        </DialogDescription>
        <Results close={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function Results({ close }: { close: () => void }) {
  const { products, loading, error, refreshProducts } = useProducts();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<keyof typeof filters>("all");
  const [sort, setSort] = useState("featured");
  const words = query.trim().toLowerCase().split(/\s+/);
  const matches = products.filter((p) => {
    if (category !== "all" && p.type !== category) return false;
    const text = [p.name, p.tagline, p.description, p.size, p.type, filters[p.type]]
      .join(" ")
      .toLowerCase();
    return words.every((word) => text.includes(word));
  });
  if (sort !== "featured")
    matches.sort((a, b) => (sort === "low" ? 1 : -1) * (parsePrice(a.price) - parsePrice(b.price)));
  return (
    <>
      <div className="search-input">
        <Search size={19} />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Try “bunny” or “pink roses”"
          aria-label="Search products"
        />
        {query && (
          <button aria-label="Clear search" onClick={() => setQuery("")}>
            <X size={18} />
          </button>
        )}
      </div>
      <div className="filter-row">
        {(Object.keys(filters) as (keyof typeof filters)[]).map((type) => (
          <button key={type} aria-pressed={category === type} onClick={() => setCategory(type)}>
            {filters[type]}
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between text-sm">
        <span role="status">
          {loading
            ? "Loading collection…"
            : matches.length + " " + (matches.length === 1 ? "design" : "designs")}
        </span>
        <select
          aria-label="Sort products"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="py-2 font-semibold"
        >
          <option value="featured">Featured</option>
          <option value="low">Price, low to high</option>
          <option value="high">Price, high to low</option>
        </select>
      </div>
      <div className="shop-results">
        {matches.map((p) => (
          <Link key={p.id} to="/product/$productId" params={{ productId: p.id }} onClick={close}>
            <img width="64" height="64" src={p.images[0] || logo} alt="" loading="lazy" />
            <div className="min-w-0 flex-1">
              <strong>{p.name}</strong>
              <p>{filters[p.type]}</p>
            </div>
            <span>{getProductPricing(p).sellingPrice}</span>
          </Link>
        ))}
        {!loading && !matches.length && (
          <div className="space-y-3 py-6 text-center">
            {error ? (
              <>
                <p>We couldn’t load the collection.</p>
                <button className="underline" onClick={() => void refreshProducts()}>
                  Try again
                </button>
              </>
            ) : products.length ? (
              <>
                <p>No matching designs yet.</p>
                <button
                  className="underline"
                  onClick={() => {
                    setQuery("");
                    setCategory("all");
                  }}
                >
                  Clear filters
                </button>
              </>
            ) : (
              <p>There are no listed designs right now.</p>
            )}
            <Link className="block font-bold" to="/contact" onClick={close}>
              Ask about a custom design →
            </Link>
          </div>
        )}
      </div>
    </>
  );
}

export function QueenieGuide({ children }: { children: ReactElement }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="shop-dialog guide-dialog">
        <img className="guide-portrait" src={queenie} alt="Queenie the crochet bunny" />
        <DialogTitle>Hi, I’m Queenie!</DialogTitle>
        <DialogDescription>I’ll help you start a custom order.</DialogDescription>
        <GuideSteps close={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function GuideSteps({ close }: { close: () => void }) {
  const [choice, setChoice] = useState<(typeof collections)[number]>();
  const [details, setDetails] = useState("");
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!choice)
    return (
      <>
        <p className="font-semibold">What would you like made?</p>
        <div className="guide-grid">
          {collections.map((c) => (
            <button key={c.type} onClick={() => setChoice(c)}>
              <img src={c.image} alt="" />
              {c.title}
            </button>
          ))}
        </div>
        <Link to="/how-to-order" onClick={close} className="text-sm underline">
          How online ordering works
        </Link>
      </>
    );
  const message =
    "Hi Inventive Queen! I’d like to order " +
    choice.prompt +
    ". " +
    details.trim() +
    " Could you let me know the price and timing?";
  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }
  return (
    <div className="guide-details space-y-3 text-left">
      <button
        className="inline-flex items-center gap-2 font-bold"
        onClick={() => {
          setChoice(undefined);
          setDetails("");
          setFailed(false);
          setCopied(false);
        }}
      >
        <ArrowLeft size={16} /> {choice.title}
      </button>
      <p>{choice.tip}</p>
      <textarea
        aria-label="Custom design details"
        placeholder="Describe your idea…"
        maxLength={700}
        rows={3}
        value={details}
        onChange={(e) => {
          setDetails(e.target.value);
          setCopied(false);
        }}
      />
      <p>Copy your request, then paste it into an Instagram message with your reference photo.</p>
      {failed && (
        <textarea
          readOnly
          aria-label="Select and copy this request"
          onFocus={(e) => e.target.select()}
          value={message}
        />
      )}
      <div className="flex flex-wrap gap-2">
        <button className="pill frost" onClick={copy}>
          {copied ? <Check /> : <Copy />}
          {copied ? "Copied" : "Copy request"}
        </button>
        <a className="pill violet" href={INSTAGRAM_URL} target="_blank" rel="noreferrer">
          <Instagram /> Instagram
        </a>
      </div>
      <Link
        to={choice.to}
        search={choice.to === "/characters" ? { type: choice.type } : {}}
        onClick={close}
        className="inline-flex items-center gap-2 font-semibold"
      >
        Browse {choice.title.toLowerCase()} <ArrowRight size={16} />
      </Link>
    </div>
  );
}

export function CatalogStatus() {
  const { loading, refreshProducts } = useProducts();
  return loading ? (
    <p role="status" className="py-16 text-center">
      Loading designs…
    </p>
  ) : (
    <div role="alert" className="mx-auto max-w-lg px-4 py-12 text-center">
      <p className="mb-3">We couldn’t load these designs. You can still request a custom piece.</p>
      <button className="underline" onClick={() => void refreshProducts()}>
        Try again
      </button>
      <a
        className="ml-5 font-semibold text-primary"
        href={INSTAGRAM_URL}
        target="_blank"
        rel="noreferrer"
      >
        Message on Instagram ↗
      </a>
    </div>
  );
}
