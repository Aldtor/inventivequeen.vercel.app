import { BasketIcon, Queenie, StitchIcon } from "@/components/site/Atelier";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Crown,
  Instagram,
  LogOut,
  Mail,
  Sparkles,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { addToCart, getCartCount, parsePrice } from "@/lib/cart";
import { useAuth } from "@/lib/auth";
import { useStoreSettings } from "@/lib/store-settings";
import { reveal, useShopMotion } from "@/hooks/use-shop-motion";
import { SavedDesigns, SaveDesign } from "./SavedDesigns";
import { CookieConsent } from "./CookieConsent";
import { collections, INSTAGRAM_URL } from "@/lib/collections";
import { ShopSearch } from "./Discovery";
import { AskQueenie, ChatLauncher } from "./QueenieChat";
export { INSTAGRAM_URL };

const MAIN_NAV = [
  { to: "/", label: "Home" },
  { to: "/dolls", label: "Dolls" },
  { to: "/characters", label: "Plushies & keychains" },
  { to: "/flowers", label: "Flowers" },
  { to: "/orders", label: "My orders" },
] as const;
const MORE_NAV = [
  { to: "/how-to-order", label: "How to order", mark: "yarn" },
  { to: "/reviews", label: "Reviews", mark: "review" },
  { to: "/about", label: "Our story", mark: "heart" },
  { to: "/faq", label: "FAQ", mark: "help" },
  { to: "/contact", label: "Contact", mark: "letter" },
] as const;
const LEGAL_NAV = [
  { to: "/terms", label: "Terms & Conditions" },
  { to: "/privacy", label: "Privacy Policy" },
  { to: "/refund-policy", label: "Refund & Cancellation" },
  { to: "/cookies", label: "Cookie Policy" },
] as const;

function AnnouncementBar() {
  const { settings } = useStoreSettings();
  if (!settings.announcementText && !settings.announcementBadge) return null;
  return (
    <div className="announcement">
      <StitchIcon name="daisy" size={20} />
      {settings.announcementBadge && <strong>{settings.announcementBadge}</strong>}
      <span>{settings.announcementText}</span>
      {settings.announcementLink && (
        <Link to={settings.announcementLink}>
          {settings.announcementLinkLabel.replace(/→/g, "")} <ArrowRight size={14} />
        </Link>
      )}
      <StitchIcon name="daisy" size={20} />
    </div>
  );
}

export function Brand() {
  return (
    <Link to="/" className="brand">
      <StitchIcon name="logo" size={44} />
      <span>Inventive Queen</span>
    </Link>
  );
}

function ScrollThread() {
  return (
    <div className="scroll-thread" aria-hidden="true">
      <div>
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
          <circle cx="10" cy="10" r="9" fill="#c66a9f" stroke="#fff5fc" />
          <g stroke="#ffe0ee" strokeWidth="1.2" strokeLinecap="round">
            <path d="M3 10Q7 10 11 3M4 13Q10 12 14 4M6 16Q11 14 13 10M11 9Q13 12 17 12M10 12Q12 15 15 15M4 6Q6 6 8 8" />
          </g>
        </svg>
      </div>
    </div>
  );
}

