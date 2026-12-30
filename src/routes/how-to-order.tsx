import { Charm, QueenieScene, StitchIcon } from "@/components/site/Atelier";
import { reveal } from "@/hooks/use-shop-motion";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { QueenieGuide, ShopSearch } from "@/components/site/Discovery";
import { PageHeader, SiteLayout } from "@/components/site/SiteLayout";

export const Route = createFileRoute("/how-to-order")({
  component: HowToOrderPage,
  head: () => ({
    meta: [
      { title: "How to Order Handmade Crochet Gifts Online India | Inventive Queen" },
      {
        name: "description",
        content:
          "Learn how to order handmade crochet dolls, plushies, flower bouquets and personalised gifts from Inventive Queen, with delivery across India.",
      },
      { property: "og:title", content: "How to Order — Inventive Queen" },
      {
        property: "og:description",
        content: "Three simple steps from picking a design to getting your parcel on its way.",
      },
      { property: "og:type", content: "article" },
      { property: "og:url", content: "/how-to-order" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "/how-to-order" }],
  }),
});

const steps = [
  [
    "yarn",
    "Choose a design",
    "Explore dolls, plushies, flowers or keychains. Add a favourite to your basket, or start a custom request with Queenie.",
  ],
  [
    "love",
    "Make it personal",
    "For a custom piece, send a reference photo, your favourite colours and the date you need it. I’ll confirm the design, price and timing with you.",
  ],
  [
    "delivery",
    "Arrange delivery",
    "For shop items, sign in at checkout, enter the delivery address and add an optional gift note. Check the total before you pay.",
  ],
] as const;
function HowToOrderPage() {
  return (
    <SiteLayout>
      <PageHeader
        eyebrow="Ordering guide"
        icon={<StitchIcon name="parcel" size={22} />}
        title="How to order"
        description="From a favourite photo to a handmade gift, here’s how to get started."
      />
      <section className="mx-auto grid max-w-5xl gap-8 px-4 py-10 md:grid-cols-2 md:items-center">
        <ol className="space-y-6">
          {steps.map(([icon, title, body], i) => (
            <li ref={reveal} key={title} className="flex gap-4">
              <Charm name={icon} />
              <div>
                <h2 className="shop-serif text-2xl">
                  {i + 1}. {title}
                </h2>
                <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{body}</p>
              </div>
            </li>
          ))}
        </ol>
        <div
          ref={reveal}
          className="mx-auto w-full max-w-md overflow-hidden rounded-[2rem] bg-[#f7ebf7] text-center"
        >
          <QueenieScene pose="gift" />
          <div className="px-4 py-6 sm:px-8">
            <h2 className="shop-serif text-2xl">A gift made just for you</h2>
            <p className="mx-auto my-3 max-w-sm text-sm text-muted-foreground">
              Queenie can help you write a custom order request to send on Instagram.
            </p>
            <QueenieGuide>
              <button className="pill violet">
                <StitchIcon name="yarn" />
                Start a custom order
              </button>
            </QueenieGuide>
          </div>
        </div>
      </section>
      <div className="mx-auto flex max-w-5xl flex-wrap justify-center gap-4 border-t px-4 pt-7">
        <ShopSearch>
          <button className="pill frost">
            <StitchIcon name="search" />
            Explore designs
          </button>
        </ShopSearch>
        <Link className="pill frost" to="/checkout">
          My basket
          <ArrowRight />
        </Link>
        <Link className="pill frost" to="/orders">
          Track an order
          <ArrowRight />
        </Link>
      </div>
    </SiteLayout>
  );
}
