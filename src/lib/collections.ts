import panda from "@/assets/products/plushies/product-panda.jpeg";
import roses from "@/assets/products/bouquets/product-bouquet-rose.jpg";
import sunflowers from "@/assets/products/bouquets/product-bouquet-sunflower.jpg";
import tulips from "@/assets/products/bouquets/product-bouquet-tulip.jpg";
import bunny from "@/assets/products/keychains/product-bunny-keychain.jpg";
import hearts from "@/assets/products/misc/p-charms.jpg";
import dolls from "@/assets/dolls.jpg";
import friends from "@/assets/plushies.jpg";
import doll from "@/assets/doll-empty.jpg";
import plush from "@/assets/products/categories/cat-plush.jpg";
import bouquet from "@/assets/products/categories/cat-bouquets.jpg";
import charm from "@/assets/minis.jpg";
export const INSTAGRAM_URL = "https://www.instagram.com/inventivequeen";

export const collections = [
  {
    type: "doll",
    title: "Crochet dolls",
    to: "/dolls",
    image: doll,
    prompt: "a crochet doll",
    tip: "Add a clear photo showing the hairstyle and outfit you’d like me to recreate.",
  },
  {
    type: "plushie",
    title: "Plushies",
    to: "/characters",
    image: plush,
    prompt: "a plushie",
    tip: "Tell me about your favourite animal or character, its colours and how big it should be.",
  },
  {
    type: "bouquet",
    title: "Forever flowers",
    to: "/flowers",
    image: bouquet,
    prompt: "a crochet bouquet",
    tip: "Choose your flowers, how many stems you’d like and a colour for the ribbon.",
  },
  {
    type: "keychain",
    title: "Keychains",
    to: "/characters",
    image: charm,
    prompt: "a keychain",
    tip: "Describe your tiny character or charm and tell me which colours to use.",
  },
] as const;

// Inspiration only. Live prices and checkout always come from the store catalog.
export interface DesignExample {
  name: string;
  image: string;
  type: (typeof collections)[number]["type"];
}
export const examples: DesignExample[] = [
  { name: "Princess doll", image: doll, type: "doll" },
  { name: "Little panda", image: panda, type: "plushie" },
  { name: "Pink and red roses", image: roses, type: "bouquet" },
  { name: "Lavender bunny keychain", image: bunny, type: "keychain" },
  { name: "Lilac doll family", image: dolls, type: "doll" },
  { name: "Pastel teddy bears", image: plush, type: "plushie" },
  { name: "Sunflower bouquet", image: sunflowers, type: "bouquet" },
  { name: "Mini bear and doll charms", image: charm, type: "keychain" },
  { name: "Purple bear and white bunny", image: friends, type: "plushie" },
  { name: "Pink and purple tulips", image: tulips, type: "bouquet" },
  { name: "Bunny and heart charms", image: hearts, type: "keychain" },
];
