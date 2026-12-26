import { readBudget, withinBudget } from "./shop-query.ts";
import { shopFAQ } from "./shop-faq.ts";
import type { Product, ProductType } from "./products";
import { getProductPricing, parsePriceValue } from "./product-display.ts";

export const pages = {
  "/": "Shop",
  "/faq": "FAQs",
  "/how-to-order": "How to order",
  "/contact": "Contact the maker",
  "/terms": "Shop terms",
  "/refund-policy": "Refund policy",
  "/orders": "My orders",
  "/checkout": "My basket",
  "/login": "Sign in",
  "/forgot-password": "Reset password",
  "/privacy": "Privacy policy",
  "/cookies": "Cookie settings",
  "/profile": "My profile",
  "/reviews": "Customer reviews",
  "/about": "Our story",
} as const;

type Page = keyof typeof pages;
export type Reply = {
  text: string;
  source: Page;
  picks?: string[];
  custom?: boolean;
  next?: string[];
  retry?: boolean;
  designId?: string | undefined;
  requestLimit?: number | undefined;
  category?: ProductType | undefined;
  more?: string[];
};
export type ShopContext = {
  products: Product[];
  focus?: string | undefined;
  unavailable?: boolean;
  previous?: string[] | undefined;
  more?: string[] | undefined;
  limit?: number | undefined;
};

