import { Queenie, StitchIcon } from "@/components/site/Atelier";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Check, Copy, Instagram, X } from "lucide-react";
import { useState, type ReactElement } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { SaveDesign } from "./SavedDesigns";
import { useProducts } from "@/lib/cms-products";
import { getProductPricing } from "@/lib/product-display";
import { parsePrice } from "@/lib/cart";
import type { ProductType } from "@/lib/products";
import { collections, INSTAGRAM_URL, examples, type DesignExample } from "@/lib/collections";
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
  const waiting = !products.length && loading;
  const showExamples = !products.length && !loading && Boolean(error);
  const ideas = showExamples
    ? examples.filter(
        (example) =>
          (category === "all" || category === example.type) &&
          words.every((word) =>
            [example.name, example.type, filters[example.type]]
              .join(" ")
              .toLowerCase()
              .includes(word),
          ),
      )
    : [];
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
        <StitchIcon name="search" size={19} />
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
      <div className="filter-row design-filters">
        {(Object.keys(filters) as (keyof typeof filters)[]).map((type) => (
          <button key={type} aria-pressed={category === type} onClick={() => setCategory(type)}>
            <StitchIcon name={type} size={18} />
            {filters[type]}
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between text-sm">
        {showExamples ? (
          <>
            <span role="status">
              {loading ? "Checking prices…" : "Prices unavailable"} · Design examples
            </span>
            {!loading && (
              <button className="underline" onClick={() => void refreshProducts()}>
                Try again
              </button>
            )}
          </>
        ) : (
          <>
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
          </>
        )}
      </div>
      <div className="shop-results">
        {ideas.map((idea) => (
          <QueenieGuide key={idea.name} example={idea}>
            <button className="w-full text-left">
              <img src={idea.image} width={64} height={64} loading="lazy" alt="" />
              <div className="min-w-0 flex-1">
                <strong>{idea.name}</strong>
                <p>Request a custom design</p>
              </div>
              <ArrowRight size={18} />
            </button>
          </QueenieGuide>
        ))}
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
        {!waiting && !ideas.length && !matches.length && (
          <div className="space-y-3 py-6 text-center">
            <Queenie pose="make" className="mx-auto" />
            {products.length || showExamples ? (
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

export function QueenieGuide({
  children,
  example,
}: {
  children: ReactElement;
  example?: DesignExample;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="shop-dialog guide-dialog">
        <GuideSteps example={example} close={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

export function GuideSteps({
  close,
  example,
}: {
  close: () => void;
  example: DesignExample | undefined;
}) {
  const [choice, setChoice] = useState(collections.find((c) => c.type === example?.type));
  const [details, setDetails] = useState(
    example ? "I like the “" + example.name + "” design." : "",
  );
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const intro = (
    <header className="guide-intro">
      <Queenie pose={copied ? "gift" : choice ? "make" : "wave"} />
      <div>
        <DialogTitle>
          {copied ? "Request copied!" : choice ? "Your design" : "Hi, I’m Queenie!"}
        </DialogTitle>
        <DialogDescription aria-live="polite">
          {copied
            ? "Paste it into an Instagram message to send it."
            : choice
              ? "Let’s add the details."
              : "I’ll help you start a custom order."}
        </DialogDescription>
      </div>
    </header>
  );
  if (!choice)
    return (
      <>
        {intro}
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
      setCopied(false);
      setFailed(true);
    }
  }
  return (
    <>
      {intro}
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
            setFailed(false);
          }}
        />
        <p>
          {copied
            ? "Remember to attach your reference photo."
            : failed
              ? "Select the text below and copy it into an Instagram message."
              : "Copy your request, then send it on Instagram with your reference photo."}
        </p>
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
    </>
  );
}

export function CatalogStatus({ types }: { types?: DesignExample["type"][] }) {
  const { loading, refreshProducts } = useProducts();
  return (
    <section className="mx-auto max-w-5xl px-5 py-10 text-center">
      <p role="status" className="mb-6 text-sm text-muted-foreground">
        {loading ? (
          "Checking prices…"
        ) : (
          <>
            Live prices are unavailable.{" "}
            <button className="font-semibold underline" onClick={() => void refreshProducts()}>
              Try again
            </button>
          </>
        )}
      </p>
      {types && !loading && (
        <>
          <h2 className="shop-serif text-3xl">Design ideas</h2>
          <p className="mx-auto mb-6 mt-2 text-sm">
            Choose an example to start a custom request with Queenie.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            {examples
              .filter((idea) => types.includes(idea.type))
              .map((idea) => (
                <div key={idea.name} className="design-tile w-[calc(50%-0.5rem)] max-w-72">
                  <SaveDesign design={{ name: idea.name, image: idea.image }} />
                  <QueenieGuide example={idea}>
                    <button className="group w-full text-left">
                      <div className="aspect-square overflow-hidden rounded-3xl bg-secondary">
                        <img
                          className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                          src={idea.image}
                          alt=""
                          loading="lazy"
                        />
                      </div>
                      <span className="mt-3 flex items-center justify-between gap-2 font-bold text-sm sm:text-base">
                        {idea.name}
                        <ArrowRight className="size-4 shrink-0" />
                      </span>
                    </button>
                  </QueenieGuide>
                </div>
              ))}
          </div>
        </>
      )}
      {!types && !loading && (
        <a
          className="font-semibold text-primary"
          href={INSTAGRAM_URL}
          target="_blank"
          rel="noreferrer"
        >
          Message on Instagram ↗
        </a>
      )}
    </section>
  );
}
