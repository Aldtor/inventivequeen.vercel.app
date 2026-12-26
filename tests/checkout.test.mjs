// Run on Node 24 with node --test tests/checkout.test.mjs. All services are simulated.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import {
  checkoutStatus,
  handleCreateRazorpayOrder,
  handleVerifyPayment,
} from "../src/server/api.ts";
import {
  addToCart,
  getCart,
  removeFromCart,
  updateCartQuantity,
  parsePrice,
} from "../src/lib/cart.ts";

test("separate customisation notes survive quantity edits", (t) => {
  const storage = new Map();
  globalThis.window = new EventTarget();
  globalThis.localStorage = {
    getItem: (key) => storage.get(key),
    setItem: (key, val) => storage.set(key, val),
  };
  t.after(() => {
    delete globalThis.window;
    delete globalThis.localStorage;
  });
  const flower = {
    id: "flower",
    name: "Rose",
    price: "₹1,000",
    numericPrice: 1000,
    image: "",
    note: "Yellow",
  };
  addToCart(flower);
  addToCart({ ...flower, note: "Pink" });
  updateCartQuantity(flower, 3);
  assert.deepEqual(
    getCart().map((i) => i.quantity),
    [3, 1],
  );
  removeFromCart(flower);
  assert.equal(getCart()[0].note, "Pink");
  assert.equal(parsePrice("₹1,050.50"), 1050.5);
  assert.equal(parsePrice("Price on request"), 0);
});

test("checkout requires authoritative prices, capture and a persisted confirmation", async (t) => {
  const env = {
    VITE_SUPABASE_URL: "https://fixture.invalid",
    SUPABASE_SERVICE_ROLE_KEY: randomUUID(),
    RAZORPAY_KEY_ID: randomUUID(),
    RAZORPAY_KEY_SECRET: randomUUID(),
  };
  const user = randomUUID();
  const draft = {
    items: [{ id: "doll", quantity: 2, note: "Lilac" }],
    amount: 50000,
    phone: "9000000000",
    pincode: "110001",
    address: "Sample Street",
    name: "Sample",
  };
  let created,
    confirmed = 0,
    captured = false,
    writable = false,
    calls = 0,
    opened = true,
    stored = true;
  t.mock.method(globalThis, "fetch", async (input, init = {}) => {
    const url = new URL(input);
    const body = init.body && JSON.parse(init.body);
    const json = (data) => Response.json(data);
    switch (url.pathname) {
      case "/auth/v1/user":
        return json({ id: user });
      case "/rest/v1/site_settings":
        return json([{ settings: { isStoreOpen: opened } }]);
      case "/rest/v1/orders":
        return json(
          created ? [{ ...created.p_order, status: "pending", payment_status: "pending" }] : [],
        );
      case "/rest/v1/cms_products":
        return json([{ id: "doll", name: "Doll", price: "₹250" }]);
      case "/v1/orders":
        calls++;
        return json({ ...body, id: "order_sample" });
      case "/rest/v1/rpc/prepare_store_checkout":
        created = body;
        return json(stored);
      case "/v1/payments/pay_sample":
        return json({
          id: "pay_sample",
          amount: 50000,
          currency: "INR",
          order_id: "order_sample",
          status: captured ? "captured" : "authorized",
          captured,
        });
      case "/rest/v1/rpc/confirm_store_checkout":
        confirmed++;
        return json(writable);
      default:
        throw new Error("Unexpected service call");
    }
  });
  const post = (params, auth = true) =>
    new Request("https://shop.invalid/", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(auth ? { Authorization: "Bearer fixture" } : {}),
      },
      body: JSON.stringify(params),
    });
  const create = (params) => handleCreateRazorpayOrder(post(params), env);
  assert.equal((await handleCreateRazorpayOrder(post(draft, false), env)).status, 401);
  opened = false;
  assert.equal((await (await checkoutStatus(env)).json()).available, false);
  assert.equal((await create(draft)).status, 503);
  opened = true;
  assert.equal((await create({ ...draft, amount: 500 })).status, 409);
  assert.equal(calls, 0);
  stored = false;
  assert.equal((await create(draft)).status, 503);
  stored = true;
  const placed = await create(draft);
  assert.equal(placed.status, 200);
  assert.equal(created.p_items[0].custom, "Lilac");
  assert.equal(created.p_order.user_id, user);
  const proof = {
    order_id: created.p_order.id,
    razorpay_order_id: "order_sample",
    razorpay_payment_id: "pay_sample",
    razorpay_signature: createHmac("sha256", env.RAZORPAY_KEY_SECRET)
      .update("order_sample|pay_sample")
      .digest("hex"),
  };
  const verify = () => handleVerifyPayment(post(proof), env);
  assert.equal((await verify()).status, 409);
  assert.equal(confirmed, 0);
  captured = true;
  assert.equal((await verify()).status, 503);
  writable = true;
  assert.equal((await (await verify()).json()).db_updated, true);
});
