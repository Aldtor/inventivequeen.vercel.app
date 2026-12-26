import { readPublished } from "../lib/catalog.ts";
import { supabase } from "../lib/supabase.ts";

// The server client has no customer session. Do not pass cookies or a service key.
export function initialCatalog() {
  return readPublished(supabase, AbortSignal.timeout(2500));
}

export async function publicCatalog(): Promise<Response> {
  const rows = await readPublished(supabase, AbortSignal.timeout(5000));
  // A previous empty catalogue must never mask the first published item.
  return Response.json(rows ?? { error: "Catalogue unavailable" }, {
    status: rows === null ? 503 : 200,
    headers: { "Cache-Control": "no-store" },
  });
}
