const MAX_JSON_BYTES = 32 * 1024;
const privatePage =
  /^\/(?:admin|checkout|login|profile|orders|success|payment-failed|forgot-password|reset-password)(?:\/|$)/;
export const nonceHeader = "x-iq-script-nonce";

export function scriptNonce() {
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))));
}

export function protect(response: Response, path: string, nonce: string, projectURL: string) {
  const headers = new Headers(response.headers);
  headers.set("X-Frame-Options", "DENY");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set(
    "Referrer-Policy",
    privatePage.test(path) ? "no-referrer" : "strict-origin-when-cross-origin",
  );
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
  headers.set("X-XSS-Protection", "0");
  if (privatePage.test(path) || path.startsWith("/api/")) {
    headers.set("X-Robots-Tag", "noindex, nofollow");
    headers.set("Cache-Control", "private, no-store");
  }
  if (headers.get("content-type")?.includes("text/html")) {
    // Each HTML document and its policy share a fresh nonce. Static assets keep their own caching.
    headers.set("Cache-Control", "private, no-store");
    const project = new URL(projectURL).origin;
    const realtime = project.replace(/^http/, "ws");
    headers.set(
      "Content-Security-Policy",
      [
        "default-src 'self'",
        "script-src 'self' 'nonce-" +
          nonce +
          "' https://checkout.razorpay.com https://api.razorpay.com",
        "script-src-attr 'none'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data: blob: " +
          project +
          " https://images.unsplash.com https://*.razorpay.com https://*.googleusercontent.com https://*.gravatar.com",
        "connect-src 'self' " +
          project +
          " " +
          realtime +
          " https://api.razorpay.com https://checkout.razorpay.com https://lumberjack.razorpay.com",
        "frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com",
        "media-src 'self' data: blob:",
        "object-src 'none'",
        "base-uri 'none'",
        "frame-ancestors 'none'",
        "form-action 'self'",
      ].join("; "),
    );
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export function apiError(status: number, error: string, headers?: Record<string, string>) {
  return Response.json({ error }, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

export function isSameOrigin(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return false;
  const expected = new URL(request.url).origin;
  const origin = request.headers.get("origin");
  if (origin !== null) return origin === expected;
  const referrer = request.headers.get("referer");
  if (!referrer) return false;
  try {
    return new URL(referrer).origin === expected;
  } catch {
    return false;
  }
}

type Input = { ok: true; data: unknown } | { ok: false; response: Response };

// Count actual bytes as they arrive, including when no length is advertised.
export async function readJson(request: Request): Promise<Input> {
  const reject = (status: number, message: string): Input => ({
    ok: false,
    response: apiError(status, message),
  });
  const tooLarge = () => reject(413, "Order details exceed the 32 KB limit.");
  const type = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (
    type !== "application/json" ||
    !["identity", null].includes(request.headers.get("content-encoding"))
  )
    return reject(415, "Send uncompressed JSON.");
  const declared = request.headers.get("content-length");
  if (declared !== null) {
    if (!/^\d+$/.test(declared)) return reject(400, "Invalid request length.");
    if (Number(declared) > MAX_JSON_BYTES) return tooLarge();
  }
  if (!request.body) return reject(400, "Missing request body.");
  const reader = request.body.getReader();
  let size = 0;
  let text = "";
  const decoder = new TextDecoder("utf-8", { fatal: true });
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > MAX_JSON_BYTES) {
        void reader.cancel().catch(() => {});
        return tooLarge();
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
    if (declared !== null && Number(declared) !== size)
      return reject(400, "Invalid request length.");
    return { ok: true, data: JSON.parse(text + decoder.decode()) };
  } catch {
    return reject(400, "Invalid JSON.");
  } finally {
    reader.releaseLock();
  }
}
