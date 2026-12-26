export interface CartItem {
  id: string;
  name: string;
  price: string;
  numericPrice: number;
  image: string;
  quantity: number;
  note?: string | undefined;
}

const CART_STORAGE_KEY = "inventive_queen_cart_v1";

export function parsePrice(priceStr: string): number {
  const match = String(priceStr || "")
    .trim()
    .match(/^(?:₹|INR|Rs\.?)?\s*(\d[\d,]*(?:\.\d{1,2})?)$/i);
  if (!match) return 0;
  const amount = Number(match[1]!.replace(/,/g, ""));
  return Number.isFinite(amount) ? amount : 0;
}

export function getCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    const rows = raw ? JSON.parse(raw) : [];
    return Array.isArray(rows)
      ? rows.filter(
          (item) =>
            item &&
            typeof item.id === "string" &&
            typeof item.name === "string" &&
            Number.isFinite(item.numericPrice) &&
            item.numericPrice >= 0 &&
            Number.isInteger(item.quantity) &&
            item.quantity > 0 &&
            (item.note == null || typeof item.note === "string"),
        )
      : [];
  } catch {
    return [];
  }
}

export function saveCart(items: CartItem[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    window.dispatchEvent(new Event("cart-updated"));
  } catch {
    console.error("Failed to save cart");
  }
}

type Line = Pick<CartItem, "id" | "note">;
export function lineKey(item: Line) {
  return JSON.stringify([item.id, item.note?.trim() || ""]);
}

export function addToCart(item: Omit<CartItem, "quantity">, quantity = 1): void {
  if (!Number.isInteger(quantity) || quantity < 1) return;
  const cart = getCart();
  const existing = cart.find((i) => lineKey(i) === lineKey(item));
  if (existing) {
    Object.assign(existing, item, { quantity: Math.min(99, existing.quantity + quantity) });
  } else {
    cart.push({ ...item, quantity: Math.min(99, quantity) });
  }
  saveCart(cart);
}

export function updateCartQuantity(line: Line, quantity: number): void {
  if (quantity <= 0) return removeFromCart(line);
  const cart = getCart();
  const item = cart.find((i) => lineKey(i) === lineKey(line));
  if (item && Number.isInteger(quantity)) {
    item.quantity = Math.min(99, quantity);
    saveCart(cart);
  }
}

export function removeFromCart(line: Line): void {
  saveCart(getCart().filter((i) => lineKey(i) !== lineKey(line)));
}

export function clearCart(): void {
  saveCart([]);
}

export function getCartCount(): number {
  return getCart().reduce((sum, item) => sum + item.quantity, 0);
}

export function getCartTotal(): number {
  return getCart().reduce((sum, item) => sum + item.numericPrice * item.quantity, 0);
}
