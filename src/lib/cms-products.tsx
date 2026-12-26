import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Product, ProductType } from "@/lib/products";
import { useAuth } from "@/lib/auth";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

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

type ProductInput = Product & {
  isActive?: boolean;
  sortOrder?: number;
};

interface ProductsContextValue {
  products: Product[];
  adminProducts: Product[];
  loading: boolean;
  error: string;
  refreshProducts: () => Promise<void>;
  saveProduct: (product: ProductInput) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  uploadProductImage: (productId: string, file: File) => Promise<string>;
  generateProductId: (type: ProductType) => Promise<string>;
}

const ProductsContext = createContext<ProductsContextValue | null>(null);

function rowToProduct(row: CmsProductRow): Product {
  const images = row.images?.filter(Boolean) ?? [];
  const sellingPrice = row.selling_price || row.price;

  return {
    id: row.id,
    name: row.name,
    price: sellingPrice,
    originalPrice: row.original_price ?? "",
    sellingPrice,
    discountPercent: row.discount_percent ?? 0,
    type: row.type || "doll",
    size: row.size ?? "",
    tagline: row.tagline || "",
    description: row.description || "",
    images,
    badge: row.badge ?? "",
    isNewArrival: row.is_new_arrival,
    newArrivalDays: row.new_arrival_days,
    newArrivalStartedAt: row.new_arrival_started_at,
    isActive: row.is_active,
    sortOrder: row.sort_order ?? 0,
    isCmsProduct: true,
  };
}

function productToRow(product: ProductInput): CmsProductRow {
  const sellingPrice = product.sellingPrice || product.price;

  return {
    id: product.id,
    name: product.name,
    price: sellingPrice,
    original_price: product.originalPrice ?? null,
    selling_price: sellingPrice,
    discount_percent: product.discountPercent ?? null,
    type: product.type,
    size: product.size ?? null,
    tagline: product.tagline || "",
    description: product.description || "",
    images: (product.images || []).filter(Boolean).slice(0, 10),
    badge: product.badge ?? null,
    is_new_arrival: product.isNewArrival ?? false,
    new_arrival_days: product.newArrivalDays ?? 30,
    new_arrival_started_at: product.isNewArrival
      ? (product.newArrivalStartedAt ?? new Date().toISOString())
      : null,
    is_active: product.isActive !== false,
    sort_order: product.sortOrder ?? 0,
  };
}

function mergeProducts(cmsRows: CmsProductRow[]): Product[] {
  return cmsRows
    .map(rowToProduct)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name));
}

