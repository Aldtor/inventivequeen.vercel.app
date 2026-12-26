import { parsePriceValue } from "./product-display.ts";
import type { Product } from "./products";

export type Budget = { min: number; max: number; label: string; rest: string };

const amount = String.raw`(?:₹|rs\.?|inr)?\s*(\d{1,6}(?:\.\d{1,2})?\s*k?)(?![\w.])`;
const range = new RegExp(
  String.raw`(?:\b(?:from|between)\s+)?${amount}\s*(?:-|–|to|and|से|se)\s*${amount}\s*(?:तक|tak)?`,
);
const maximum = new RegExp(
  String.raw`(\b(?:under|below|within|less than|up to|upto|max(?:imum)?|budget(?: of| is)?|around|for|rs\.?|inr)|₹)\s*${amount}`,
);
const after = new RegExp(
  String.raw`${amount}\s*(?:(?:rupees|rs|रुपये|रुपए)\s*)?(?:tak\b|ke (?:andar|under)\b|तक|के अंदर|से कम)`,
);
const inRupees = (value: string) =>
  Math.round(parseFloat(value) * (value.endsWith("k") ? 1000 : 1));
const rupees = (n: number) => "₹" + n.toLocaleString("en-IN");

export function readBudget(input: string): Budget | undefined {
  const value = input
    .toLowerCase()
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 2406))
    .replace(/(\d),(?=\d)/g, "$1");
  // A catalogue ID, a size or a quantity isn't a price interval.
  const text = value
    .replace(/\biq-[a-z]+-\d+\b/g, "")
    .replace(/\b\d+\s*(?:cm|inches?|days?|pieces?|pcs|years?)\b/g, "");
  const interval = range.exec(text);
  if (interval && (interval[0].includes("₹") || /between|from|तक|tak|\d{2,}/.test(interval[0]))) {
    const a = inRupees(interval[1]!),
      b = inRupees(interval[2]!);
    const min = Math.min(a, b),
      max = Math.max(a, b);
    return {
      min,
      max,
      label: rupees(min) + "–" + rupees(max),
      rest: text.replace(interval[0], " ").trim(),
    };
  }
  const trailing = after.exec(text),
    leading = maximum.exec(text);
  if (!leading && !trailing) return;
  const raw = trailing?.[1] ?? leading![2]!;
  if (leading?.[1] === "for" && /^\d$/.test(raw) && !leading[0].includes("₹") && !trailing) return;
  const max = inRupees(raw);
  const strict =
    (!!leading && /^(under|below|less than)$/.test(leading[1]!)) ||
    !!trailing?.[0].endsWith("से कम");
  return {
    min: 0,
    max: strict ? max - 1 : max,
    label: (strict ? "under " : "up to ") + rupees(max),
    rest: text.replace((trailing ?? leading)![0], " ").trim(),
  };
}

export function withinBudget(product: Product, budget?: Budget) {
  if (!budget) return true;
  const price = parsePriceValue(product.sellingPrice || product.price);
  return price > 0 && price >= budget.min && price <= budget.max;
}

export function searchProducts(products: Product[], input: string) {
  const budget = readBudget(input);
  const terms = (budget?.rest ?? input)
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(
      (word) =>
        word &&
        !/^(gifts?|presents?|show|me|find|for|a|the|designs?|products?|and|any)$/.test(word),
    );
  return products.filter((p) => {
    if (p.isActive === false || !withinBudget(p, budget)) return false;
    const aliases = {
      doll: "dolls gudiya गुड़िया",
      plushie: "plushies stuffed animals",
      keychain: "keychains key rings charms",
      bouquet: "bouquets flowers फूल",
      misc: "other",
    };
    const text = [p.name, p.id, p.tagline, p.description, p.size, p.type, aliases[p.type]]
      .join(" ")
      .toLowerCase();
    return terms.every((t) => text.includes(t));
  });
}
