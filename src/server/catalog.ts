import { supabase } from "../lib/supabase";

// This read never uses the checkout service key or a visitor's session.
export async function publicCatalog(): Promise<Response> {
  try {
    const { data, error } = await supabase
      .from("cms_products")
      .select(
        "id,name,price,original_price,selling_price,discount_percent,type,size,tagline,description,images,badge,is_new_arrival,new_arrival_days,new_arrival_started_at,is_active,sort_order",
      )
      .eq("is_active", true)
      .order("sort_order")
      .abortSignal(AbortSignal.timeout(5000));
    if (!error && data) {
      return Response.json(data, {
        headers: { "Cache-Control": "public, max-age=0, s-maxage=45, stale-while-revalidate=90" },
      });
    }
  } catch {
    // The storefront still offers made-to-order requests when both reads fail.
  }
  return Response.json(
    { error: "Catalogue unavailable" },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}
