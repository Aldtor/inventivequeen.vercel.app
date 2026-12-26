import { createContext, useContext } from "react";
import type { Product, ProductType } from "@/lib/products";

export type ProductInput = Product & {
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

export const ProductsContext = createContext<ProductsContextValue | null>(null);

export function useProducts() {
  const context = useContext(ProductsContext);
  if (!context) throw new Error("useProducts must be used inside ProductsProvider");
  return context;
}
