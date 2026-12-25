import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight, ClipboardList, Search, Sparkles } from "lucide-react";

import { QueenieGuide, ShopSearch } from "@/components/site/Discovery";
import queenie from "@/assets/queenie.webp";
import { PageHeader, SiteLayout } from "@/components/site/SiteLayout";

export const Route = createFileRoute("/how-to-order")({
  component: HowToOrderPage,
  head: () => ({
    meta: [
      { title: "How to Order — Inventive Queen" },
      {
        name: "description",
        content:
          "The full ordering process at Inventive Queen: pick a design from the pricelist, send a reference photo, then confirm details and shipping.",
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
    "Choose a design",
    "Explore dolls, plushies, flowers or keychains. Add a favourite to your basket, or start a custom request with Queenie.",
  ],
  [
    "Make it personal",
    "For a custom piece, send a reference photo, your favourite colours and the date you need it. I’ll confirm the design, price and timing with you.",
  ],
  [
    "Arrange delivery",
    "For shop items, sign in at checkout, enter the delivery address and add an optional gift note. Check the total before you pay.",
  ],
];
function HowToOrderPage() {
  return (
    <SiteLayout>
      <PageHeader
        eyebrow="Ordering guide"
        icon={<ClipboardList size={16} />}
        title="How to order"
        description="From a favourite photo to a handmade gift, here’s how to get started."
      />
      <section className="mx-auto grid max-w-5xl gap-8 px-4 py-10 md:grid-cols-2 md:items-center">
        <ol className="space-y-6">
          {steps.map(([title, body], i) => (
            <li key={title} className="flex gap-4">
              <span className="shop-serif grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-xl">
                {i + 1}
              </span>
              <div>
                <h2 className="shop-serif text-2xl">{title}</h2>
                <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{body}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="mx-auto w-full max-w-md overflow-hidden rounded-[2rem] bg-[#f7ebf7] text-center">
          <img
            src={queenie}
            alt="Queenie the crochet bunny"
            className="aspect-[5/3] w-full object-cover object-[88%_48%]"
          />
          <div className="px-4 py-6 sm:px-8">
            <h2 className="shop-serif text-2xl">A gift made just for you</h2>
            <p className="mx-auto my-3 max-w-sm text-sm text-muted-foreground">
              Queenie can help you write a custom order request to send on Instagram.
            </p>
            <QueenieGuide>
              <button className="pill violet">
                <Sparkles />
                Start a custom order
              </button>
            </QueenieGuide>
          </div>
        </div>
      </section>
      <div className="mx-auto flex max-w-5xl flex-wrap justify-center gap-4 border-t px-4 pt-7">
        <ShopSearch>
          <button className="pill frost">
            <Search />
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
