import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { sanitizeText, validatePincode } from "../lib/security.ts";
import { readJson, apiError } from "./http.ts";
import { verifyRazorpaySignature } from "./payment-signature.ts";
import { limitAccount } from "./rate-limiter.ts";
import { parsePrice } from "../lib/cart.ts";

const textField = (limit: number) =>
  z
    .string()
    .trim()
    .max(limit)
    .transform((s) => sanitizeText(s, limit));
const required = (limit: number) => textField(limit).refine(Boolean);
const checkoutInput = z.object({
  name: required(100),
  phone: z.string().regex(/^[6-9]\d{9}$/),
  address: required(360),
  pincode: z
    .string()
    .regex(/^\d{6}$/)
    .refine(validatePincode),
  gift: textField(500).optional(),
  coupon: z.string().trim().max(64).toUpperCase().optional(),
  items: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(160),
        quantity: z.number().int().min(1).max(99),
        note: textField(500).optional(),
      }),
    )
    .min(1)
    .max(100),
  amount: z.number().int().min(100).max(10_000_000),
});
const paymentInput = z.object({
  order_id: z.string().uuid(),
  razorpay_order_id: z.string().regex(/^order_[a-zA-Z0-9]{1,64}$/),
  razorpay_payment_id: z.string().regex(/^pay_[a-zA-Z0-9]{1,64}$/),
  razorpay_signature: z.string().regex(/^[a-fA-F0-9]{64}$/),
});

function response(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}
const fail = (error: string, status: number) => response({ error }, status);
const unavailable = () => fail("Online payment is unavailable. Your basket is saved.", 503);

function configuration(env: unknown) {
  function read(name: string): string {
    const value =
      (env as Record<string, unknown> | undefined)?.[name] ??
      (typeof process !== "undefined" ? process.env[name] : undefined);
    return typeof value === "string" ? value.trim() : "";
  }
  const url = read("VITE_SUPABASE_URL") || read("SUPABASE_URL");
  const service = read("SUPABASE_SECRET_KEY") || read("SUPABASE_SERVICE_ROLE_KEY");
  const key = read("RAZORPAY_KEY_ID") || read("VITE_RAZORPAY_KEY_ID");
  const secret = read("RAZORPAY_KEY_SECRET");
  if (!url.startsWith("https://") || !service || !key || !secret) return null;
  const db = createClient(url, service, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(9000) }),
    },
  });
  return { db, key, secret };
}
type Config = NonNullable<ReturnType<typeof configuration>>;

async function isReady({ db }: Config) {
  const [schema, store] = await Promise.all([
    db.from("orders").select("razorpay_order_id").limit(0),
    db.from("site_settings").select("settings").eq("id", "global").maybeSingle(),
  ]);
  return !schema.error && !store.error && store.data?.settings?.isStoreOpen !== false;
}

export async function checkoutStatus(env?: unknown) {
  try {
    const config = configuration(env);
    return response({ available: !!config && (await isReady(config)) });
  } catch {
    return response({ available: false });
  }
}

async function gateway(config: Config, path: string, body?: unknown) {
  const res = await fetch("https://api.razorpay.com/v1/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Basic " + btoa(config.key + ":" + config.secret),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(10000),
    redirect: "error",
  });
  return res.ok ? await res.json() : null;
}