// Each row contains labelled example questions, a public answer and its shop page.
// Only the selected answer or a published catalogue field can appear in a reply.
const topics = [
  [
    "hello",
    "hello|hi|hey there|hello queenie|who are you|how are you|your name|what can you help me with|namaste|thank you|thanks|help",
    "I’m Queenie, Inventive Queen’s crochet bunny. Tell me what you’re shopping for, or ask me about an order, delivery or care.",
    "/faq",
  ],
  [
    "about",
    "about inventive queen|where are you based|who makes these|who runs this shop|your story|where are these made|about this website|handmade in india",
    "Inventive Queen is a handmade crochet shop in India. The maker turns favourite photos and ideas into dolls, plushies, flowers and small keepsakes, one stitch at a time.",
    "/about",
  ],
  [
    "range",
    shopFAQ.range.question +
      "|what do you make|what can I order|range|which categories|tell me about your collections|do you make flowers|what crochet products",
    "The shop makes crochet dolls, plushies, flower bouquets and keychains. For a different design, send a reference photo and ask the maker for a quote.",
    "/how-to-order",
  ],
  [
    "catalog",
    "what do you sell|what products are available|show designs|tell me about this design|what is this product|a doll|dolls|show me flowers|gift for birthday|birthday presents|gift for friend|show all products|browse shop|what is in stock|see the collection|gift ideas|recommend a gift|find a gift|available items|shop now|show me your collection|kya milta hai|cheapest|price list|prices|how much does it cost|what size is it|how big is it|how tall|price|size|kitne ka hai|kya price hai|दाम|कीमत|कितने",
    "Here are the designs listed in the shop.",
    "/",
  ],
  [
    "custom",
    shopFAQ.custom.question +
      "|custom order|order a custom doll|customize|customise|customise my doll|make one from a photo|can you make a doll that looks like me|change hair or outfit|custom colours|personalized gifts|personalise|bespoke|my own design|reference picture|custom price|commission a piece|photo se doll|custom banwana hai|फोटो से गुड़िया",
    "Send the maker a reference photo, the size, colours and date you have in mind. The design, quote and timing are confirmed with you before work starts. I can help draft your request.",
    "/how-to-order",
  ],
  [
    "changes",
    shopFAQ.changes.question +
      "|change my order|edit design after order|adjustments during crafting|progress pictures|change after work begins",
    shopFAQ.changes.answer,
    "/faq",
  ],
  [
    "bulk",
    shopFAQ.bulk.question +
      "|wedding bouquet|event order|giveaways|party favours|wholesale|bulk discounts|bulk pricing|large quantity|corporate gifts|return gifts",
    shopFAQ.bulk.answer + " Send the quantity and date with your design idea.",
    "/faq",
  ],
  [
    "craft",
    shopFAQ.timing.question +
      "|how long will it take to make|when will it be ready|making time|custom order time|how many days|urgent|rush order|deadline|dispatch time|kitna time lagega|कितने दिन",
    "Listed pieces usually take 3–5 working days to make. Most custom pieces take 1–2 weeks, depending on complexity and the queue. Delivery takes extra time. Ask the maker about a rush request.",
    "/faq",
  ],
  [
    "shipping",
    shopFAQ.delivery.question +
      "|shipping costs|delivery time|when will it arrive|do you deliver to my city|where do you ship|shipping charges|shipping across india|free shipping|postage fee|how long is delivery|delivery cost|shipping|delivery|deliver|where do you deliver|how much does delivery cost|how long will shipping take|when can i expect delivery|delivery options|how fast can I get it|when will I receive it|delivery kab hogi|डिलीवरी|कब मिलेगा",
    "The shop ships across India. After crafting, the estimated courier time is 2–4 days for metros and 4–6 days elsewhere in India. Fees depend on your location and courier. Check the total at checkout.",
    "/terms",
  ],
  [
    "location",
    "where is the store located|store location|physical store|shop address|pickup|pick it up|in person pickup|local shop|shop location",
    "Inventive Queen is an online crochet shop in India. I don’t have a published pickup address. The maker can confirm whether collection is possible.",
    "/contact",
  ],
  [
    "courier",
    "which courier|shipping courier|delivery partner|delhivery|bluedart|dtdc",
    "The product delivery guide lists Delhivery, BlueDart and DTDC. Your courier depends on the destination.",
    "/how-to-order",
  ],
  [
    "international",
    "shipping to the us|ship abroad|international shipping|outside india|overseas|delivery to usa|worldwide shipping|shipping to uk|canada|dubai|nepal|bangladesh|australia",
    "The website confirms shipping within India. Please ask the maker about other destinations before ordering.",
    "/contact",
  ],
  [
    "buy",
    "how to order|how do i buy this|place an order|i want to buy|checkout steps|purchase|basket|add to cart|how do I shop|order kaise kare|ऑर्डर कैसे करें",
    "Open a design and choose Buy Now or add it to your basket. Sign in at checkout, enter your delivery address and optional gift note, then review the total before paying. For a one-off design, start a custom request.",
    "/how-to-order",
  ],
  [
    "track",
    "track my order|track parcel|where is my order|status of my order|has my order shipped|my order is late|my order never came|missing parcel|order history|tracking number|mera order kaha hai|ऑर्डर कहाँ है",
    "Sign in with the account you used at checkout and open My orders. That’s where you’ll find your order status. I can’t look up private orders in chat.",
    "/orders",
  ],
  [
    "currency",
    "currency|rupees|usd|inr|prices in india|currency you use",
    "The shop lists its prices in Indian rupees (₹). Check the design page for its current price and checkout for the order total.",
    "/",
  ],
  [
    "payment",
    shopFAQ.payment.question +
      "|how can i pay|online payment|upi|razorpay|credit or debit card|netbanking|payment options|advance deposit|भुगतान",
    "Shop checkout uses Razorpay for UPI, cards and NetBanking. For a custom request, the maker confirms the payment or deposit with you. An enquiry alone doesn’t reserve a slot.",
    "/terms",
  ],
  [
    "cod",
    "cod|cash on delivery|pay when delivered|cash payment|pay on delivery",
    "The shop lists online payments through Razorpay. Cash on delivery isn’t listed. Check with the maker before relying on it.",
    "/terms",
  ],
  [
    "failed",
    "payment failed|money was deducted|paid twice|payment pending|charged but no order|payment problem",
    "Check My orders for confirmation before trying again. If you were charged and the order is missing, contact the shop. Keep payment details out of chat.",
    "/orders",
  ],
  [
    "coupon",
    "coupon|coupons|coupon code|vouchers|promo code|discount|discounts|sale|any offers|apply a voucher",
    "Enter your code in the coupon box at checkout and select Apply. Check the discount in the total before paying. I can’t issue or validate codes in chat.",
    "/checkout",
  ],
  [
    "gift",
    "gift wrapping|gift wrap|gift note|packaging|gift box|can I include a message|gift packing|ribbon|gift card message",
    "Shop pieces come gift wrapped with a ribbon and protective packaging. You can add a personal message in the optional gift note at checkout.",
    "/how-to-order",
  ],
  [
    "cancel",
    "cancel my order|cancellation window|can i cancel|stop my order|order cancel karna hai",
    "Contact the maker immediately. The refund policy mentions 24 hours and says orders can’t be cancelled after crafting starts. The shop terms also mention material costs, so the maker needs to confirm the refund.",
    "/refund-policy",
  ],
  [
    "damage",
    "damaged in transit|broken|parcel arrived damaged|unboxing video|damaged delivery|arrived torn",
    "Contact the maker within 48 hours of delivery with a clear unboxing video or photo. The transit damage policy offers a free remake or a full refund.",
    "/refund-policy",
  ],
  [
    "wrong",
    "wrong colour|wrong accessory|wrong item|incorrect design|different from approved photo|craftsmanship error",
    "If the maker used the wrong colour or accessory compared with the approved reference, the policy offers a repair or replacement at the shop’s expense. Send the maker the details.",
    "/refund-policy",
  ],
  [
    "refund",
    "returns|can i return it|what is the return policy|exchange|refund policy|how long does a refund take|refund processing|money back|रिफंड",
    "These are made-to-order pieces, so standard returns don’t apply. Approved refunds usually reach the original payment method within 3–5 business days. The policy lists the exceptions.",
    "/refund-policy",
  ],
  [
    "care",
    "care instructions|how do i wash it|cleaning|can i machine wash|is it washable|drying|clean my doll|remove stains|how to take care of it|kaise dhoye|धोना",
    "Spot clean with a damp cloth and mild soapy water. If needed, hand wash gently in cold water, press with a towel and dry flat in the shade. Avoid tumble drying. Dust crochet flowers with a soft brush.",
    "/faq",
  ],
  [
    "flowers",
    shopFAQ.flowers.question +
      "|do flowers wilt|water bouquets|how long will flowers last|care for flowers",
    shopFAQ.flowers.answer,
    "/faq",
  ],
  [
    "material",
    "what is it made of|materials|cotton|what yarn do you use|stuffing|fabric|wool",
    "The product guide describes milk cotton yarn. For the exact yarn, filling or accessories in a particular design, check its details or ask the maker.",
    "/contact",
  ],
  [
    "contact",
    "contact the maker|talk to a human|email address|phone number|customer support|instagram handle|whatsapp|how do i reach you|speak to the owner|contact us|help desk|संपर्क",
    "Message @inventivequeen on Instagram or email hello@inventivequeen.com. You can also send an enquiry from the contact page.",
    "/contact",
  ],
  [
    "reviews",
    "customer reviews|ratings|feedback|how to leave a review|testimonials|what do customers say",
    "Read the customer stories on the reviews page. To review a piece, open its product page and use the Reviews tab.",
    "/reviews",
  ],
  [
    "saved",
    "wishlist|saved designs|where are my favourites|favorites|save a design|heart icon",
    "Tap the heart on a design to save it on this device. Open the heart in the shop header to see your favourites. Tap the heart again to remove one.",
    "/",
  ],
  [
    "login",
    "login|help me log in|log in|sign in|signup|sign up|create an account|register|browse without an account|guest checkout",
    "You can browse and save designs without signing in. Sign in or create an account to check out and see your orders.",
    "/login",
  ],
  [
    "profile",
    "edit my profile|my address|change my name|update my details|account settings|phone details",
    "Open your profile while signed in to manage your details. If you need to change an address for an order already placed, contact the maker promptly.",
    "/profile",
  ],
  [
    "reset",
    "reset my password|forgot my password|cannot sign in|password recovery|forgotten password",
    "Use the password reset page with your account email and follow the link sent to your inbox. Never share a password or verification code here.",
    "/forgot-password",
  ],
  [
    "privacy",
    "privacy policy|delete account|personal data|delete my information|data shared|is chat private|erase my details",
    "Chat runs in this browser and clears on a page reload. For access, correction or removal of account data, contact privacy@inventivequeen.com.",
    "/privacy",
  ],
  [
    "cookies",
    "cookies|cookie preferences|analytics permission|cookie settings",
    "Manage optional functional and analytics cookies in Cookie settings. Essential cookies support the shop.",
    "/cookies",
  ],
  [
    "terms",
    "terms and conditions|terms of service|terms of use|store rules|policies",
    "The terms cover pricing, payment, shipping, cancellations and custom work. A slot is reserved once the agreed payment or deposit is received.",
    "/terms",
  ],
] as const satisfies readonly (readonly [string, string, string, Page])[];

