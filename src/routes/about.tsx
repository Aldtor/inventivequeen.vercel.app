import { Charm, StitchIcon } from "@/components/site/Atelier";
import { reveal } from "@/hooks/use-shop-motion";
import { createFileRoute } from "@tanstack/react-router";
import { Heart } from "lucide-react";

import { SiteLayout, PageHeader, OrderCta } from "@/components/site/SiteLayout";
import dolls from "@/assets/dolls.jpg";

export const Route = createFileRoute("/about")({
  component: AboutPage,
  head: () => ({
    meta: [
      { title: "About Inventive Queen | Handmade Crochet Brand India" },
      {
        name: "description",
        content:
          "Meet the maker behind Inventive Queen, an Indian handmade crochet brand creating custom dolls, amigurumi plushies and everlasting flower bouquets, made to order and shipped across India.",
      },
      { property: "og:title", content: "About — Inventive Queen" },
      {
        property: "og:description",
        content: "The story behind Inventive Queen's handmade amigurumi and crochet bouquets.",
      },
      { property: "og:type", content: "article" },
      { property: "og:url", content: "/about" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "/about" }],
  }),
});

const VALUES = [
  {
    icon: "yarn",
    title: "Fully Custom",
    text: "Every piece starts with your reference photo, colour preference and little details that make it yours.",
  },
  {
    icon: "love",
    title: "Made with Care",
    text: "Stitch by stitch, using soft plush and milk cotton yarn for a huggable finish.",
  },
  {
    icon: "gift",
    title: "Unique Keepsakes",
    text: "No two orders are exactly alike — each doll, plushie and bouquet is a one-of-a-kind gift.",
  },
  {
    icon: "delivery",
    title: "Shipped Nationwide",
    text: "Carefully packed and sent across the country so your order arrives safe and sound.",
  },
] as const;

function AboutPage() {
  return (
    <SiteLayout>
      <PageHeader
        eyebrow="Behind the stitches"
        icon={<StitchIcon name="heart" filled size={21} />}
        title="Hi, I'm the Inventive Queen"
        description="I turn yarn into tiny companions and everlasting bouquets — each one handmade to order."
      />

      {/* Story section */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="grid items-center gap-6 md:grid-cols-2 lg:gap-12">
          <div ref={reveal} className="liquid-glass mx-auto max-w-md p-3">
            <img
              src={dolls}
              alt="A collection of handmade crochet dolls"
              width={900}
              height={900}
              className="aspect-square w-full rounded-3xl object-cover"
            />
          </div>
          <div ref={reveal} className="space-y-6">
            <p className="text-base leading-relaxed text-muted-foreground lg:text-lg">
              Inventive Queen started with a love for crochet and a belief that the best gifts are
              the ones made just for you. What began as a hobby quickly turned into a small shop
              creating custom amigurumi dolls, plushies and crochet flowers for people who want
              something truly personal.
            </p>
            <p className="text-base leading-relaxed text-muted-foreground lg:text-lg">
              Whether it is a miniature version of a loved one, a favourite character, or a bouquet
              that never wilts, every piece is planned, stitched and finished by hand. I work
              closely with each customer to make sure the colours, pose and tiny details feel right.
            </p>
            <p className="text-base leading-relaxed text-muted-foreground lg:text-lg flex items-center gap-1.5">
              <span>Thank you for supporting handmade — it means the world.</span>
              <Heart className="size-4 text-purple-600 fill-purple-200 inline shrink-0" />
            </p>
          </div>
        </div>
      </section>

      {/* Values section */}
      <section className="bg-secondary/40 py-12">
        <div className="mx-auto max-w-6xl px-4">
          <p className="text-center text-xs font-bold tracking-[0.18em] text-primary uppercase">
            Why handmade
          </p>
          <h2 className="mt-3 text-center text-4xl font-extrabold text-lilac-deep">
            What makes Inventive Queen special
          </h2>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {VALUES.map((item) => (
              <div ref={reveal} key={item.title} className="liquid-glass hover-lift p-6">
                <Charm name={item.icon} />
                <h3 className="mt-4 font-display text-lg font-bold">{item.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <OrderCta
        title="Have an idea in mind?"
        text="Send me a reference photo and let's create something special together."
      />
    </SiteLayout>
  );
}