function Header() {
  const [cartCount, setCartCount] = useState(0);
  const { user, profile, isAdmin, signOut } = useAuth();
  useEffect(() => {
    const update = () => setCartCount(getCartCount());
    update();
    window.addEventListener("cart-updated", update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener("cart-updated", update);
      window.removeEventListener("storage", update);
    };
  }, []);
  const accountLinks = (
    <>
      {user ? (
        <DropdownMenuItem asChild>
          <Link to="/profile">
            <StitchIcon name="profile" />
            My profile
          </Link>
        </DropdownMenuItem>
      ) : (
        <DropdownMenuItem asChild>
          <Link to="/login">
            <StitchIcon name="profile" />
            Sign in
          </Link>
        </DropdownMenuItem>
      )}
      <DropdownMenuItem asChild>
        <Link to="/orders">
          <StitchIcon name="parcel" />
          My orders
        </Link>
      </DropdownMenuItem>
      {isAdmin && (
        <DropdownMenuItem asChild>
          <Link to="/admin" search={{ tab: "overview" }}>
            <StitchIcon name="all" />
            Store dashboard
          </Link>
        </DropdownMenuItem>
      )}
      {user && (
        <DropdownMenuItem onSelect={() => void signOut()}>
          <LogOut />
          Sign out
        </DropdownMenuItem>
      )}
    </>
  );
  const shopLinks = collections.map((c) => (
    <DropdownMenuItem key={c.type} asChild>
      <Link to={c.to} search={c.to === "/characters" ? { type: c.type } : {}}>
        <StitchIcon name={c.type} size={26} />
        {c.title}
      </Link>
    </DropdownMenuItem>
  ));
  return (
    <header className="shop-header">
      <div
        className="shop-bar frost"
        onPointerMove={(event) => {
          if (event.pointerType !== "mouse") return;
          const bar = event.currentTarget;
          bar.style.setProperty(
            "--light-x",
            event.clientX - bar.getBoundingClientRect().left + "px",
          );
        }}
      >
        <ScrollThread />
        <Brand />
        <nav aria-label="Main navigation">
          <Link to="/" activeOptions={{ exact: true }}>
            Home
          </Link>
          <DropdownMenu>
            <DropdownMenuTrigger>
              Shop <ChevronDown size={15} />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="shop-dropdown frost" sideOffset={12}>
              {shopLinks}
            </DropdownMenuContent>
          </DropdownMenu>
          <Link to="/how-to-order">How to order</Link>
          <Link to="/reviews">Reviews</Link>
          <DropdownMenu>
            <DropdownMenuTrigger>
              More <ChevronDown size={15} />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="shop-dropdown frost" sideOffset={12}>
              {MORE_NAV.slice(2).map((item) => (
                <DropdownMenuItem asChild key={item.to}>
                  <Link to={item.to}>
                    <StitchIcon name={item.mark} filled={item.mark === "heart"} />
                    {item.label}
                  </Link>
                </DropdownMenuItem>
              ))}
              <DropdownMenuItem asChild>
                <Link to="/orders">
                  <StitchIcon name="parcel" />
                  My orders
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </nav>
        <div className="shop-actions">
          <ShopSearch>
            <button aria-label="Search shop">
              <StitchIcon name="search" />
            </button>
          </ShopSearch>
          <SavedDesigns />
          <DropdownMenu>
            <DropdownMenuTrigger className="account" aria-label="Account">
              <StitchIcon name="profile" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="shop-dropdown frost" sideOffset={14}>
              {user && (
                <p className="truncate px-3 py-2 text-sm font-bold">
                  {profile?.full_name || user.email}
                </p>
              )}
              {accountLinks}
            </DropdownMenuContent>
          </DropdownMenu>
          <Link to="/checkout" aria-label={`Basket, ${cartCount} items`}>
            <BasketIcon />
            {cartCount > 0 && <span key={cartCount}>{cartCount}</span>}
          </Link>
          <DropdownMenu>
            <DropdownMenuTrigger className="mobile-nav" aria-label="Menu">
              <StitchIcon name="menu" />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              sideOffset={14}
              className="shop-dropdown mobile-dropdown frost"
            >
              {shopLinks}
              <hr />
              {MORE_NAV.map((item) => (
                <DropdownMenuItem asChild key={item.to}>
                  <Link to={item.to}>
                    <StitchIcon name={item.mark} filled={item.mark === "heart"} />
                    {item.label}
                  </Link>
                </DropdownMenuItem>
              ))}
              <hr />
              {accountLinks}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
function Footer() {
  return (
    <footer className="shop-footer mt-20 border-t">
      <div className="mx-auto grid max-w-6xl gap-x-4 gap-y-8 px-4 py-10 grid-cols-2 md:grid-cols-4 lg:grid-cols-5">
        <div className="col-span-2 md:col-span-4 lg:col-span-1">
          <div className="flex items-center gap-3">
            <Brand />
          </div>
          <p className="mt-4 max-w-xs text-sm text-muted-foreground">
            Handmade crochet dolls, plushies and flowers that never wilt — every piece made to
            order, stitch by stitch.
          </p>
        </div>
        <div>
          <h3 className="text-sm font-bold tracking-wide uppercase">Shop</h3>
          <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
            {MAIN_NAV.slice(1).map((item) => (
              <li key={item.to}>
                <Link to={item.to} className="hover:text-lilac-deep transition-colors">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-bold tracking-wide uppercase">Info</h3>
          <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
            {MORE_NAV.map((item) => (
              <li key={item.to}>
                <Link to={item.to} className="hover:text-lilac-deep transition-colors">
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <Link to="/profile" className="hover:text-lilac-deep transition-colors">
                My Profile & Account
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-bold tracking-wide uppercase">Policies</h3>
          <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
            {LEGAL_NAV.map((item) => (
              <li key={item.to}>
                <Link to={item.to} className="hover:text-lilac-deep transition-colors">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-bold tracking-wide uppercase">Say hi</h3>
          <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
            <li>
              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 hover:text-lilac-deep transition-colors"
              >
                <Instagram className="size-4" /> @inventivequeen
              </a>
            </li>
            <li className="flex items-center gap-2">
              <Mail className="size-4 shrink-0" />{" "}
              <a href="mailto:hello@inventivequeen.com">hello@inventivequeen.com</a>
            </li>
            <li className="inline-flex items-center gap-2">
              <StitchIcon name="parcel" size={17} /> Ships nationwide
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/50 py-5 px-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground mx-auto max-w-6xl">
        <p className="inline-flex items-center gap-1.5">
          © {new Date().getFullYear()} Inventive Queen · Handmade with royal care{" "}
          <Crown className="size-3.5 text-amber-500 inline shrink-0" />
        </p>
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          {LEGAL_NAV.map((item) => (
            <Link key={item.to} to={item.to} className="hover:text-lilac-deep transition-colors">
              {item.label}
            </Link>
          ))}
        </div>
      </div>
    </footer>
  );
}

export function SiteLayout({ children }: { children: ReactNode }) {
  const root = useShopMotion();
  const page = useLocation({ select: (location) => location.pathname.split("/")[1] || "home" });
  return (
    <div ref={root} className="storefront min-h-screen" data-page={page}>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <AnnouncementBar />
      <CookieConsent />
      <Header />
      <main id="main-content" tabIndex={-1}>
        {children}
      </main>
      <Footer />
      <ChatLauncher />
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  icon,
}: {
  eyebrow: string;
  title: string;
  description: string;
  icon?: ReactNode;
}) {
  return (
    <section className="page-intro">
      <div className="kicker">
        {icon ?? <Sparkles size={16} />} {eyebrow}
      </div>
      <h1>{title}</h1>
      <p>{description}</p>
    </section>
  );
}

export function PriceCard({
  id,
  name,
  size,
  price,
  note,
  image,
  badge,
}: {
  id?: string;
  name: string;
  size: string;
  price: string;
  note?: string;
  image: string;
  badge?: string;
}) {
  const navigate = useNavigate();
  const [added, setAdded] = useState(false);
  const numPrice = parsePrice(price);
  const productId =
    id ||
    name
      .toLowerCase()
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-");

  const handleAddToCart = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    addToCart({
      id: productId,
      name,
      price,
      numericPrice: numPrice,
      image,
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  const handleBuyNow = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    addToCart({
      id: productId,
      name,
      price,
      numericPrice: numPrice,
      image,
    });
    navigate({ to: "/checkout" });
  };

  return (
    <article
      ref={reveal}
      className="product-tile group overflow-hidden img-hover-zoom flex flex-col justify-between transition-all duration-300 hover:shadow-xl relative rounded-[2rem]"
    >
      <SaveDesign design={{ id: productId, name, image }} />
      <Link
        to="/product/$productId"
        params={{ productId }}
        className="block relative z-10 p-2 sm:p-2.5 cursor-pointer"
      >
        {badge && (
          <span className="skeu-badge absolute top-4 sm:top-5 right-4 sm:right-5 z-20 inline-flex items-center gap-1 shadow-md text-[10px] sm:text-xs">
            <Sparkles className="size-3 text-amber-500" />
            <span>{badge.replace(/[^\w\s-]/g, "").trim()}</span>
          </span>
        )}
        <img
          src={image}
          alt={name}
          width={900}
          height={900}
          loading="lazy"
          className="aspect-square w-full rounded-[1.4rem] sm:rounded-[1.6rem] object-cover shadow-lg group-hover:scale-[1.03] transition-transform duration-500"
        />
        {/* Hover shine overlay */}
        <div className="absolute inset-2 sm:inset-2.5 rounded-[1.4rem] sm:rounded-[1.6rem] bg-gradient-to-tr from-transparent via-white/20 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100 pointer-events-none" />
      </Link>
      <div className="relative z-10 space-y-2.5 px-4 pb-5 sm:px-6 sm:pb-6 flex-1 flex flex-col justify-between">
        <div>
          <Link
            to="/product/$productId"
            params={{ productId }}
            className="block group/title cursor-pointer"
          >
            <h3 className="font-display text-lg sm:text-xl font-bold text-lilac-deep group-hover/title:text-primary transition-colors leading-tight">
              {name}
            </h3>
          </Link>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">{size}</p>
          <p className="text-base sm:text-lg font-extrabold text-foreground mt-1">{price}</p>
          {note ? <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{note}</p> : null}
          <Link
            to="/product/$productId"
            params={{ productId }}
            className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline mt-2 pt-0.5"
          >
            <span>View details &amp; photos</span>
            <span>→</span>
          </Link>
        </div>

        <div className="product-buttons pt-3 flex items-center gap-2">
          <button
            type="button"
            disabled={!numPrice}
            onClick={handleBuyNow}
            className="clay-primary liquid-btn flex-1 rounded-full py-2.5 px-3 sm:px-4 text-xs sm:text-sm font-bold shadow-md hover:scale-102 active:scale-95 transition-all text-center cursor-pointer"
          >
            Buy Now
          </button>
          <button
            type="button"
            disabled={!numPrice}
            onClick={handleAddToCart}
            className={`clay flex-1 rounded-full py-2.5 px-2.5 sm:px-3.5 text-xs sm:text-sm font-bold transition-all cursor-pointer text-center ${
              added
                ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                : "text-lilac-deep hover:bg-white/40"
            }`}
            title="Add to Basket"
          >
            {added ? (
              <span className="inline-flex items-center justify-center gap-1">
                Added <Check className="size-3.5 text-emerald-700" />
              </span>
            ) : (
              <span className="inline-flex items-center justify-center gap-1">
                <BasketIcon className="size-3.5 shrink-0" />
                <span>+ Basket</span>
              </span>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}

export function OrderCta({ title, text }: { title: string; text: string }) {
  return (
    <section className="mx-auto mt-20 max-w-3xl px-4 text-center">
      <div ref={reveal} className="queenie-invite">
        <StitchIcon name="bow" className="ribbon-pin" size={62} />
        <Queenie pose="make" />
        <div>
          <p className="kicker">
            <StitchIcon name="plushie" /> Queenie’s corner
          </p>
          <h2 className="shop-serif text-3xl">{title}</h2>
          <p className="mt-3 text-muted-foreground">{text}</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <AskQueenie className="pill violet">
              <StitchIcon name="yarn" /> Ask Queenie
            </AskQueenie>
            <Link to="/how-to-order" className="pill frost">
              How to order <ArrowRight />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
