import {
  Boxes,
  Crown,
  ExternalLink,
  LayoutDashboard,
  Megaphone,
  Package,
  Settings,
  ShoppingBag,
  Star,
  Tag,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import logo from "@/assets/logo.png";

export type AdminTab =
  | "overview"
  | "orders"
  | "products"
  | "inventory"
  | "reviews"
  | "coupons"
  | "customers"
  | "store"
  | "settings";

interface AdminSidebarProps {
  activeTab: AdminTab;
  onSelectTab: (tab: AdminTab) => void;
}

const NAV_ITEMS: { id: AdminTab; title: string; icon: LucideIcon }[] = [
  { id: "overview", title: "Overview", icon: LayoutDashboard },
  { id: "orders", title: "Orders", icon: ShoppingBag },
  { id: "products", title: "Products", icon: Package },
  { id: "inventory", title: "Yarn & Supplies", icon: Boxes },
  { id: "reviews", title: "Reviews", icon: Star },
  { id: "coupons", title: "Coupons", icon: Tag },
  { id: "customers", title: "Customers", icon: Users },
  { id: "store", title: "Store & Banner", icon: Megaphone },
  { id: "settings", title: "Settings", icon: Settings },
];

export function AdminSidebar({ activeTab, onSelectTab }: AdminSidebarProps) {
  return (
    <>
      <label className="sticky top-0 z-40 flex items-center gap-3 border-b bg-white/95 p-3 text-sm font-bold backdrop-blur-md lg:hidden">
        Dashboard
        <select
          className="min-h-11 min-w-0 flex-1 rounded-xl border bg-white px-3 py-2 text-base"
          value={activeTab}
          onChange={(e) => onSelectTab(e.target.value as AdminTab)}
        >
          {NAV_ITEMS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title}
            </option>
          ))}
        </select>
      </label>
      <aside className="sticky top-0 hidden h-dvh w-56 overflow-y-auto border-r bg-white p-4 lg:flex flex-col justify-between flex-shrink-0">
        <div className="space-y-6">
          {/* Brand header */}
          <div className="flex items-center gap-3 px-2 pb-4 border-b border-white/50">
            <div className="relative">
              <img
                src={logo}
                alt="Inventive Queen logo"
                className="size-10 rounded-full object-cover shadow-sm ring-2 ring-lilac-deep/20"
              />
              <span className="absolute -bottom-1 -right-1 flex size-4 items-center justify-center rounded-full bg-amber-200 text-amber-900 shadow-xs border border-white">
                <Crown className="size-2.5" />
              </span>
            </div>
            <div>
              <h2 className="font-display text-sm font-extrabold text-lilac-deep leading-tight">
                Inventive Queen
              </h2>
              <p className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground">
                Shop manager
              </p>
            </div>
          </div>

          {/* Menu */}
          <div>
            <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-2">
              Management
            </p>
            <nav className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => onSelectTab(item.id)}
                    className={`w-full min-h-11 flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold transition-all ${
                      isActive
                        ? "bg-secondary text-lilac-deep"
                        : "text-muted-foreground hover:bg-slate-100 hover:text-lilac-deep"
                    }`}
                  >
                    <Icon className="size-4 flex-shrink-0" />
                    <span>{item.title}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Bottom Storefront Link */}
        <div className="pt-4 border-t border-white/50">
          <Link
            to="/"
            className="flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-muted-foreground hover:text-lilac-deep hover:bg-slate-100 rounded-xl transition-all"
          >
            <ExternalLink className="size-4" />
            <span>View Live Storefront</span>
          </Link>
        </div>
      </aside>
    </>
  );
}
