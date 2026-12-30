import { StitchIcon } from "@/components/site/Atelier";
import { createFileRoute } from "@tanstack/react-router";
import { Instagram, Mail, MapPin, CheckCircle2, Sparkles, Send } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { INSTAGRAM_URL, PageHeader, SiteLayout } from "@/components/site/SiteLayout";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { sanitizeText } from "@/lib/security";

/* Decorative images */
import bouquetPastel from "@/assets/products/bouquets/product-bouquet-pastel.png";
import penguin from "@/assets/products/plushies/product-penguin-1.jpeg";

export const Route = createFileRoute("/contact")({
  component: ContactPage,
  head: () => ({
    meta: [
      { title: "Contact Inventive Queen | Custom Crochet Orders India" },
      {
        name: "description",
        content:
          "Contact Inventive Queen for handmade crochet doll, plushie, flower bouquet and personalised gift orders with delivery across India.",
      },
      { property: "og:title", content: "Contact — Inventive Queen" },
      {
        property: "og:description",
        content:
          "Get in touch with Inventive Queen for custom inquiries, bridal bouquets, or bulk crochet gifts.",
      },
      { property: "og:type", content: "article" },
      { property: "og:url", content: "/contact" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "/contact" }],
  }),
});

const CONTACT_METHODS = [
  {
    icon: Mail,
    label: "Email",
    value: "hello@inventivequeen.com",
    href: "mailto:hello@inventivequeen.com",
  },
  {
    icon: Instagram,
    label: "Instagram",
    value: "@inventivequeen",
    href: INSTAGRAM_URL,
  },
  {
    icon: MapPin,
    label: "Shipping",
    value: "Ships nationwide",
    href: "/how-to-order",
  },
];

function ContactPage() {
  const [emailDraft, setEmailDraft] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [inquiryCode, setInquiryCode] = useState<string | null>(null);
  const [customerName, setCustomerName] = useState("");

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    const name = sanitizeText(String(formData.get("name") ?? "").trim(), 100);
    const email = sanitizeText(String(formData.get("email") ?? "").trim(), 100);
    const message = sanitizeText(String(formData.get("message") ?? "").trim(), 2000);

    if (!name || !email || !message) {
      toast.error("Please provide your name, email, and message.");
      return;
    }

    setCustomerName(name);
    setIsSubmitting(true);

    setEmailDraft("");
    try {
      if (isSupabaseConfigured) {
        const { data, error } = await supabase
          .from("contact_inquiries")
          .insert({
            customer_name: name,
            customer_email: email,
            message: message,
            inquiry_type: "general",
            status: "new",
          })
          .select("id")
          .single();

        if (error || !data?.id) throw new Error("Delivery unavailable");
        setInquiryCode("INQ-" + data.id.slice(0, 8).toUpperCase());
        toast.success("Message received");
      } else {
        throw new Error("Delivery unavailable");
      }
    } catch {
      const subject = encodeURIComponent(`Inventive Queen inquiry from ${name}`);
      const body = encodeURIComponent(`Name: ${name}\nEmail: ${email}\n\n${message}`);
      setEmailDraft(`mailto:hello@inventivequeen.com?subject=${subject}&body=${body}`);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <SiteLayout>
      <PageHeader
        eyebrow="Contact"
        icon={<StitchIcon name="letter" size={24} />}
        title="Let's make something together"
        description="Tell me about the gift you have in mind, or ask a question about your order."
      />

      <section className="mx-auto max-w-6xl px-4 py-16 relative">
        {/* Floating decorative images */}
        <img
          src={bouquetPastel}
          alt=""
          aria-hidden
          className="pointer-events-none absolute -top-4 -right-8 size-28 rounded-2xl object-cover opacity-10 rotate-[10deg] blur-[1px] hidden xl:block"
        />
        <img
          src={penguin}
          alt=""
          aria-hidden
          className="pointer-events-none absolute bottom-10 -left-12 size-24 rounded-2xl object-cover opacity-10 rotate-[-12deg] blur-[1px] hidden xl:block"
        />

        <div className="grid gap-5 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] md:gap-7">
          <div className="min-w-0 space-y-5">
            <div className="liquid-glass p-6">
              <h2 className="font-display text-2xl">Get in touch</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                I usually reply within 1–2 business days. For photos, please use email or Instagram.
              </p>
              <ul className="mt-4 divide-y">
                {CONTACT_METHODS.map(({ icon: Icon, href, label, value }) => (
                  <li key={label}>
                    <a
                      href={href}
                      target={href.startsWith("http") ? "_blank" : undefined}
                      rel={href.startsWith("http") ? "noreferrer" : undefined}
                      className="flex items-center gap-3 py-3 text-sm hover:underline"
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-primary">
                        <Icon size={18} />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-xs text-muted-foreground">{label}</span>
                        <strong className="font-semibold text-lilac-deep">{value}</strong>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="liquid-glass row-start-1 min-w-0 p-6 sm:p-8 md:col-start-2">
            <h2 className="relative z-10 font-display text-2xl">Send a message</h2>
            {inquiryCode ? (
              <div role="status" className="mt-6 space-y-4 text-center">
                <CheckCircle2 className="mx-auto size-10 text-emerald-600" />
                <h3 className="font-display text-xl">Thank you, {customerName}!</h3>
                <p className="text-sm leading-relaxed">
                  Your message arrived. I’ll reply by email. Your reference is{" "}
                  <strong>{inquiryCode}</strong>.
                </p>
                <button type="button" onClick={() => setInquiryCode(null)} className="pill frost">
                  Send another message
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                onInput={() => setEmailDraft("")}
                className="relative z-10 mt-6 space-y-4"
              >
                <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
                  <div className="space-y-2">
                    <label htmlFor="name" className="text-sm font-semibold text-lilac-deep">
                      Name
                    </label>
                    <Input
                      id="name"
                      name="name"
                      autoComplete="name"
                      maxLength={100}
                      placeholder="Your name"
                      required
                      className="rounded-xl"
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="email" className="text-sm font-semibold text-lilac-deep">
                      Email
                    </label>
                    <Input
                      id="email"
                      name="email"
                      autoComplete="email"
                      maxLength={100}
                      type="email"
                      placeholder="you@example.com"
                      required
                      className="rounded-xl"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label htmlFor="message" className="text-sm font-semibold text-lilac-deep">
                    Message
                  </label>
                  <Textarea
                    id="message"
                    name="message"
                    placeholder="Tell me what you'd like made, including size, colours and deadline..."
                    rows={5}
                    maxLength={2000}
                    required
                    className="rounded-xl"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="clay-primary liquid-btn w-full rounded-full py-6 text-base font-bold border-0 cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <span className="inline-flex items-center gap-2">
                      <Sparkles className="size-4 animate-spin" /> Sending…
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-2">
                      <Send className="size-4" /> Send message
                    </span>
                  )}
                </Button>
                {emailDraft && (
                  <div role="alert" className="space-y-2 rounded-xl bg-secondary p-4 text-sm">
                    <p>
                      We couldn’t confirm delivery. Your message is still here. Try again or open a
                      draft in your email app and send it from there.
                    </p>
                    <a
                      className="inline-flex min-h-11 items-center gap-2 font-bold underline"
                      href={emailDraft}
                    >
                      <Mail size={16} />
                      Open email draft
                    </a>
                  </div>
                )}
              </form>
            )}
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