async function authenticated<T extends z.ZodTypeAny>(
  request: Request,
  env: unknown,
  scope: "order" | "verify",
  schema: T,
  handle: (config: Config, userId: string, input: z.output<T>) => Promise<Response>,
) {
  if (request.method !== "POST") return fail("Method not allowed", 405);
  const token = request.headers.get("Authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return fail("Please sign in again.", 401);
  const body = await readJson(request);
  if (!body.ok) return body.response;
  const input = schema.safeParse(body.data);
  if (!input.success) return fail("Check your order details and try again.", 400);
  try {
    const config = configuration(env);
    if (!config) return unavailable();
    const { data, error } = await config.db.auth.getUser(token);
    if (error || !data.user) return fail("Please sign in again.", 401);
    const retry = limitAccount(scope + ":" + data.user.id, scope === "order" ? 10 : 20);
    if (retry)
      return apiError(429, "Please wait before trying again.", { "Retry-After": String(retry) });
    return await handle(config, data.user.id, input.data);
  } catch {
    return unavailable();
  }
}

async function discountFor(db: Config["db"], code: string, subtotal: number) {
  const { data: coupon, error } = await db
    .from("coupons")
    .select("*")
    .eq("code", code)
    .eq("is_active", true)
    .maybeSingle();
  if (
    error ||
    !coupon ||
    coupon.min_order_value > subtotal ||
    (coupon.starts_at && Date.parse(coupon.starts_at) > Date.now()) ||
    (coupon.expires_at && Date.parse(coupon.expires_at) <= Date.now()) ||
    (coupon.usage_limit != null && coupon.usage_count >= coupon.usage_limit)
  )
    return null;
  const amount =
    coupon.discount_type === "percentage"
      ? Math.round((subtotal * Number(coupon.discount_value)) / 100)
      : Number(coupon.discount_value);
  return Math.min(amount, Number(coupon.max_discount_cap ?? subtotal), subtotal);
}

export function handleCreateRazorpayOrder(request: Request, env?: unknown) {
  return authenticated(request, env, "order", checkoutInput, async (config, userId, input) => {
    const { db } = config;
    if (!(await isReady(config))) return unavailable();
    const ids = [...new Set(input.items.map((i) => i.id))];
    const { data, error } = await db
      .from("cms_products")
      .select("id,name,price,selling_price,images")
      .in("id", ids)
      .eq("is_active", true);
    if (error) return unavailable();
    const catalogue = new Map(data.map((p) => [p.id, p]));
    const items = [];
    let subtotal = 0;
    for (const line of input.items) {
      const product = catalogue.get(line.id);
      const price = product?.selling_price || product?.price;
      const units = parsePrice(price);
      if (!product || !units) return fail("A design is unavailable. Review your basket.", 409);
      subtotal += units * line.quantity;
      items.push({
        product_id: product.id,
        product_name: product.name,
        price_text: price,
        unit_price: units,
        quantity: line.quantity,
        image_url: product.images?.[0] || null,
        custom: line.note || null,
      });
    }
    const discount = input.coupon ? await discountFor(db, input.coupon, subtotal) : 0;
    if (discount === null)
      return fail("That coupon is no longer available. Remove it and try again.", 409);
    const amount = Math.round((subtotal - discount) * 100);
    if (amount !== input.amount)
      return fail("The price has changed. Refresh your basket before paying.", 409);
    const id = crypto.randomUUID();
    const number = "IQ-" + id.slice(0, 13).toUpperCase();
    const order = await gateway(config, "orders", { amount, currency: "INR", receipt: id });
    if (
      !/^order_[a-zA-Z0-9]{1,64}$/.test(order?.id) ||
      order.amount !== amount ||
      order.currency !== "INR" ||
      order.receipt !== id
    ) {
      return fail("Razorpay couldn't open this order. You haven't been charged.", 502);
    }
    // Don't open checkout until the pending order and every custom line are durable.
    const { data: saved, error: saveError } = await db.rpc("prepare_store_checkout", {
      p_order: {
        id,
        order_number: number,
        razorpay_order_id: order.id,
        user_id: userId,
        customer_name: input.name,
        phone: input.phone,
        address: input.address,
        pincode: input.pincode,
        gift_note: input.gift || null,
        amount_total: amount / 100,
        admin_notes: input.coupon ? "Coupon " + input.coupon + " (−₹" + discount + ")" : null,
      },
      p_items: items,
    });
    if (saveError || saved !== true) return unavailable();
    return response({
      id,
      order_number: number,
      order_id: order.id,
      key: config.key,
      amount,
      currency: "INR",
    });
  });
}

export function handleVerifyPayment(request: Request, env?: unknown) {
  return authenticated(request, env, "verify", paymentInput, async (config, userId, input) => {
    const { data: order, error } = await config.db
      .from("orders")
      .select("id,razorpay_order_id,amount_total,payment_id,payment_status,status")
      .eq("id", input.order_id)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) return unavailable();
    if (!order || !order.razorpay_order_id || order.razorpay_order_id !== input.razorpay_order_id)
      return fail("Order unavailable.", 404);
    const paymentId = input.razorpay_payment_id;
    if (
      !(await verifyRazorpaySignature(
        order.razorpay_order_id,
        paymentId,
        input.razorpay_signature,
        config.secret,
      ))
    )
      return fail("Payment could not be verified.", 400);
    const confirmed = () => response({ success: true, verified: true, db_updated: true });
    if (order.payment_status === "paid" && order.payment_id === paymentId) return confirmed();
    if (order.payment_status !== "pending" || order.status !== "pending")
      return fail("This order has changed.", 409);
    const payment = await gateway(config, "payments/" + paymentId);
    const paise = Math.round(Number(order.amount_total) * 100);
    if (
      !payment ||
      payment.id !== paymentId ||
      payment.order_id !== order.razorpay_order_id ||
      payment.currency !== "INR" ||
      payment.amount !== paise ||
      payment.status !== "captured" ||
      payment.captured !== true ||
      payment.amount_refunded > 0
    ) {
      return fail("Payment is not confirmed yet. Check your orders before paying again.", 409);
    }
    const { data: saved, error: saveError } = await config.db.rpc("confirm_store_checkout", {
      p_id: order.id,
      p_user: userId,
      p_gateway_order: order.razorpay_order_id,
      p_payment: paymentId,
      p_paise: paise,
    });
    if (saveError || saved !== true) return fail("Check your orders before paying again.", 503);
    return confirmed();
  });
}
