import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Crown,
  Lock,
  Minus,
  Package,
  Phone,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
  Truck,
  User as UserIcon,
  X,
} from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import {
  clearCart,
  getCart,
  lineKey,
  parsePrice,
  removeFromCart,
  updateCartQuantity,
  type CartItem,
} from "@/lib/cart";
import { useCheckoutStatus } from "@/lib/checkout-status";
import { useProducts } from "@/lib/cms-products";
import { RequestMessage } from "@/components/site/RequestMessage";
import queenie from "@/assets/queenie.webp";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { useCoupons, type Coupon } from "@/lib/cms-coupons";
import { sanitizeText, validatePhone, validatePincode } from "@/lib/security";

export const Route = createFileRoute("/checkout")({
  component: CheckoutPage,
  head: () => ({
    meta: [
      { title: "Basket & checkout — Inventive Queen" },
      {
        name: "description",
        content: "Secure checkout for handmade crochet dolls, plushies and everlasting bouquets.",
      },
    ],
  }),
});

interface RazorpaySuccessResponse {
  razorpay_payment_id: string;
  razorpay_order_id?: string;
  razorpay_signature?: string;
}

interface RazorpayFailedResponse {
  error?: {
    code?: string;
    description?: string;
    source?: string;
    step?: string;
    reason?: string;
  };
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, callback: (res: RazorpayFailedResponse) => void) => void;
}

interface RazorpayConstructor {
  new (options: Record<string, unknown>): RazorpayInstance;
}

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve(false);
      return;
    }
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    const timer = window.setTimeout(() => resolve(false), 15000);
    script.onload = () => {
      window.clearTimeout(timer);
      resolve(true);
    };
    script.onerror = () => {
      window.clearTimeout(timer);
      resolve(false);
    };
    document.body.appendChild(script);
  });
}

