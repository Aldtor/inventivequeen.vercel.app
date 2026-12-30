import { FAQS } from "@/lib/shop-faq";
import { StitchIcon } from "@/components/site/Atelier";
import { createFileRoute } from "@tanstack/react-router";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { PageHeader, SiteLayout, OrderCta } from "@/components/site/SiteLayout";

/* Decorative images */
import bouquetRose from "@/assets/products/bouquets/product-bouquet-rose.png";
import bearKeychain from "@/assets/products/keychains/product-yellow-bear-keychain.png";

export const Route = createFileRoute("/faq")({
  component: FaqPage,
  head: () => ({
    meta: [
      { title: "Crochet Orders, Pricing & Delivery FAQs | Inventive Queen India" },
      {
        name: "description",
        content:
          "Find answers about handmade crochet products, custom doll and bouquet orders, pricing, payment, delivery and shipping across India at Inventive Queen.",
      },
      { property: "og:title", content: "FAQ — Inventive Queen" },
      {
        property: "og:description",
        content: "Common questions about custom crochet dolls, plushies and flower orders.",
      },
      { property: "og:type", content: "article" },
      { property: "og:url", content: "/faq" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "/faq" }],
  }),
});

function FaqPage() {
  return (
    <SiteLayout>
      <PageHeader
        eyebrow="FAQ"
        icon={<StitchIcon name="help" size={24} />}
        title="Questions & answers"
        description="Everything you need to know before ordering your custom crochet piece."
      />

      <section className="mx-auto max-w-3xl px-4 py-16 relative">
        {/* Floating decorative images */}
        <img
          src={bouquetRose}
          alt=""
          aria-hidden
          className="pointer-events-none absolute -top-8 -right-12 size-24 rounded-2xl object-cover opacity-10 rotate-[12deg] blur-[1px] hidden lg:block"
        />
        <img
          src={bearKeychain}
          alt=""
          aria-hidden
          className="pointer-events-none absolute bottom-20 -left-16 size-20 rounded-2xl object-cover opacity-10 rotate-[-10deg] blur-[1px] hidden lg:block"
        />

        <div className="liquid-glass overflow-hidden rounded-3xl">
          <Accordion type="single" collapsible className="px-4 sm:px-7 divide-y divide-purple-100">
            {FAQS.map((faq, index) => (
              <AccordionItem key={index} value={`item-${index}`} className="border-b-0 py-1">
                <AccordionTrigger className="min-h-14 text-base font-semibold text-lilac-deep hover:text-primary transition-colors">
                  {faq.question}
                </AccordionTrigger>
                <AccordionContent className="text-[15px] leading-relaxed text-muted-foreground pb-4">
                  {faq.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      <OrderCta
        title="Still have questions?"
        text="Send me a message and I'll get back to you as soon as I can."
      />
    </SiteLayout>
  );
}
