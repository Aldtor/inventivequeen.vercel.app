import { renderErrorPage } from "./lib/error-page";
import { supabaseUrl } from "./lib/supabase";
import { publicCatalog } from "./server/catalog";
import { handleCreateRazorpayOrder, handleVerifyPayment, checkoutStatus } from "./server/api";
import { clientKey, limitNetwork } from "./server/rate-limiter";
import { apiError, isSameOrigin, nonceHeader, protect, scriptNonce } from "./server/http";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};
let serverEntryPromise: Promise<ServerEntry> | undefined;
function getServerEntry() {
  serverEntryPromise ??= import("@tanstack/react-start/server-entry")
    .then((m) => (m.default ?? m) as ServerEntry)
    .catch((error) => {
      serverEntryPromise = undefined;
      throw error;
    });
  return serverEntryPromise;
}

async function api(request: Request, env: unknown, path: string) {
  const readOnly = path === "/api/catalog" || path === "/api/checkout-status";
  const create = path === "/api/create-razorpay-order" || path === "/api/create-order";
  const verify = path === "/api/verify-payment";
  if (!readOnly && !create && !verify) return apiError(404, "Not found.");
  const method = readOnly ? "GET" : "POST";
  if (request.method !== method) return apiError(405, "Method not allowed.", { Allow: method });
  if (!readOnly && !isSameOrigin(request)) return apiError(403, "Open checkout from this shop.");

  // Keep browsing and order creation from consuming the payment confirmation quota.
  const ip = clientKey(request, typeof process !== "undefined" && process.env["VERCEL"] === "1");
  const scope = readOnly ? path : verify ? "verify" : "order";
  const retry = limitNetwork(scope + ":" + ip, readOnly ? 120 : 20);
  if (retry)
    return apiError(429, "Too many requests. Please wait and try again.", {
      "Retry-After": String(retry),
    });
  if (readOnly) return path === "/api/catalog" ? publicCatalog() : checkoutStatus(env);
  return create ? handleCreateRazorpayOrder(request, env) : handleVerifyPayment(request, env);
}

function errorPage() {
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}
export default {
  async fetch(request: Request, env: unknown, ctx: unknown): Promise<Response> {
    const path = new URL(request.url).pathname;
    const isApi = path.startsWith("/api/");
    const nonce = scriptNonce();
    let response: Response;
    try {
      if (isApi) response = await api(request, env, path);
      else {
        const handler = await getServerEntry();
        // Overwrite any incoming value before the per-request router is constructed.
        const headers = new Headers(request.headers);
        headers.set(nonceHeader, nonce);
        // Nitro may supply a Request-compatible adapter, not an undici Request.
        const init: RequestInit & { duplex?: "half" } = {
          method: request.method,
          headers,
          signal: request.signal,
        };
        if (request.body && request.method !== "GET" && request.method !== "HEAD") {
          init.body = request.body;
          init.duplex = "half";
        }
        response = await handler.fetch(new Request(request.url, init), env, ctx);
        if (
          response.status >= 500 &&
          response.headers.get("content-type")?.includes("application/json")
        ) {
          console.error("Storefront rendering failed", response.status);
          response = errorPage();
        }
      }
    } catch {
      console.error(isApi ? "Shop API unavailable" : "Storefront rendering failed");
      response = isApi ? apiError(503, "Service unavailable. Please try again.") : errorPage();
    }
    return protect(response, path, nonce, supabaseUrl);
  },
};
