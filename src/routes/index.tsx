import { Charm, StitchIcon } from "@/components/site/Atelier";
import { Link, createFileRoute, useHydrated } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, Star, Instagram } from "lucide-react";
import { SiteLayout, OrderCta } from "@/components/site/SiteLayout";
import { SaveDesign } from "@/components/site/SavedDesigns";
import teddyPoster from "@/assets/videos/teddy-1.webp";
import bookmarkPoster from "@/assets/videos/bookmark.webp";
import { examples, collections, INSTAGRAM_URL } from "@/lib/collections";
import { ShopSearch, QueenieGuide } from "@/components/site/Discovery";
import { AskQueenie } from "@/components/site/QueenieChat";
import { useProducts } from "@/lib/cms-products";
import { reveal } from "@/hooks/use-shop-motion";
import { useReviews } from "@/lib/cms-reviews";
import { getProductPricing } from "@/lib/product-display";
import queenie from "@/assets/queenie.webp";
import logo from "@/assets/logo.png";
import videoBookmark from "@/assets/videos/video-bookmark.mp4";
import videoTeddy from "@/assets/videos/video-teddy-1.mp4";

export const Route = createFileRoute("/")({
  component: Home,
  head: () => ({
    meta: [
      { title: "Inventive Queen — Custom Crochet Dolls, Plushies & Flowers" },
      {
        name: "description",
        content:
          "Inventive Queen makes handmade crochet dolls, amigurumi plushies and flowers that never wilt. Fully customizable from your reference photo.",
      },
      { property: "og:title", content: "Inventive Queen — Handmade Crochet Dolls & Flowers" },
      {
        property: "og:description",
        content:
          "Custom amigurumi dolls, plushies and everlasting crochet bouquets, made to order.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "/" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "/" }],
  }),
});

function Hero() {
  return (
    <section className="shop-hero" aria-labelledby="hero-title">
      <div className="hero-picture">
        <img
          width={1983}
          height={793}
          fetchPriority="high"
          src={queenie}
          alt="Queenie, a cream crochet bunny in a lilac dress with a tiny gold crown and a daisy"
        />
        <div className="crown-glints" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <AskQueenie className="meet" aria-label="Meet Queenie, your shop assistant">
          <span>Meet Queenie!</span>
          <svg
            viewBox="0 0 90 52"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path pathLength="1" d="M80 4Q76 32 53 23C29 12 57 -2 57 16Q58 43 6 39" />
            <path pathLength="1" d="M17 29 5 39l12 10" />
          </svg>
        </AskQueenie>
      </div>
      <div className="hero-copy">
        <p className="kicker">
          <StitchIcon name="daisy" size={27} /> Handmade in India
        </p>
        <h1 id="hero-title">
          Little stitches,
          <br />
          <em>
            big love.
            <svg className="love-thread" viewBox="0 0 220 24" fill="none" aria-hidden="true">
              <path
                pathLength="1"
                d="M3 18C43 5 119 6 156 12S188 4 181 4C169 4 179 23 216 6"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </svg>
          </em>
          <StitchIcon name="heart" filled className="love-mark" />
        </h1>
        <p className="hero-description">
          Custom crochet dolls, cuddly plushies and flowers that never wilt. Made by hand, just for
          you.
        </p>
        <div className="hero-actions">
          <a href="#collections" className="pill violet">
            Shop collection <ArrowRight />
          </a>
          <QueenieGuide>
            <button className="pill frost">
              <StitchIcon name="yarn" /> Custom order
            </button>
          </QueenieGuide>
        </div>
      </div>
      <svg aria-hidden className="hero-wave" viewBox="0 0 1440 42" preserveAspectRatio="none">
        <path
          fill="currentColor"
          d="M0 15Q90 -2 180 15T360 15T540 15T720 15T900 15T1080 15T1260 15T1440 15V42H0Z"
        />
      </svg>
    </section>
  );
}

function Home() {
  const { products, loading, error, refreshProducts } = useProducts();
  const spotlight = products.length === 1 ? products[0] : null;
  const hydrated = useHydrated();
  const { approvedReviews } = useReviews();
  const featured = approvedReviews.filter((r) => r.isFeatured);
  return (
    <SiteLayout>
      <Hero />
      {spotlight && (
        <section id="collections" aria-label="From the studio" className="home-section">
          <article ref={reveal} className="design-tile featured-piece">
            <SaveDesign
              design={{
                id: spotlight.id,
                name: spotlight.name,
                image: spotlight.images[0] || logo,
              }}
            />
            <Link
              className="featured-link"
              to="/product/$productId"
              params={{ productId: spotlight.id }}
            >
              <div className="featured-photo">
                <img
                  src={spotlight.images[0] || logo}
                  alt={spotlight.name}
                  width={520}
                  height={520}
                />
              </div>
              <div className="featured-copy">
                <p className="kicker">
                  <StitchIcon name="yarn" size={30} /> From the studio
                </p>
                <h2>{spotlight.name}</h2>
                {spotlight.tagline && <p className="featured-tagline">{spotlight.tagline}</p>}
                <p className="featured-price">
                  {getProductPricing(spotlight).sellingPrice}
                  {spotlight.size && <span>{spotlight.size}</span>}
                </p>
                <span className="pill violet">
                  View details &amp; photos <ArrowRight size={18} />
                </span>
              </div>
            </Link>
          </article>
        </section>
      )}
      {products.length > 1 && (
        <section id="collections" className="home-section">
          <div className="section-title">
            <h2>From the studio</h2>
            <ShopSearch>
              <button className="text-link">
                Shop all <ArrowRight size={18} />
              </button>
            </ShopSearch>
          </div>
          <div className="collection-grid">
            {products.slice(0, 8).map((p) => (
              <div ref={reveal} key={p.id} className="design-tile">
                <SaveDesign design={{ id: p.id, name: p.name, image: p.images[0] || logo }} />
                <Link
                  className="studio-product"
                  to="/product/$productId"
                  params={{ productId: p.id }}
                >
                  <div>
                    <img src={p.images[0] || logo} loading="lazy" alt="" width="400" height="400" />
                  </div>
                  <h3>{p.name}</h3>
                  <p>{getProductPricing(p).sellingPrice}</p>
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}
      <section id={!products.length ? "collections" : undefined} className="home-section">
        {!products.length && (loading || error) && (
          <p role="status" className="mb-5 text-center text-sm text-muted-foreground">
            {loading ? (
              "Loading the collection…"
            ) : (
              <>
                We couldn’t load the catalogue.{" "}
                <button className="underline font-bold" onClick={() => void refreshProducts()}>
                  Try again
                </button>
              </>
            )}
          </p>
        )}
        <div className="section-title">
          <h2>Shop by collection</h2>
          <svg
            className="collection-thread"
            viewBox="0 0 400 48"
            fill="none"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path
              pathLength="1"
              d="M3 29C53 3 106 44 147 27C186 11 131 0 155 25C166 37 185 35 200 41C194 34 172 22 179 11C184 3 195 7 200 16C205 5 218 4 222 12C229 24 208 34 200 41C222 36 246 22 268 18C319 7 349 44 397 19"
            />
          </svg>
          <ShopSearch>
            <button className="text-link">
              View all <ArrowRight size={18} />
            </button>
          </ShopSearch>
        </div>
        <div className="collection-grid">
          {collections.map((c) => (
            <Link
              key={c.type}
              ref={reveal}
              to={c.to}
              search={c.to === "/characters" ? { type: c.type } : {}}
              className="collection-tile"
            >
              <img src={c.image} alt="" loading="lazy" width={500} height={500} />
              <h3 className="frost">
                <StitchIcon name={c.type} size={34} />
                <span>{c.title}</span>
                <ArrowUpRight />
              </h3>
            </Link>
          ))}
        </div>
      </section>
      <div className="benefits">
        <span ref={reveal}>
          <Charm name="yarn" />
          Hand-stitched to order
        </span>
        <span ref={reveal}>
          <Charm name="love" />
          Personalised for you
        </span>
        <span ref={reveal}>
          <Charm name="gift" />
          Gift wrapping
        </span>
        <span ref={reveal}>
          <Charm name="delivery" />
          Pan-India delivery
        </span>
      </div>
      {!loading && !products.length && (
        <section className="home-section studio-ideas">
          <div className="section-title">
            <h2>Design ideas</h2>
            <ShopSearch>
              <button className="text-link">
                Explore all <ArrowRight size={18} />
              </button>
            </ShopSearch>
          </div>
          <p>Save a favourite or choose a design to personalise with Queenie.</p>
          <div className="collection-grid">
            {examples.slice(1, 5).map((idea) => (
              <div ref={reveal} key={idea.name} className="design-tile">
                <SaveDesign design={{ name: idea.name, image: idea.image }} />
                <QueenieGuide example={idea}>
                  <button className="studio-product group w-full text-left">
                    <div>
                      <img src={idea.image} loading="lazy" alt="" width="400" height="400" />
                    </div>
                    <h3>{idea.name}</h3>
                    <p className="inline-flex gap-1 items-center">
                      Customise <ArrowRight size={15} />
                    </p>
                  </button>
                </QueenieGuide>
              </div>
            ))}
          </div>
        </section>
      )}
      <section className="home-section studio">
        <div ref={reveal}>
          <p className="kicker">
            <StitchIcon name="yarn" size={32} /> Behind the scenes
          </p>
          <h2>Made one stitch at a time</h2>
          <p>
            Take a closer look at a peacock bookmark and a little teddy bear from my crochet table.
          </p>
          <a href={INSTAGRAM_URL} target="_blank" rel="noreferrer" className="text-link">
            <Instagram size={18} /> @inventivequeen
          </a>
        </div>
        <video
          ref={reveal}
          aria-label="Peacock bookmark"
          controls
          muted
          playsInline
          poster={bookmarkPoster}
          preload="none"
          src={videoBookmark}
        />
        <video
          ref={reveal}
          aria-label="Crochet teddy bear"
          controls
          muted
          playsInline
          poster={teddyPoster}
          preload="none"
          src={videoTeddy}
        />
      </section>
      {hydrated && approvedReviews.length > 0 && (
        <section className="home-section">
          <div className="section-title">
            <h2>Love notes</h2>
            <Link to="/reviews" className="text-link">
              All reviews <ArrowRight size={18} />
            </Link>
          </div>
          <div className="love-notes">
            {(featured.length > 0 ? featured : approvedReviews).slice(0, 3).map((r) => (
              <figure ref={reveal} key={r.id}>
                <div aria-label={r.rating + " stars"} className="flex gap-1 text-amber-600">
                  {[1, 2, 3, 4, 5]
                    .filter((n) => n <= r.rating)
                    .map((n) => (
                      <Star key={n} size={15} fill="currentColor" />
                    ))}
                </div>
                <blockquote>“{r.text}”</blockquote>
                <figcaption>
                  {r.handle} · {r.location}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}
      <OrderCta
        title="Have a design in mind?"
        text="Tell Queenie who it’s for and what makes them special. She’ll help you write a custom request."
      />
    </SiteLayout>
  );
}
