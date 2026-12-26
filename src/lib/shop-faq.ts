export const shopFAQ = {
  custom: {
    question: "How do I place a custom order?",
    answer:
      "Send me a message on Instagram or email with your reference photo and details. We'll confirm the design, size, colours and price before I start making it.",
  },
  timing: {
    question: "How long does each order take?",
    answer:
      "Most custom pieces take 1–2 weeks depending on complexity and my current queue. Rush orders may be possible — just ask.",
  },
  range: {
    question: "What can you make?",
    answer:
      "I make custom crochet dolls, character plushies, animals and crochet flowers. If you can send a reference photo, I can usually recreate it in yarn.",
  },
  delivery: {
    question: "Do you ship nationwide?",
    answer:
      "Yes, I ship across India. Check the delivery details at checkout or ask me about shipping when you request a custom piece.",
  },
  payment: {
    question: "What payment methods do you accept?",
    answer:
      "For shop orders, check the payment options at checkout. For custom requests, I’ll confirm the price and payment details with you directly.",
  },
  changes: {
    question: "Can I request changes after seeing progress photos?",
    answer:
      "Small adjustments are usually possible during the early stages. Major changes after work has begun may incur an extra fee.",
  },
  flowers: {
    question: "Are the flowers really everlasting?",
    answer:
      "Crochet flowers won't wilt or need water. Keep them dusted and out of direct sunlight and they'll stay beautiful for years.",
  },
  bulk: {
    question: "Do you offer bulk or event orders?",
    answer:
      "Yes — weddings, birthdays, giveaways and event bouquets are welcome. Bulk pricing is available for larger orders.",
  },
} as const;

export const FAQS = Object.values(shopFAQ);
