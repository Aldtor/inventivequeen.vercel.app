import { StitchIcon } from "@/components/site/Atelier";
import { reveal } from "@/hooks/use-shop-motion";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Star } from "lucide-react";
import { PageHeader, SiteLayout } from "@/components/site/SiteLayout";
import { useReviews } from "@/lib/cms-reviews";

export const Route = createFileRoute("/reviews")({
  component: ReviewsPage,
  head: () => ({
    meta: [
      { title: "Customer Reviews | Handmade Crochet Gifts India — Inventive Queen" },
      {
        name: "description",
        content:
          "Read customer reviews and experiences with handmade crochet dolls, plushies, flower bouquets and gifts from Inventive Queen.",
      },
    ],
  }),
});

function ReviewsPage() {
  const [filter, setFilter] = useState<string>("all");
  const { approvedReviews, loading, error, retry } = useReviews();

  const filtered =
    filter === "all" ? approvedReviews : approvedReviews.filter((t) => t.category === filter);

  return (
    <SiteLayout>
      <PageHeader
        eyebrow="From the community"
        icon={<StitchIcon name="review" size={24} />}
        title="Customer stories"
        description="What customers say about their handmade dolls, flowers and gifts."
      />

      <div className="mx-auto max-w-6xl px-4 py-16">
        {error && (
          <div role="alert" className="mb-6 text-center">
            <p>{error}</p>
            <button type="button" onClick={retry} className="pill frost mt-3">
              Try again
            </button>
          </div>
        )}
        {loading && (
          <p role="status" className="text-center">
            Loading reviews…
          </p>
        )}
        {approvedReviews.length > 0 ? (
          <>
            <div className="mb-8 text-center font-semibold">
              <Star className="size-5 mb-1 inline fill-amber-400 text-amber-400" />{" "}
              {(
                approvedReviews.reduce((total, r) => total + r.rating, 0) / approvedReviews.length
              ).toFixed(2)}{" "}
              out of 5 · {approvedReviews.length}{" "}
              {approvedReviews.length === 1 ? "review" : "reviews"}
            </div>
            {/* Filter Pills */}
            <div className="flex flex-wrap items-center justify-center gap-2 mb-10">
              {[
                { id: "all", label: "All Stories" },
                { id: "doll", label: "Dolls" },
                { id: "bouquet", label: "Bouquets" },
                { id: "plushie", label: "Plushies" },
                { id: "keychain", label: "Keychains" },
              ].map((cat) => (
                <button
                  key={cat.id}
                  aria-pressed={cat.id === filter}
                  onClick={() => setFilter(cat.id)}
                  className={`min-h-11 rounded-full px-5 py-2 text-sm font-bold transition-all ${
                    filter === cat.id
                      ? "clay-primary liquid-btn text-white shadow-md"
                      : "clay text-muted-foreground hover:text-lilac-deep hover:bg-white/60"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Testimonials Grid */}
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filtered.map((t) => (
                <div
                  key={t.id}
                  ref={reveal}
                  className="liquid-glass rounded-3xl p-6 border border-white/60 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow"
                >
                  <div className="space-y-3">
                    {/* Rating stars */}
                    <div className="flex items-center gap-1 text-amber-400">
                      {Array.from({ length: t.rating }).map((_, i) => (
                        <Star key={i} className="size-4 fill-amber-400 text-amber-400" />
                      ))}
                    </div>

                    <p className="text-sm text-foreground leading-relaxed italic">"{t.text}"</p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-white/50 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-bold text-lilac-deep">{t.handle}</span>
                      <p className="text-[11px] text-muted-foreground">
                        {t.location} · {t.item}
                      </p>
                    </div>
                    <span className="text-[10px] text-muted-foreground">{t.date}</span>
                  </div>
                </div>
              ))}
            </div>

            {filtered.length === 0 && (
              <p className="text-center">No reviews yet for this collection.</p>
            )}
          </>
        ) : (
          !loading && !error && <p className="text-center">No published reviews yet.</p>
        )}
        <section className="basket-help frost mx-auto mt-8 max-w-xl text-center">
          <h2 className="shop-serif">Have a story to share?</h2>
          <p>
            Sign in and open the design you ordered to leave a review, or send me a photo of your
            finished piece.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link className="pill violet" to="/orders">
              My orders
            </Link>
            <Link className="pill frost" to="/contact">
              Contact me
            </Link>
          </div>
        </section>
      </div>
    </SiteLayout>
  );
}
