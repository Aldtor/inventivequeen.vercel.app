import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { photoExtension } from "../src/lib/product-photo.ts";
import { csvRow } from "../src/lib/csv.ts";
import { getSafeRedirectUrl } from "../src/lib/security.ts";
import { isSameOrigin, protect, readJson, scriptNonce } from "../src/server/http.ts";
import { createLimiter, clientKey } from "../src/server/rate-limiter.ts";

const origin = "https://store.invalid";
const make = (headers, body) =>
  new Request(origin + "/api/create-order", { method: "POST", headers, body, duplex: "half" });

test("checkout only accepts the shop's own origin or a matching referrer", () => {
  assert.ok(isSameOrigin(make({ origin })));
  assert.ok(isSameOrigin(make({ referer: origin + "/checkout" })));
  for (const headers of [
    {},
    { origin: "null" },
    { origin: "http://store.invalid" },
    { referer: "not a URL" },
    { origin: "https://other.invalid", referer: origin },
    { origin, "sec-fetch-site": "cross-site" },
  ]) {
    assert.equal(isSameOrigin(make(headers)), false);
  }
});

test("checkout JSON enforces a byte limit including streamed and multibyte input", async () => {
  const json = { "content-type": "application/json; charset=utf-8" };
  const read = (body, headers = json) => readJson(make(headers, body));
  assert.deepEqual(await read('{"note":"🎁"}'), { ok: true, data: { note: "🎁" } });
  assert.equal((await read("{}", {})).response.status, 415);
  assert.equal((await read("{}", { ...json, "content-encoding": "gzip" })).response.status, 415);
  assert.equal((await read("{}", { ...json, "content-length": "32769" })).response.status, 413);
  assert.equal((await read("{}", { ...json, "content-length": "3" })).response.status, 400);
  assert.equal((await read("{")).response.status, 400);
  assert.ok((await read(JSON.stringify("a".repeat(32766)))).ok);
  const data = new TextEncoder().encode(JSON.stringify("🧶".repeat(8192)));
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(data.slice(0, 5));
      controller.enqueue(data.slice(5));
      controller.close();
    },
  });
  assert.equal((await read(stream)).response.status, 413);
});

test("HTML policies isolate each document and exclude sensitive pages from caches", () => {
  const first = scriptNonce();
  assert.notEqual(scriptNonce(), first);
  const response = protect(
    new Response("html", { headers: { "content-type": "text/html" } }),
    "/admin",
    first,
    "https://db.invalid",
  );
  const csp = response.headers.get("content-security-policy");
  assert.ok(csp.includes("'nonce-" + first + "'"));
  assert.ok(csp.includes("frame-ancestors 'none'"));
  assert.doesNotMatch(csp.match(/script-src [^;]+/)[0], /unsafe-inline|unsafe-eval/);
  assert.match(response.headers.get("cache-control"), /no-store/);
  assert.equal(response.headers.get("referrer-policy"), "no-referrer");
  assert.equal(response.headers.get("x-robots-tag"), "noindex, nofollow");
  assert.ok(csp.includes("wss://db.invalid"));
});

test("request quotas have independent keys, bounded memory and automatic expiry", () => {
  let time = 0;
  const take = createLimiter(2, () => time);
  assert.equal(take("create", 1), 0);
  assert.equal(take("create", 1), 60);
  assert.equal(take("confirm", 1), 0);
  assert.ok(take("new", 1) > 0);
  time = 59500;
  assert.equal(take("create", 1), 1);
  time = 65000;
  assert.equal(take("new", 1), 0);
  const req = make({ "x-vercel-forwarded-for": "192.0.2.1", "x-forwarded-for": "192.0.2.2" });
  assert.equal(clientKey(req, true), "192.0.2.1");
  assert.equal(clientKey(req, false), "local");
});

test("login destinations remain local and preserve shop links", () => {
  for (const p of ["/admin", "/orders", "/product/IQ-DOL-001", "/characters?type=plushie#details"])
    assert.equal(getSafeRedirectUrl(p), p);
  for (const p of [
    null,
    "https://other.invalid",
    "//other.invalid",
    "/login",
    "/%2Fexample",
    "/bad%",
    "/\\other.invalid",
    "/\r/other.invalid",
  ])
    assert.equal(getSafeRedirectUrl(p), "/checkout");
  assert.equal(getSafeRedirectUrl(null, "https://other.invalid"), "/checkout");
});

test("order exports quote all columns and preserve spreadsheet-like text as text", () => {
  assert.equal(
    csvRow(["A, B", 'x"y', "two\nlines", 12, null]),
    '"A, B","x""y","two\nlines","12",""',
  );
  for (const cell of ["=1", "  +1", "-2", "@item", "\titem", "＝item"]) {
    assert.equal(csvRow([cell]), "\"'" + cell + '"');
  }
});

test("signup schema and upgrade migration share the profile-only trigger", () => {
  const sql = (file) => readFileSync(new URL("../supabase/" + file, import.meta.url), "utf8");
  const schema = sql("schema.sql");
  const migration = sql("migrations/202612270001_explicit_admin_membership.sql");
  const trigger = migration.match(
    /create or replace function public\.handle_new_user\(\)[\s\S]*?\$\$;/i,
  )?.[0];
  assert.ok(trigger && schema.includes(trigger));
  assert.match(trigger, /insert into public\.profiles/i);
  assert.doesNotMatch(schema + "\n" + migration, /insert\s+into\s+(public\.)?admin_users\b/i);
});

test("CMS photo names and limits match the image bucket", () => {
  assert.equal(
    photoExtension({ type: "image/jpeg", size: 10 * 1024 * 1024, name: "untrusted.ext" }),
    "jpg",
  );
  for (const file of [
    { type: "image/svg+xml", size: 100 },
    { type: "text/html", size: 40 },
    { type: "image/png", size: 0 },
    { type: "image/gif", size: 10 * 1024 * 1024 + 1 },
  ])
    assert.throws(() => photoExtension(file));
});

test("both setup paths require confirmed admin membership for product reservations", () => {
  const sql = (name) => readFileSync(new URL("../supabase/" + name, import.meta.url), "utf8");
  const schema = sql("schema.sql");
  const migration = sql("migrations/202612270001_explicit_admin_membership.sql");
  for (const fn of ["is_admin", "reserve_product_id"]) {
    const start = migration.indexOf("create or replace function public." + fn + "(");
    assert.ok(start >= 0);
    const body = migration.slice(start, migration.indexOf("$$;", start) + 3);
    assert.ok(schema.includes(body));
    assert.match(body, /set search_path = ''/);
    if (fn === "is_admin") {
      assert.match(body, /member.user_id = auth.uid\(\)/);
      assert.match(body, /account.email_confirmed_at is not null/);
    } else assert.match(body, /if not public.is_admin\(\) then/);
  }
  assert.doesNotMatch(schema, /grant execute on function public.confirm_order_payment/i);
});