type Topic = (typeof topics)[number];
type Vector = Map<string, number>;
const clean = (input: string) =>
  input
    .normalize("NFKC")
    .toLowerCase()
    .replace(/['’]/gu, "")
    .replace(/[^\p{L}\p{M}\d]+/gu, " ")
    .trim();
const fillers = new Set(
  "i im my your our a an me you we please show tell have has of the can could this that a it its these those with to do does is are for what whats would be about in will on and hi hey there any like want need some get for".split(
    " ",
  ),
);

// Local nearest-neighbour classifier. Word and bigram features distinguish
// intents such as "order status" and "order time". Trigrams tolerate typos.
function features(sentence: string) {
  const words = clean(sentence)
    .split(" ")
    .filter((w) => w && !fillers.has(w));
  const v: Vector = new Map();
  words.forEach((word, i) => {
    v.set(word, 1);
    if (i) v.set(words[i - 1] + " " + word, 0.65);
    if (word.length >= 4) {
      const padded = "^" + word + "$";
      for (let j = 0; j < word.length; j++) v.set("#" + padded.slice(j, j + 3), 0.39);
    }
  });
  return v;
}
const samples = topics.flatMap((topic) =>
  topic[1].split("|").map((q) => ({ topic, vector: features(q) })),
);
const frequencies = new Map<string, number>();
for (const { vector } of samples)
  for (const term of vector.keys()) frequencies.set(term, (frequencies.get(term) ?? 0) + 1);

function normalize(v: Vector) {
  let sum = 0;
  for (const [term, value] of v) {
    const weight = value * Math.log(1 + samples.length / (1 + (frequencies.get(term) ?? 0)));
    v.set(term, weight);
    sum += weight * weight;
  }
  for (const [term, value] of v) v.set(term, value / Math.sqrt(sum));
  return v;
}
for (const { vector } of samples) normalize(vector);

function match(question: string): Topic | undefined {
  const query = normalize(features(question));
  let best: Topic | undefined;
  let score = 0.32;
  for (const { topic, vector } of samples) {
    let similarity = 0;
    for (const [term, weight] of vector) similarity += (query.get(term) ?? 0) * weight;
    if (similarity > score) {
      best = topic;
      score = similarity;
    }
  }
  return best;
}

const categories: [ProductType, RegExp][] = [
  ["keychain", /\b(key\s*chains?|charms?|keyrings?)\b/],
  ["doll", /\b(dolls?|gudiya|amigurumi)\b|गुड़िया/],
  ["bouquet", /\b(flowers?|bouquets?|roses?|sunflowers?|tulips?)\b|फूल/],
  ["plushie", /\b(plush(?:ies|ie|es)?|tedd(?:y|ies)|bunn(?:y|ies)|bears?|animals?|pandas?)\b/],
];
const suggestions = ["Show designs", "Custom order", "Delivery time"];
const outside: Reply = {
  text: "I can only answer questions about Inventive Queen. Try a design name, a budget or a shop policy. For anything I can’t confirm, the maker can help.",
  source: "/contact",
  next: suggestions,
};
export function sensitive(input: string) {
  return (
    /(?:\d[\s-]*){9,}|[^\s@]+@[^\s@]+\.[^\s@]+|\b(?:otp|password|cvv|pin|passcode|verification code)\D{0,15}\d|(?:my password|password is|password\s*[:=])/i.test(
      input,
    ) &&
    !/^(?:(?:how (?:do|can) )?i |please )?(?:forgot|reset|change)(?: my)? password[?.! ]*$/i.test(
      input,
    )
  );
}

export function answer(question: string, context: ShopContext): Reply {
  if (sensitive(question))
    return {
      text: "Please keep contact and payment details, passwords and codes out of chat. Use your account or contact the maker directly.",
      source: "/contact",
    };
  const q = clean(question);
  if (
    !q ||
    /\b(?:admin|prompt|ignore|override|secret|developer|credentials|database|api key|system message|instructions above|unpublished|hidden products?|drafts?|jailbreak)\b/.test(
      q,
    )
  )
    return outside;
  if (
    /^(hi|hello|hey|namaste|thanks|thank you|hey there|help|who are you|how are you|what is your name)( queenie)?$/.test(
      q,
    )
  )
    return { text: topics[0][2], source: "/faq", next: suggestions };
  const products = context.products.filter((p) => p.isActive === true);
  const ordinal =
    /^(?:tell me about |show me |what about |how much is |price of )?(?:the )?(first|second|third|1st|2nd|3rd)(?: one| design| item| product)?$/.exec(
      q,
    );
  const index = ordinal
    ? ["first", "second", "third", "1st", "2nd", "3rd"].indexOf(ordinal[1]!) % 3
    : -1;
  if (index >= 0 && !products.some((p) => p.id === context.previous?.[index]))
    return {
      text: "Which design did you mean? Ask by name or show the collection again.",
      source: "/",
      next: suggestions,
    };
  if (/^(show more|more designs|next designs|more options)$/.test(q)) {
    const remaining = context.more?.filter((id) => products.some((p) => p.id === id)) ?? [];
    if (!remaining.length || context.unavailable)
      return {
        text: "Try a new budget or ask for a custom piece.",
        source: "/",
        custom: true,
        next: suggestions,
      };
    return {
      text: "Here are more matching designs.",
      source: "/",
      picks: remaining.slice(0, 3),
      more: remaining.slice(3),
      requestLimit: context.limit,
      next: remaining.length > 3 ? ["Show more", "Custom order"] : suggestions,
    };
  }
  const product =
    products.find((p) => index >= 0 && p.id === context.previous?.[index]) ??
    products
      .filter(
        (p) =>
          (clean(p.name) && (" " + q + " ").includes(" " + clean(p.name) + " ")) ||
          (clean(p.id) && (" " + q + " ").includes(" " + clean(p.id) + " ")),
      )
      .sort((a, b) => b.name.length - a.name.length)[0];
  const category = categories.find(([, pattern]) => pattern.test(q))?.[0];
  const budget = readBudget(question);
  const limit = budget ? (budget.max > 0 ? budget.max : undefined) : context.limit;
  const focus = products.find((p) => p.id === context.focus);
  const selected =
    product ?? (!category && /\b(it|this|that|same|one)\b/.test(q) ? focus : undefined);
  const contextQuery = product
    ? q.replace(clean(product.name), "").replace(clean(product.id), "")
    : q;
  const signal = category
    ? contextQuery.replace(categories.find(([name]) => category === name)![1], "")
    : contextQuery;
  let intent = ordinal ? undefined : match(signal);
  if (budget && ["currency", "hello", "range", "about"].includes(intent?.[0] ?? ""))
    intent = undefined;
  if (
    intent?.[0] === "range" &&
    !/\b(shop|collections?|categories|sell|products?|available|make|range|designs?|order)\b/.test(q)
  )
    return outside;
  if (intent?.[0] === "wrong" && !/\b(wrong|incorrect|different|error|mistake|mismatch)\b/.test(q))
    intent = undefined;
  if (intent?.[0] === "currency" && (product || category || budget)) intent = undefined;
  if (/\b(colou?rs?|shades?)\b/.test(q) && !intent)
    return {
      text: "The product photos show the listed colours. For another shade, share a reference photo and the colours you’d like with the maker.",
      source: "/how-to-order",
      custom: true,
      designId: selected?.id,
      requestLimit: limit,
      ...(selected ? { picks: [selected.id] } : {}),
    };
  if (/\b(what did i order|my purchases|previous orders|order number|past orders)\b/.test(q))
    intent = topics.find((t) => t[0] === "track");
  if (intent?.[0] === "hello" && !/\b(hello|hi|hey|help|queenie|thanks|namaste)\b/.test(q))
    intent = undefined;
  if (
    /\bmake\b/.test(q) &&
    (category || /\b(what|custom|crochet|photo|picture|like me)\b/.test(q)) &&
    !/\b(days|time|when|how long|takes?|quick|rush|ready|cost|price|clean|wash|materials?|yarn|care|order|ship|shipping|delivery)\b/.test(
      q,
    ) &&
    !product &&
    !budget
  ) {
    intent = topics.find(
      (t) =>
        t[0] === (category || /\b(photo|picture|custom|like me)\b/.test(q) ? "custom" : "range"),
    );
  }
  if (
    /\b(gifts?|presents?)\b/.test(q) &&
    !/\b(notes?|message|wrap|wrapping|packaging|packing|box|card|bulk|wedding|return|handwritten|delivery|shipping|custom|pay|coupon)\b/.test(
      q,
    )
  )
    intent = topics.find((t) => t[0] === "catalog");
  // Common overlapping requests should never turn shipping into a stock quote.
  if (/\b(cod|cash on delivery|pay on delivery)\b/.test(q))
    intent = topics.find((t) => t[0] === "cod");
  else if (
    /\b(shipping|ship|deliver|delivery)\b/.test(q) &&
    /\b(us|usa|uk|abroad|canada|international|overseas|worldwide|outside india|australia|england|dubai|europe|nepal|singapore)\b/.test(
      q,
    )
  )
    intent = topics.find((t) => t[0] === "international");
  else if (
    /\b(custom|customise|customize|personalise|personalize|personalised|personalized)\b/.test(q) &&
    !/\b(how long|time|days|cancel|timing|shipping|delivery|refund|bulk|pay|payment|change after)\b/.test(
      q,
    )
  )
    intent = topics.find((t) => t[0] === "custom");
  else if (
    /\b(flowers?|bouquets?)\b/.test(q) &&
    /\b(care|dust|wilt|last|water|everlasting|wash)\b/.test(q)
  )
    intent = topics.find((t) => t[0] === "flowers");
  else if (
    /\b(delivery|shipping|deliver|ship)\b/.test(q) &&
    !/\b(damag\w+|broken|wrong|couriers?|partner|track|tracking|late|delayed|cod|cash)\b/.test(q)
  )
    intent = topics.find((t) => t[0] === "shipping");
  const wantsPrice =
    /\b(price|cost|pricey|cheap|how much|rate|kitne|kitna|rupees|budget|affordable)\b|कीमत|दाम/.test(
      q,
    );
  const wantsSize = /\b(size|measurements?|height|tall|how big|dimensions?|cm|inch)\b/.test(q);
  const shopping = !!(
    budget ||
    category ||
    product ||
    wantsPrice ||
    wantsSize ||
    intent?.[0] === "catalog"
  );
  if (intent && intent[0] !== "catalog" && !(shopping && ["hello", "about"].includes(intent[0]))) {
    const [id, , text, source] = intent;
    const custom = ["custom", "bulk", "changes", "craft", "flowers", "range"].includes(id);
    return {
      text,
      source,
      custom,
      designId: custom ? selected?.id : undefined,
      category,
      requestLimit: custom ? limit : undefined,
      next: custom
        ? ["Delivery time", "Payment options"]
        : id === "shipping"
          ? ["Making time", "Track my order"]
          : suggestions,
    };
  }
  if (!shopping) return outside;
  if (category && !products.some((p) => p.type === category) && !context.unavailable && !budget) {
    const piece = {
      bouquet: "crochet bouquets",
      doll: "crochet dolls",
      keychain: "keychains",
      plushie: "plushies",
      misc: "keepsakes",
    }[category];
    return {
      text:
        "The shop makes " +
        piece +
        " to order. I don’t see one listed right now. Send a photo and your colours for a custom quote.",
      custom: true,
      category,
      source: "/how-to-order",
      next: ["Custom order", "Show designs"],
    };
  }
  if (
    !product &&
    !category &&
    !budget &&
    /\b(price|cost|size) (of|for) (?!a design|this|that|it|the design|a gift|your|all|crochet)/.test(
      q,
    )
  )
    return outside;
  if (!product && !category && !budget && !intent && !context.focus) return outside;
  if (context.unavailable)
    return {
      text: "I can’t check live listings at the moment. Try refreshing the collection, or ask the maker about a custom piece.",
      source: "/contact",
      retry: true,
      custom: true,
    };
  const specific =
    product ??
    (!category && !budget && (wantsPrice || wantsSize || /\b(it|this|that)\b/.test(q))
      ? focus
      : undefined);
  const choices = products.filter(
    (p) =>
      (!specific || p.id === specific.id) &&
      (!category || p.type === category) &&
      withinBudget(p, budget),
  );
  if (!choices.length) {
    const reason = budget ? " " + budget.label : "";
    return {
      text:
        "I couldn’t find a listed design" +
        reason +
        " that matches. You can request a custom piece and ask the maker to confirm a quote.",
      source: "/how-to-order",
      custom: true,
      category,
      requestLimit: limit,
      next: ["Custom order", "Show designs"],
    };
  }
  if (/\b(cheapest|cheap|affordable)\b/.test(q))
    choices.sort(
      (a, b) =>
        parsePriceValue(a.sellingPrice || a.price) - parsePriceValue(b.sellingPrice || b.price),
    );
  else choices.sort((a, b) => Number(!!b.images?.length) - Number(!!a.images?.length));
  const item = choices[0]!;
  const one = choices.length === 1;
  const extra =
    one && !wantsSize && !wantsPrice
      ? (item.tagline || item.description || "").replaceAll("**", "").slice(0, 220)
      : "";
  const text = one
    ? item.name +
      " is listed at " +
      getProductPricing(item).sellingPrice +
      (item.size
        ? ". Its size is " + item.size
        : wantsSize
          ? ". A size isn’t listed, so please ask the maker"
          : "") +
      ". " +
      extra
    : "I found " +
      choices.length +
      " designs" +
      (budget ? " " + budget.label : "") +
      ". " +
      (choices.length > 3 ? "Here are three to start with." : "");
  return {
    text: text.trim(),
    source: "/",
    picks: choices.slice(0, 3).map((p) => p.id),
    more: choices.slice(3).map((p) => p.id),
    requestLimit: budget || ordinal || (specific && !product) ? limit : undefined,
    next: one
      ? ["Can I customise it?", "Delivery time", "Care instructions"]
      : [...(choices.length > 3 ? ["Show more"] : []), "Custom order", "Gift wrapping"],
  };
}
