import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLocation } from "@tanstack/react-router";
import { fetchStorefront, type CmsProductRow } from "./catalog";
import type { Product, ProductType } from "@/lib/products";
import { useAuth } from "@/lib/auth";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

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

export function ProductsProvider({
  children,
  initialRows,
}: {
  children: React.ReactNode;
  initialRows: CmsProductRow[] | null;
}) {
  const { isAdmin, user } = useAuth();
  const onDashboard = useLocation({
    select: ({ pathname }) => pathname === "/admin" || pathname === "/admin/",
  });
  // The dashboard has its own query and state. Never replace shop rows with drafts.
  const editor = onDashboard && isAdmin ? user?.id : undefined;
  const [publicRows, setPublicRows] = useState<CmsProductRow[]>(initialRows ?? []);
  const [inventory, setInventory] = useState<{ owner: string; rows: CmsProductRow[] } | null>(null);
  const [loading, setLoading] = useState(!initialRows?.length && isSupabaseConfigured);
  const [error, setError] = useState("");
  const pending = useRef<AbortController | null>(null);
  const seeded = useRef(Boolean(initialRows?.length));
  const refreshed = useRef(Date.now());

  const refreshProducts = useCallback(async () => {
    if (typeof window === "undefined") return;
    pending.current?.abort();
    const request = new AbortController();
    pending.current = request;
    setLoading(true);
    try {
      if (editor) {
        const timeout = window.setTimeout(() => request.abort(), 12000);
        try {
          const { data, error: adminError } = await supabase
            .from("cms_products")
            .select("*")
            .order("sort_order")
            .abortSignal(request.signal);
          if (adminError || !data || request.signal.aborted)
            throw new Error("Inventory unavailable");
          if (pending.current === request) setInventory({ owner: editor, rows: data });
        } finally {
          clearTimeout(timeout);
        }
      } else {
        const rows = await fetchStorefront(supabase, request.signal);
        if (pending.current !== request) return;
        if (!rows) throw new Error("Catalogue unavailable");
        setPublicRows(rows);
      }
      if (pending.current === request) {
        refreshed.current = Date.now();
        setError("");
      }
    } catch {
      if (pending.current === request) {
        // A transient error must not remove a successful first render.
        setError("The catalogue could not be refreshed.");
        refreshed.current = 0;
      }
    } finally {
      if (pending.current === request) {
        pending.current = null;
        setLoading(false);
      }
    }
  }, [editor]);

  useEffect(() => {
    if (!editor) setInventory(null);
    if (onDashboard && !editor) return;
    if (!seeded.current || editor) void refreshProducts();
    seeded.current = false;
    const reconnect = () => void refreshProducts();
    const onReturn = () => {
      if (
        !editor &&
        !pending.current &&
        document.visibilityState === "visible" &&
        Date.now() - refreshed.current > 30000
      )
        void refreshProducts();
    };
    window.addEventListener("online", reconnect);
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      const request = pending.current;
      pending.current = null;
      request?.abort();
      window.removeEventListener("online", reconnect);
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, [editor, onDashboard, refreshProducts]);

  const adminProducts = useMemo(
    () => (editor && inventory?.owner === editor ? mergeProducts(inventory.rows) : []),
    [editor, inventory],
  );
  const products = useMemo(() => mergeProducts(publicRows), [publicRows]);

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