function CheckoutPage() {
  const navigate = useNavigate();
  const { user, profile, loading: authLoading } = useAuth();

  const { available, check } = useCheckoutStatus();
  const { products, loading, error, refreshProducts } = useProducts();
  const [reviewing, setReviewing] = useState("");
  const [snapshot, setCart] = useState<CartItem[]>([]);
  const cart = snapshot.map((item) => {
    const product = products.find((p) => p.id === item.id);
    if (!product) return item;
    const price = product.sellingPrice || product.price;
    return {
      ...item,
      name: product.name,
      price,
      numericPrice: parsePrice(price),
      image: product.images[0] || item.image,
    };
  });
  const knownPrices =
    !error &&
    !loading &&
    cart.every((i) => i.numericPrice > 0 && products.some((p) => p.id === i.id));
  const ready = knownPrices && available === true;
  const cartTotal = cart.reduce((sum, i) => sum + i.numericPrice * i.quantity, 0);
  const quote = [
    "Hello Inventive Queen! Could you confirm the price and timing for these designs?",
    ...cart.map((i) => i.quantity + " × " + i.name + (i.note ? " — " + i.note : "")),
  ].join("\n");

  // Address form fields
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [streetAddress, setStreetAddress] = useState("");
  const [cityState, setCityState] = useState("");
  const [pincode, setPincode] = useState("");
  const [giftNote, setGiftNote] = useState("");

  // In-line Auth states if not logged in
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authFullName, setAuthFullName] = useState("");
  const [authPhone, setAuthPhone] = useState("");
  const [authLoadingState, setAuthLoadingState] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Payment processing
  const [paying, setPaying] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  // Coupon CMS states
  const { validateAndApply } = useCoupons();
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [couponMessage, setCouponMessage] = useState<string | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);

  const payableTotal = Math.max(0, cartTotal - discountAmount);

  // Recalculate coupon discount if cart items change
  useEffect(() => {
    if (appliedCoupon) {
      const result = validateAndApply(appliedCoupon.code, cartTotal);
      if (result.valid) {
        setDiscountAmount(result.discountAmount);
      } else {
        setAppliedCoupon(null);
        setDiscountAmount(0);
        setCouponError(`Coupon removed: ${result.message}`);
      }
    }
  }, [cartTotal, appliedCoupon, validateAndApply]);

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    setCouponError(null);
    setCouponMessage(null);
    if (!couponInput.trim()) return;

    const result = validateAndApply(couponInput, cartTotal);
    if (result.valid && result.coupon) {
      setAppliedCoupon(result.coupon);
      setDiscountAmount(result.discountAmount);
      setCouponMessage(result.message);
      setCouponInput("");
    } else {
      setCouponError(result.message);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setDiscountAmount(0);
    setCouponMessage(null);
    setCouponError(null);
  };

  useEffect(() => {
    const refresh = () => setCart(getCart());
    refresh();
    window.addEventListener("cart-updated", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("cart-updated", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  // Pre-fill customer details and saved address vault from profile when logged in
  useEffect(() => {
    if (profile) {
      setCustomerName((prev: string) => prev || profile.full_name || "");
      setPhone((prev: string) => prev || profile.phone || "");
    }
    if (user?.user_metadata) {
      const meta = user.user_metadata;
      if (meta["street"]) setStreetAddress((prev: string) => prev || (meta["street"] as string));
      if (meta["city"]) {
        const cityStr = meta["state"]
          ? `${meta["city"]}, ${meta["state"]}`
          : (meta["city"] as string);
        setCityState((prev: string) => prev || cityStr);
      }
      if (meta["pincode"]) setPincode((prev: string) => prev || (meta["pincode"] as string));
      if (meta["gift_note_pref"])
        setGiftNote((prev: string) => prev || (meta["gift_note_pref"] as string));
    }
  }, [profile, user]);

  // Handle in-line login/registration
  const handleInlineAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoadingState(true);

    try {
      if (authMode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({
          email: authEmail,
          password: authPassword,
        });
        if (error) throw error;
      } else {
        if (!authFullName.trim()) throw new Error("Please provide your full name.");
        if (!authPhone.trim() || authPhone.replace(/[^\d]/g, "").length < 10) {
          throw new Error("Please enter a valid 10-digit mobile number.");
        }

        const origin =
          typeof window !== "undefined" && window.location.origin
            ? window.location.origin
            : "https://inventivequeen.vercel.app";

        const { data, error } = await supabase.auth.signUp({
          email: authEmail,
          password: authPassword,
          options: {
            data: { full_name: authFullName, phone: authPhone },
            emailRedirectTo: `${origin}/checkout?verified=true`,
          },
        });
        if (error) throw error;

        if (data.user) {
          await supabase.from("profiles").upsert({
            id: data.user.id,
            email: authEmail,
            full_name: authFullName,
            phone: authPhone,
          });
        }
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Authentication failed. Please check credentials.";
      setAuthError(msg);
    } finally {
      setAuthLoadingState(false);
    }
  };

  // Razorpay Checkout flow
  const handleProceedToPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setPaymentError(null);

    if (!user) {
      setPaymentError("You must be logged in to complete your royal order.");
      return;
    }

    if (cart.length === 0) {
      setPaymentError("Your basket is empty. Please add items to checkout.");
      return;
    }

    const safeCustomerName = sanitizeText(customerName, 100);
    if (!safeCustomerName) {
      setPaymentError("Please provide your full delivery name.");
      return;
    }

    const cleanPhone = phone.replace(/[^\d]/g, "");
    if (cleanPhone.length !== 10 || !validatePhone(cleanPhone)) {
      setPaymentError("Please enter a valid 10-digit mobile phone number for delivery updates.");
      return;
    }

    const safeStreet = sanitizeText(streetAddress, 250);
    const safeCity = sanitizeText(cityState, 100);
    if (!safeStreet || !safeCity) {
      setPaymentError("Please enter your complete street address and City/State.");
      return;
    }

    const cleanPincode = pincode.replace(/[^\d]/g, "");
    if (!validatePincode(cleanPincode)) {
      setPaymentError("Please enter a valid 6-digit delivery pincode.");
      return;
    }

    const safeGiftNote = sanitizeText(giftNote, 500);

    if (!ready || paying || reviewing) return;
    setPaying(true);
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error("Please sign in again.");
      if (!(await loadRazorpayScript()) || !window.Razorpay)
        throw new Error("Razorpay didn’t load. Check your connection and try again.");
      const headers = { "Content-Type": "application/json", Authorization: "Bearer " + token };
      const response = await fetch("/api/create-razorpay-order", {
        signal: AbortSignal.timeout(30000),
        method: "POST",
        headers,
        body: JSON.stringify({
          name: safeCustomerName,
          phone: cleanPhone,
          address: safeStreet + ", " + safeCity,
          pincode: cleanPincode,
          gift: safeGiftNote,
          coupon: appliedCoupon?.code,
          items: cart.map(({ id, quantity, note }) => ({ id, quantity, note })),
          amount: Math.round(payableTotal * 100),
        }),
      });
      const order = await response.json();
      if (
        !response.ok ||
        !order.id ||
        !order.order_id ||
        !order.key ||
        order.currency !== "INR" ||
        order.amount !== Math.round(payableTotal * 100)
      ) {
        if (response.status === 409) void refreshProducts();
        if (response.status === 503) check();
        throw new Error(order.error || "Can’t open checkout right now. Your basket is saved.");
      }
      let returned = false;
      const payment = new window.Razorpay({
        key: order.key,
        order_id: order.order_id,
        amount: order.amount,
        currency: order.currency,
        name: "Inventive Queen",
        description: "Order " + order.order_number,
        image: window.location.origin + "/favicon.png",
        prefill: { name: safeCustomerName, email: user.email || "", contact: cleanPhone },
        theme: { color: "#7843a3" },
        modal: {
          ondismiss: () => {
            if (returned) return;
            setPaying(false);
            setPaymentError(
              "Checkout closed. Your basket is saved. If you paid, check My orders before trying again.",
            );
          },
        },
        handler: async (result: RazorpaySuccessResponse) => {
          if (returned) return;
          returned = true;
          setReviewing(order.order_number);
          try {
            if (result.razorpay_order_id !== order.order_id || !result.razorpay_signature) return;
            const verify = () =>
              fetch("/api/verify-payment", {
                signal: AbortSignal.timeout(20000),
                method: "POST",
                headers,
                body: JSON.stringify({
                  order_id: order.id,
                  razorpay_order_id: result.razorpay_order_id,
                  razorpay_signature: result.razorpay_signature,
                  razorpay_payment_id: result.razorpay_payment_id,
                }),
              });
            let verified = await verify();
            // Capture can finish just after the Checkout callback. Recheck the same payment only.
            for (const wait of [1500, 3500]) {
              if (verified.status !== 409) break;
              await new Promise((resolve) => setTimeout(resolve, wait));
              verified = await verify();
            }
            const receipt = verified.ok && (await verified.json());
            if (
              receipt?.verified !== true ||
              receipt?.db_updated !== true ||
              receipt?.success !== true
            )
              return;
            if (JSON.stringify(getCart()) === JSON.stringify(snapshot)) clearCart();
            void navigate({
              to: "/success",
              search: { orderId: order.id, orderNumber: order.order_number },
            });
          } catch {
            // Leave the basket and order reference visible for reconciliation.
          } finally {
            setPaying(false);
          }
        },
      });
      payment.on("payment.failed", () => {
        if (!returned) setPaymentError("Payment didn’t finish. Check your orders before retrying.");
      });
      payment.open();
    } catch (err) {
      setPaying(false);
      setPaymentError(
        err instanceof Error && !(err instanceof SyntaxError)
          ? err.message
          : "Couldn’t open checkout. Your basket is saved.",
      );
    }
  };

  return (
    <SiteLayout>
      <div className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
        <div className="flex items-center justify-between border-b border-white/60 pb-6 mb-8">
          <div>
            <span className="liquid-glass inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold text-lilac-deep">
              <Sparkles className="size-3" /> Inventive Queen
            </span>
            <h1 className="sheen-text mt-2 font-display text-3xl sm:text-4xl font-extrabold text-lilac-deep">
              Your basket
            </h1>
          </div>

          <Link
            to="/dolls"
            className="clay hidden sm:inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold text-lilac-deep hover:bg-white/40"
          >
            <ArrowLeft className="size-3.5" /> Continue Shopping
          </Link>
        </div>

        {/* Empty basket warning */}
        {cart.length === 0 ? (
          <div className="liquid-glass mx-auto max-w-lg rounded-3xl p-8 sm:p-12 text-center my-12">
            <div className="inline-flex size-16 items-center justify-center rounded-2xl bg-lilac/30 text-lilac-deep mb-4">
              <ShoppingBag className="size-8" />
            </div>
            <h2 className="font-display text-2xl font-bold text-lilac-deep">
              Your Basket is Empty
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Explore our handmade amigurumi dolls, plushies and everlasting flowers to add to your
              order.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                to="/dolls"
                className="clay-primary liquid-btn rounded-full px-6 py-3 text-sm font-bold shadow-md"
              >
                Browse Dolls
              </Link>
              <Link
                to="/flowers"
                className="clay rounded-full px-6 py-3 text-sm font-bold text-lilac-deep hover:bg-white/40"
              >
                Browse Flowers
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-12">
            {/* Left side: Step 1 (Auth) + Step 2 (Shipping Form) */}
            <div className="lg:col-span-7 space-y-8 min-w-0">
              {reviewing ? (
                <div role="status" className="basket-help frost">
                  <h2>Checking your payment</h2>
                  <p>
                    Order <strong>{reviewing}</strong>
                  </p>
                  <p>
                    {paying
                      ? "Waiting for confirmation…"
                      : "Your payment hasn’t been confirmed yet. Please check My orders or contact us with the order number before paying again."}
                  </p>
                  <div className="flex gap-2 flex-wrap">
                    <Link to="/orders" className="pill violet">
                      My orders
                    </Link>
                    <Link to="/contact" className="pill frost">
                      Contact us
                    </Link>
                  </div>
                </div>
              ) : !ready ? (
                <div className="basket-help frost">
                  <img className="basket-mascot" alt="" src={queenie} />
                  {(loading && available !== false) || available === null ? (
                    <p role="status">Checking prices and payment availability…</p>
                  ) : (
                    <>
                      <h2>Request a quote</h2>
                      <p>
                        {!knownPrices
                          ? "We can’t confirm every price in your basket."
                          : "Online payment is currently unavailable."}{" "}
                        Ask me about these designs directly. Your basket stays saved on this device.
                      </p>
                      <RequestMessage message={quote} />
                      <button
                        type="button"
                        className="text-link"
                        onClick={() => {
                          check();
                          void refreshProducts();
                        }}
                      >
                        Check availability again
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <>
                  {/* ─────── STEP 1: AUTHENTICATION GATE ─────── */}
                  <div className="liquid-glass relative overflow-hidden rounded-3xl p-6 sm:p-8 shadow-xl border border-white/60">
                    <div className="flex items-center gap-3 mb-4">
                      <span
                        className={`flex size-8 items-center justify-center rounded-full text-sm font-black shadow-sm ${
                          user ? "bg-emerald-500 text-white" : "bg-lilac-deep text-white"
                        }`}
                      >
                        {user ? <CheckCircle2 className="size-5" /> : "1"}
                      </span>
                      <div>
                        <h2 className="font-display text-xl font-bold text-lilac-deep">
                          {user ? "Signed in" : "Sign in or create an account"}
                        </h2>
                        <p className="text-xs text-muted-foreground">
                          {user
                            ? `Logged in as ${user.email}`
                            : "Before placing your order, please log in or create an account"}
                        </p>
                      </div>
                    </div>

                    {!user && (
                      <div className="mt-4 border-t border-white/50 pt-5">
                        {/* Inline Tab Toggle */}
                        <div className="flex rounded-full bg-white/60 p-1 border border-white/70 mb-4 max-w-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setAuthMode("signin");
                              setAuthError(null);
                            }}
                            className={`flex-1 rounded-full py-1.5 text-xs font-bold transition-all ${
                              authMode === "signin"
                                ? "bg-white text-lilac-deep shadow-sm"
                                : "text-muted-foreground"
                            }`}
                          >
                            Sign In
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setAuthMode("signup");
                              setAuthError(null);
                            }}
                            className={`flex-1 rounded-full py-1.5 text-xs font-bold transition-all ${
                              authMode === "signup"
                                ? "bg-white text-lilac-deep shadow-sm"
                                : "text-muted-foreground"
                            }`}
                          >
                            New Account
                          </button>
                        </div>

                        {authError && (
                          <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
                            {authError}
                          </div>
                        )}

                        <form onSubmit={handleInlineAuth} className="space-y-3">
                          {authMode === "signup" && (
                            <div className="grid gap-3 sm:grid-cols-2">
                              <div>
                                <label
                                  htmlFor="checkout-authFullName"
                                  className="block text-xs font-bold text-foreground mb-1"
                                >
                                  Full Name
                                </label>
                                <input
                                  id="checkout-authFullName"
                                  type="text"
                                  required
                                  placeholder="Your full name"
                                  value={authFullName}
                                  onChange={(e) => setAuthFullName(e.target.value)}
                                  className="w-full rounded-xl border border-white/80 bg-white/80 px-3 py-2 text-sm text-foreground outline-none focus:border-lilac-deep"
                                />
                              </div>
                              <div>
                                <label
                                  htmlFor="checkout-authPhone"
                                  className="block text-xs font-bold text-foreground mb-1"
                                >
                                  Mobile Phone
                                </label>
                                <input
                                  id="checkout-authPhone"
                                  type="tel"
                                  required
                                  maxLength={10}
                                  placeholder="10-digit number"
                                  value={authPhone}
                                  onChange={(e) =>
                                    setAuthPhone(e.target.value.replace(/[^\d]/g, ""))
                                  }
                                  className="w-full rounded-xl border border-white/80 bg-white/80 px-3 py-2 text-sm text-foreground outline-none focus:border-lilac-deep"
                                />
                              </div>
                            </div>
                          )}

                          <div className="grid gap-3 sm:grid-cols-2">
                            <div>
                              <label
                                htmlFor="checkout-authEmail"
                                className="block text-xs font-bold text-foreground mb-1"
                              >
                                Email
                              </label>
                              <input
                                id="checkout-authEmail"
                                type="email"
                                required
                                placeholder="your@email.com"
                                value={authEmail}
                                onChange={(e) => setAuthEmail(e.target.value)}
                                className="w-full rounded-xl border border-white/80 bg-white/80 px-3 py-2 text-sm text-foreground outline-none focus:border-lilac-deep"
                              />
                            </div>
                            <div>
                              <label
                                htmlFor="checkout-authPassword"
                                className="block text-xs font-bold text-foreground mb-1"
                              >
                                Password
                              </label>
                              <input
                                id="checkout-authPassword"
                                type="password"
                                required
                                minLength={6}
                                placeholder="Password"
                                value={authPassword}
                                onChange={(e) => setAuthPassword(e.target.value)}
                                className="w-full rounded-xl border border-white/80 bg-white/80 px-3 py-2 text-sm text-foreground outline-none focus:border-lilac-deep"
                              />
                            </div>
                          </div>

                          <button
                            type="submit"
                            disabled={authLoadingState}
                            className="clay-primary liquid-btn mt-2 w-full rounded-xl py-2.5 text-xs sm:text-sm font-bold shadow-md hover:scale-101 active:scale-99 disabled:opacity-50"
                          >
                            {authLoadingState
                              ? "Authenticating..."
                              : authMode === "signin"
                                ? "Sign In & Continue Order"
                                : "Create Account & Continue"}
                          </button>
                        </form>
                      </div>
                    )}
                  </div>

                  {/* ─────── STEP 2: DELIVERY INFORMATION ─────── */}
                  <div
                    className={`liquid-glass relative overflow-hidden rounded-3xl p-6 sm:p-8 shadow-xl border border-white/60 transition-opacity ${
                      !user ? "opacity-60 pointer-events-none" : "opacity-100"
                    }`}
                  >
                    <div className="flex items-center gap-3 mb-5">
                      <span className="flex size-8 items-center justify-center rounded-full bg-lilac-deep text-white text-sm font-black shadow-sm">
                        2
                      </span>
                      <div>
                        <h2 className="font-display text-xl font-bold text-lilac-deep">
                          Delivery Address &amp; Contact Info
                        </h2>
                        <p className="text-xs text-muted-foreground">
                          All parcel updates and tracking details will be sent here
                        </p>
                      </div>
                    </div>

                    <form
                      id="checkout-form"
                      onSubmit={handleProceedToPayment}
                      className="space-y-4"
                    >
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="checkout-customerName"
                            className="block text-xs font-bold text-foreground mb-1"
                          >
                            Full Recipient Name *
                          </label>
                          <input
                            id="checkout-customerName"
                            type="text"
                            required
                            placeholder="e.g. Alishba Khan"
                            value={customerName}
                            onChange={(e) => setCustomerName(e.target.value)}
                            className="w-full rounded-xl border border-white/80 bg-white/80 px-3.5 py-2.5 text-sm outline-none focus:border-lilac-deep focus:ring-2 focus:ring-lilac-deep/20"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="checkout-phone"
                            className="block text-xs font-bold text-foreground mb-1"
                          >
                            10-Digit Mobile Phone *
                          </label>
                          <input
                            id="checkout-phone"
                            type="tel"
                            required
                            maxLength={10}
                            placeholder="e.g. 9876543210"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value.replace(/[^\d]/g, ""))}
                            className="w-full rounded-xl border border-white/80 bg-white/80 px-3.5 py-2.5 text-sm outline-none focus:border-lilac-deep focus:ring-2 focus:ring-lilac-deep/20"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="checkout-street"
                          className="block text-xs font-bold text-foreground mb-1"
                        >
                          House / Flat, Building &amp; Street Address *
                        </label>
                        <textarea
                          id="checkout-street"
                          required
                          rows={2}
                          placeholder="e.g. Flat 402, Rose Villa, 12th Cross Road"
                          value={streetAddress}
                          onChange={(e) => setStreetAddress(e.target.value)}
                          className="w-full rounded-xl border border-white/80 bg-white/80 px-3.5 py-2.5 text-sm outline-none focus:border-lilac-deep focus:ring-2 focus:ring-lilac-deep/20"
                        />
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="checkout-cityState"
                            className="block text-xs font-bold text-foreground mb-1"
                          >
                            City &amp; State *
                          </label>
                          <input
                            id="checkout-cityState"
                            type="text"
                            required
                            placeholder="e.g. Mumbai, Maharashtra"
                            value={cityState}
                            onChange={(e) => setCityState(e.target.value)}
                            className="w-full rounded-xl border border-white/80 bg-white/80 px-3.5 py-2.5 text-sm outline-none focus:border-lilac-deep focus:ring-2 focus:ring-lilac-deep/20"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="checkout-pincode"
                            className="block text-xs font-bold text-foreground mb-1"
                          >
                            Postal Pincode * (6 Digits)
                          </label>
                          <input
                            id="checkout-pincode"
                            type="text"
                            required
                            maxLength={6}
                            placeholder="e.g. 400001"
                            value={pincode}
                            onChange={(e) => setPincode(e.target.value.replace(/[^\d]/g, ""))}
                            className="w-full rounded-xl border border-white/80 bg-white/80 px-3.5 py-2.5 text-sm outline-none focus:border-lilac-deep focus:ring-2 focus:ring-lilac-deep/20"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="checkout-giftNote"
                          className="text-xs font-bold text-foreground mb-1 flex items-center gap-1.5"
                        >
                          <Crown className="size-3.5 text-amber-600" />
                          <span>Gift note (optional)</span>
                        </label>
                        <input
                          id="checkout-giftNote"
                          type="text"
                          placeholder="Add a personal message"
                          maxLength={500}
                          value={giftNote}
                          onChange={(e) => setGiftNote(e.target.value)}
                          className="w-full rounded-xl border border-white/80 bg-white/80 px-3.5 py-2.5 text-sm outline-none focus:border-lilac-deep focus:ring-2 focus:ring-lilac-deep/20"
                        />
                      </div>
                    </form>
                  </div>
                </>
              )}
            </div>

            {/* Right side: Basket Items + Payment Box */}
            <div
              className={
                "basket-panel lg:col-span-5 space-y-6 min-w-0 " +
                (!ready && !reviewing ? "max-lg:order-first" : "")
              }
            >
              {/* Items Card */}
              <div className="liquid-glass rounded-3xl p-6 shadow-xl border border-white/60">
                <div className="flex items-center justify-between pb-4 border-b border-white/50">
                  <h3 className="font-display text-lg font-bold text-lilac-deep">
                    Items ({cart.reduce((sum, i) => sum + i.quantity, 0)})
                  </h3>
                  <Link to="/" hash="collections" className="text-link text-sm">
                    Browse more
                  </Link>
                </div>

                <div className="mt-4 divide-y divide-white/40 max-h-80 overflow-y-auto pr-1">
                  {cart.map((item) => (
                    <div key={lineKey(item)} className="basket-row py-3.5 flex items-center gap-3">
                      <img
                        src={item.image}
                        alt={item.name}
                        className="size-14 rounded-xl object-cover shadow-sm flex-shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <h4 className="font-display text-sm font-bold text-lilac-deep">
                          {item.name}
                        </h4>
                        {item.note && <p className="basket-note">{item.note}</p>}
                        {knownPrices && item.quantity > 1 && (
                          <p className="text-xs text-muted-foreground">
                            ₹{item.numericPrice.toLocaleString("en-IN")} each
                          </p>
                        )}

                        <div className="flex items-center gap-2 mt-1.5">
                          <div className="inline-flex items-center rounded-lg bg-white/80 border border-white/80 shadow-inner">
                            <button
                              type="button"
                              onClick={() => updateCartQuantity(item, item.quantity - 1)}
                              className="p-1 hover:text-lilac-deep"
                              title="Decrease"
                              disabled={paying}
                            >
                              <Minus className="size-3" />
                            </button>
                            <span className="px-2 text-xs font-bold">{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => updateCartQuantity(item, item.quantity + 1)}
                              className="p-1 hover:text-lilac-deep"
                              title="Increase"
                              disabled={paying || item.quantity >= 99}
                            >
                              <Plus className="size-3" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => removeFromCart(item)}
                            className="text-muted-foreground hover:text-rose-600 p-1"
                            title="Remove"
                            disabled={paying}
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="text-sm font-black text-lilac-deep">
                          {knownPrices
                            ? "₹" + (item.numericPrice * item.quantity).toLocaleString("en-IN")
                            : "× " + item.quantity}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {knownPrices && !ready && (
                  <p className="mt-4 border-t pt-4 font-bold">
                    Subtotal · ₹{cartTotal.toLocaleString("en-IN")}
                  </p>
                )}
                {ready && !reviewing && (
                  <>
                    {/* Coupon Code Input */}
                    <div className="mt-4 pt-4 border-t border-white/50">
                      {appliedCoupon ? (
                        <div className="flex items-center justify-between rounded-2xl bg-emerald-50 border border-emerald-200 p-2.5 text-xs text-emerald-800">
                          <div className="flex items-center gap-2">
                            <Tag className="size-3.5 text-emerald-600" />
                            <div>
                              <span className="font-mono font-bold">{appliedCoupon.code}</span>{" "}
                              applied
                              <p className="text-[10px] text-emerald-700">
                                You save ₹{discountAmount.toLocaleString("en-IN")}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={handleRemoveCoupon}
                            className="text-emerald-700 hover:text-emerald-900 p-1"
                            title="Remove coupon"
                          >
                            <X className="size-4" />
                          </button>
                        </div>
                      ) : (
                        <form onSubmit={handleApplyCoupon} className="flex gap-2">
                          <div className="relative flex-1">
                            <Tag className="absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
                            <input
                              type="text"
                              placeholder="Promo code (e.g. ROYAL10)"
                              value={couponInput}
                              onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                              className="w-full rounded-xl border border-white/80 bg-white/80 pl-8 pr-2 py-1.5 text-xs font-mono font-bold uppercase outline-none focus:border-lilac-deep"
                            />
                          </div>
                          <button
                            type="submit"
                            className="clay rounded-xl px-3 py-1.5 text-xs font-bold text-lilac-deep hover:bg-white/60 shadow-sm"
                          >
                            Apply
                          </button>
                        </form>
                      )}
                      {couponMessage && (
                        <p className="text-[11px] text-emerald-700 mt-1 font-semibold">
                          {couponMessage}
                        </p>
                      )}
                      {couponError && (
                        <p className="text-[11px] text-rose-600 mt-1 font-semibold">
                          {couponError}
                        </p>
                      )}
                    </div>

                    {/* Price Breakdown */}
                    <div className="mt-4 border-t border-white/50 pt-4 space-y-2 text-sm">
                      <div className="flex justify-between text-muted-foreground">
                        <span>Subtotal</span>
                        <span>₹{cartTotal.toLocaleString("en-IN")}</span>
                      </div>
                      {discountAmount > 0 && (
                        <div className="flex justify-between text-emerald-700 font-semibold">
                          <span>Promo Discount ({appliedCoupon?.code})</span>
                          <span>-₹{discountAmount.toLocaleString("en-IN")}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-muted-foreground">
                        <span>Delivery</span>
                        <span className="font-bold text-emerald-600">FREE</span>
                      </div>
                      <div className="flex justify-between text-base font-extrabold text-foreground pt-2 border-t border-white/50">
                        <span>Grand Total</span>
                        <span className="text-xl text-lilac-deep">
                          ₹{payableTotal.toLocaleString("en-IN")}
                        </span>
                      </div>
                    </div>

                    {/* Error Banner */}
                    {paymentError && (
                      <div
                        role="alert"
                        className="mt-4 rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 space-y-1.5"
                      >
                        <p>{paymentError}</p>
                        <Link
                          to="/payment-failed"
                          search={{ reason: paymentError }}
                          className="inline-flex items-center gap-1 font-bold text-rose-900 underline hover:text-rose-950"
                        >
                          Payment troubleshooting &amp; refund info →
                        </Link>
                      </div>
                    )}

                    {/* Razorpay Button */}
                    <div className="mt-6">
                      <button
                        type="submit"
                        form="checkout-form"
                        disabled={paying || !user || !ready || cart.length === 0}
                        className="clay-primary liquid-btn w-full rounded-2xl py-4 text-sm font-bold shadow-xl transition-all hover:scale-102 active:scale-98 disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        <ShieldCheck className="size-5" />
                        {paying
                          ? "Opening Razorpay..."
                          : `Pay with Razorpay · ₹${payableTotal.toLocaleString("en-IN")}`}
                      </button>

                      <div className="mt-3 flex items-center justify-center gap-4 text-[11px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Lock className="size-3 text-emerald-600" /> Razorpay checkout
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Truck className="size-3 text-primary" /> Order updates
                        </span>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </SiteLayout>
  );
}
