import { BasketIcon, YarnIcon } from "@/components/site/Atelier";
import { LayoutDashboard, Package, Users, Star, Tag, Megaphone, Settings } from "lucide-react";

export const sections = [
  { id: "overview", title: "Overview", icon: LayoutDashboard, group: "Workspace" },
  { id: "orders", title: "Orders", icon: BasketIcon },
  { id: "products", title: "Products", icon: Package },
  { id: "inventory", title: "Yarn & supplies", icon: YarnIcon },
  { id: "customers", title: "Customers", icon: Users, group: "Storefront" },
  { id: "reviews", title: "Reviews", icon: Star },
  { id: "coupons", title: "Coupons", icon: Tag },
  { id: "store", title: "Store & banner", icon: Megaphone },
  { id: "settings", title: "Settings", icon: Settings, group: "Account" },
] as const;
export type AdminTab = (typeof sections)[number]["id"];
export type OpenSection = (tab: AdminTab, itemId?: string) => void;

export function parseAdminTab(value: unknown): AdminTab {
  return sections.find((item) => item.id === value)?.id ?? "overview";
}
