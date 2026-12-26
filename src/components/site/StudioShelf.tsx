import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { StitchIcon } from "./Atelier";
import { ShopSearch, QueenieGuide } from "./Discovery";
import { SaveDesign } from "./SavedDesigns";
import { PhotoControls, PhotoViewer } from "./PhotoViewer";
import { ProductPhoto } from "./ProductPhoto";
import { reveal } from "@/hooks/use-shop-motion";
import { getProductPricing } from "@/lib/product-display";
import type { Product } from "@/lib/products";

function StudioFeature({ piece }: { piece: Product }) {
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const { images, id, name, type } = piece;
  const photo = index < images.length ? index : 0;
  const step = (n: number) =>
    setIndex((i) => ((i < images.length ? i : 0) + n + images.length) % images.length);
  const { sellingPrice, originalPrice, hasDiscount } = getProductPricing(piece);
  return (
    <article ref={reveal} className="design-tile featured-piece">
      <SaveDesign design={{ id, name, image: images[0]! }} />
      <div className="featured-link">
        <div className="featured-photo">
          <ProductPhoto
            src={images[photo]!}
            name={name}
            onZoom={() => setOpen(true)}
            onStep={images.length > 1 ? step : undefined}
          />
          <PhotoControls index={photo} count={images.length} step={step} />
        </div>
        <div className="featured-copy">
          <p className="kicker">
            <StitchIcon name="yarn" size={30} />
            From the studio
          </p>
          <h2>
            <Link to="/product/$productId" params={{ productId: id }}>
              {name}
            </Link>
          </h2>
          {piece.tagline && <p className="featured-tagline">{piece.tagline}</p>}
          <p className="featured-price">
            {sellingPrice}
            {hasDiscount && <s>{originalPrice}</s>}
            {piece.size && <span>{piece.size}</span>}
          </p>
          <div className="studio-actions">
            <Link className="pill violet" to="/product/$productId" params={{ productId: id }}>
              View design <ArrowRight size={18} />
            </Link>
            {type !== "misc" && (
              <QueenieGuide example={{ name, type, image: images[0]! }}>
                <button className="pill frost">
                  <StitchIcon name="bow" size={23} /> Personalise
                </button>
              </QueenieGuide>
            )}
          </div>
        </div>
      </div>
      <PhotoViewer
        name={name}
        images={images}
        index={photo}
        open={open}
        onOpenChange={setOpen}
        step={step}
      />
    </article>
  );
}

export function StudioShelf({ products }: { products: Product[] }) {
  const pictured = products.filter((p) => p.images.length);
  const other = products.filter((p) => !p.images.length);
  return (
    <section id="collections" aria-label="From the studio" className="home-section studio-shelf">
      {pictured.length === 1 ? (
        <StudioFeature key={pictured[0]!.id} piece={pictured[0]!} />
      ) : (
        <>
          <div className="section-title">
            <h2>From the studio</h2>
            <ShopSearch>
              <button className="text-link">
                Shop all <ArrowRight size={18} />
              </button>
            </ShopSearch>
          </div>
          {pictured.length > 0 && (
            <div className="collection-grid pictured-designs">
              {pictured.slice(0, 8).map((p) => (
                <div ref={reveal} key={p.id} className="design-tile">
                  <SaveDesign design={{ id: p.id, name: p.name, image: p.images[0]! }} />
                  <Link
                    className="studio-product"
                    to="/product/$productId"
                    params={{ productId: p.id }}
                  >
                    <div>
                      <img src={p.images[0]} loading="lazy" alt="" width="400" height="400" />
                    </div>
                    <h3>{p.name}</h3>
                    <p>{getProductPricing(p).sellingPrice}</p>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </>
      )}
      {other.length > 0 && (
        <div className="studio-more">
          {other.slice(0, 3).map((p) => (
            <div key={p.id}>
              <SaveDesign design={{ id: p.id, name: p.name, image: "/queenie.svg" }} />
              <Link to="/product/$productId" params={{ productId: p.id }}>
                <span>
                  {p.name}
                  <small>No photo yet</small>
                </span>
                <strong>{getProductPricing(p).sellingPrice}</strong>
                <ArrowUpRight size={17} />
              </Link>
            </div>
          ))}
          {other.length > 3 && pictured.length === 1 && (
            <ShopSearch>
              <button className="text-link">
                Shop all <ArrowRight size={18} />
              </button>
            </ShopSearch>
          )}
        </div>
      )}
    </section>
  );
}
