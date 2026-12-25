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