export function ProductsProvider({ children }: { children: React.ReactNode }) {
  const [cmsRows, setCmsRows] = useState<CmsProductRow[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState("");

  const { isAdmin } = useAuth();
  const pending = useRef<AbortController | null>(null);
  const refreshProducts = useCallback(async () => {
    if (typeof window === "undefined") return;
    pending.current?.abort();
    const request = new AbortController();
    pending.current = request;
    setLoading(true);
    try {
      // Admin requests must include hidden designs. Never substitute public data here.
      const query = supabase.from("cms_products").select("*").order("sort_order");
      if (!isAdmin) query.eq("is_active", true);
      const timeout = new AbortController();
      const timer = window.setTimeout(() => timeout.abort(), isAdmin ? 12000 : 3500);
      request.signal.addEventListener("abort", () => timeout.abort(), { once: true });
      let rows: CmsProductRow[] | null = null;
      try {
        const { data, error } = await query.abortSignal(timeout.signal);
        if (!error) rows = data;
      } catch {
        // A failed direct connection can still recover through the public endpoint.
      } finally {
        clearTimeout(timer);
      }
      if (request.signal.aborted) return;
      if (!rows && !isAdmin) {
        const retry = new AbortController();
        request.signal.addEventListener("abort", () => retry.abort(), { once: true });
        const limit = window.setTimeout(() => retry.abort(), 7500);
        try {
          const res = await fetch("/api/catalog", { signal: retry.signal });
          if (res.ok) rows = await res.json();
        } finally {
          clearTimeout(limit);
        }
      }
      if (!Array.isArray(rows)) throw new Error("Catalogue unavailable");
      if (!request.signal.aborted) {
        setCmsRows(isAdmin ? rows : rows.filter((row) => row.is_active));
        setError("");
      }
    } catch {
      if (!request.signal.aborted) {
        setError("The catalogue could not be refreshed.");
        setCmsRows([]);
      }
    } finally {
      if (!request.signal.aborted) setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    setCmsRows([]);
    void refreshProducts();
    const reconnect = () => {
      void refreshProducts();
    };
    window.addEventListener("online", reconnect);
    return () => {
      pending.current?.abort();
      window.removeEventListener("online", reconnect);
    };
  }, [refreshProducts]);

  const adminProducts = useMemo(() => mergeProducts(cmsRows), [cmsRows]);
  const products = useMemo(
    () => adminProducts.filter((product) => product.isActive !== false),
    [adminProducts],
  );

  const saveProduct = useCallback(
    async (product: ProductInput) => {
      const row = productToRow(product);
      const { error: saveError } = await supabase
        .from("cms_products")
        .upsert(row, { onConflict: "id" });
      if (saveError) throw new Error(saveError.message);
      await refreshProducts();
    },
    [refreshProducts],
  );

  const deleteProduct = useCallback(
    async (id: string) => {
      const { error: deleteError } = await supabase.from("cms_products").delete().eq("id", id);
      if (deleteError) throw new Error(deleteError.message);
      await refreshProducts();
    },
    [refreshProducts],
  );

  const generateProductId = useCallback(async (type: ProductType) => {
    try {
      const { data, error: idError } = await supabase.rpc("reserve_product_id", {
        product_type: type,
      });
      if (!idError && typeof data === "string") return data;
    } catch {
      // Fallback
    }
    const prefix = type.slice(0, 3).toUpperCase();
    return `IQ-${prefix}-${Date.now().toString().slice(-4)}`;
  }, []);

  const uploadProductImage = useCallback(async (productId: string, file: File) => {
    const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const cleanId = productId.replace(/[^a-z0-9-]/gi, "-").toLowerCase();
    const path = `${cleanId}/${Date.now()}.${extension}`;
    const { error: uploadError } = await supabase.storage.from("cms-images").upload(path, file, {
      cacheControl: "3600",
      upsert: false,
    });

    if (uploadError) throw new Error(uploadError.message);

    const { data } = supabase.storage.from("cms-images").getPublicUrl(path);
    return data.publicUrl;
  }, []);

  const value = useMemo(
    () => ({
      products,
      adminProducts,
      loading,
      error,
      refreshProducts,
      saveProduct,
      deleteProduct,
      uploadProductImage,
      generateProductId,
    }),
    [
      adminProducts,
      deleteProduct,
      error,
      generateProductId,
      loading,
      products,
      refreshProducts,
      saveProduct,
      uploadProductImage,
    ],
  );

  return <ProductsContext.Provider value={value}>{children}</ProductsContext.Provider>;
}

export function useProducts() {
  const context = useContext(ProductsContext);
  if (!context) {
    return {
      products: [],
      adminProducts: [],
      loading: false,
      error: "",
      refreshProducts: async () => undefined,
      saveProduct: async () => {
        throw new Error("Product CMS is not ready.");
      },
      deleteProduct: async () => {
        throw new Error("Product CMS is not ready.");
      },
      uploadProductImage: async () => {
        throw new Error("Product image uploads are not ready.");
      },
      generateProductId: async (type: ProductType) =>
        `IQ-${type.slice(0, 3).toUpperCase()}-${Date.now().toString().slice(-4)}`,
    } satisfies ProductsContextValue;
  }
  return context;
}
