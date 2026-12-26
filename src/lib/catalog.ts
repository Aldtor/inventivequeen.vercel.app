import type { SupabaseClient } from "@supabase/supabase-js";
import type { ProductType } from "./products";

export interface CmsProductRow {
  id: string;
  name: string;
  price: string;
  original_price: string | null;
  selling_price: string | null;
  discount_percent: number | null;
  type: ProductType;
  size: string | null;
  tagline: string;
  description: string;
  images: string[];
  badge: string | null;
  is_new_arrival: boolean;
  new_arrival_days: number;
  new_arrival_started_at: string | null;
  is_active: boolean;
  sort_order: number;
}

// Only these product fields may be embedded in the public HTML or JSON.
const fields = [
  "id",
  "name",
  "price",
  "original_price",
  "selling_price",
  "discount_percent",
  "type",
  "size",
  "tagline",
  "description",
  "images",
  "badge",
  "is_new_arrival",
  "new_arrival_days",
  "new_arrival_started_at",
  "is_active",
  "sort_order",
] as const satisfies readonly (keyof CmsProductRow)[];

export function publishedRows(input: unknown): CmsProductRow[] | null {
  if (!Array.isArray(input)) return null;
  const result: CmsProductRow[] = [];
  for (const row of input) {
    if (row?.is_active !== true) continue;
    if (
      typeof row.id !== "string" ||
      !row.id ||
      typeof row.name !== "string" ||
      typeof row.price !== "string" ||
      (row.images != null && !Array.isArray(row.images))
    )
      return null;
    result.push(
      Object.fromEntries(fields.map((key) => [key, row[key]])) as unknown as CmsProductRow,
    );
  }
  return result;
}

// null = the catalogue could not be checked. [] = a successful empty result.
export async function readPublished(db: SupabaseClient, signal: AbortSignal) {
  if (signal.aborted) return null;
  try {
    // The storefront owns retries. A slow server read must yield to the page.
    const { data, error } = await db
      .from("cms_products")
      .select(fields.join(","))
      .eq("is_active", true)
      .order("sort_order")
      .retry(false)
      .abortSignal(signal);
    return error || signal.aborted ? null : publishedRows(data);
  } catch {
    return null;
  }
}

async function bounded<T>(
  request: (signal: AbortSignal) => Promise<T>,
  ms: number,
  parent: AbortSignal,
) {
  if (parent.aborted) return null;
  const controller = new AbortController();
  const abort = () => controller.abort();
  parent.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(abort, ms);
  try {
    const result = await request(controller.signal);
    return controller.signal.aborted ? null : result;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    parent.removeEventListener("abort", abort);
  }
}

// Guests and customers share the same session-free origin. An empty result
// must be checked again before the storefront says there are no products.
export async function fetchStorefront(db: SupabaseClient, signal: AbortSignal) {
  const primary = await bounded(
    async (requestSignal) => {
      const response = await fetch("/api/catalog", {
        credentials: "omit",
        cache: "no-store",
        signal: requestSignal,
      });
      return response.ok ? publishedRows(await response.json()) : null;
    },
    5500,
    signal,
  );
  if (signal.aborted || primary?.length) return primary;
  const secondary = await bounded((s) => readPublished(db, s), 5500, signal);
  if (secondary?.length) return secondary;
  return primary !== null && secondary !== null ? [] : null;
}
