// Run on Node 24 with node --test tests/*.test.mjs. No network or accounts needed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fetchStorefront, publishedRows, readPublished } from "../src/lib/catalog.ts";

const visible = { id: "d1", name: "Rose", price: "₹230", images: [], is_active: true };
const draft = { ...visible, id: "d2", name: "Unpublished", is_active: false };
const signal = new AbortController().signal;

function database(result) {
  const calls = [];
  const query = {
    calls,
    from(name) {
      calls.push(name);
      return this;
    },
    select(fields) {
      calls.push(fields);
      return this;
    },
    eq(...filter) {
      calls.push(filter);
      return this;
    },
    order(key) {
      calls.push(key);
      return this;
    },
    retry(enabled) {
      calls.push(enabled);
      return this;
    },
    async abortSignal() {
      return result;
    },
  };
  return query;
}

test("first page data is ordered, public and limited to published fields", async () => {
  const db = database({ data: [draft, { ...visible, private_note: "staff" }] });
  const rows = await readPublished(db, signal);
  assert.equal(db.calls[0], "cms_products");
  assert.doesNotMatch(db.calls[1], /\*|private_note/);
  assert.deepEqual(db.calls[2], ["is_active", true]);
  assert.equal(db.calls[3], "sort_order");
  assert.equal(db.calls[4], false);
  assert.deepEqual(JSON.parse(JSON.stringify(rows)), [visible]);
  assert.deepEqual(publishedRows([{ ...draft, is_active: "true" }]), []);
  assert.equal(publishedRows({ error: "unavailable" }), null);
});

test("guests use the same catalogue without sending cookies or waiting for auth", async (t) => {
  const db = database({ error: "unreachable" });
  const request = t.mock.method(globalThis, "fetch", async () => Response.json([visible, draft]));
  const rows = await fetchStorefront(db, signal);
  assert.deepEqual(
    rows.map((row) => row.id),
    [visible.id],
  );
  const [path, options] = request.mock.calls[0].arguments;
  assert.equal(path, "/api/catalog");
  assert.equal(options.credentials, "omit");
  assert.equal(options.cache, "no-store");
  assert.equal(db.calls.length, 0);
});

test("an empty or failed first read still finds a published design on retry", async (t) => {
  const db = database({ data: [visible, draft] });
  const request = t.mock.method(globalThis, "fetch", async () => Response.json([]));
  assert.equal((await fetchStorefront(db, signal))[0].name, visible.name);
  request.mock.mockImplementation(async () => new Response(null, { status: 503 }));
  assert.equal((await fetchStorefront(db, signal))[0].name, visible.name);
});

test("only two successful empty reads can empty the shop", async (t) => {
  const empty = database({ data: [] });
  const unavailable = database({ error: "offline" });
  const request = t.mock.method(globalThis, "fetch", async () => Response.json([]));
  assert.deepEqual(await fetchStorefront(empty, signal), []);
  assert.equal(await fetchStorefront(unavailable, signal), null);
  request.mock.mockImplementation(async () => {
    throw new Error("offline");
  });
  assert.equal(await fetchStorefront(empty, signal), null);
  assert.equal(await fetchStorefront(unavailable, signal), null);
});

test("cancelled navigation cannot launch a second request", async (t) => {
  const db = database({ data: [visible] });
  const controller = new AbortController();
  t.mock.method(globalThis, "fetch", async () => {
    controller.abort();
    return Response.json([]);
  });
  assert.equal(await fetchStorefront(db, controller.signal), null);
  assert.equal(db.calls.length, 0);
});
