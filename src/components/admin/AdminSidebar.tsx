import dashboard from "@/assets/atelier/dashboard.webp";
import { YarnTile, Queenie, BasketIcon } from "@/components/site/Atelier";
import { Link } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowUpRight,
  ChevronRight,
  Command as CommandIcon,
  ExternalLink,
  HelpCircle,
  LogOut,
  Menu,
  Package,
  RefreshCw,
  Search,
} from "lucide-react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Brand } from "@/components/site/SiteLayout";
import { useAuth } from "@/lib/auth";
import { useProducts } from "@/lib/cms-products";
import type { DbOrder } from "@/lib/supabase";

import { sections, type AdminTab, type OpenSection } from "./sections";

const sectionTiles = {
  overview: 0,
  orders: 1,
  products: 2,
  inventory: 3,
  customers: 4,
  reviews: 5,
  coupons: 6,
  store: 7,
  settings: 8,
} satisfies Record<AdminTab, number>;

function SectionIcon({ item }: { item: (typeof sections)[number] }) {
  return (
    <svg aria-hidden="true" className="section-icon" viewBox="0 0 24 24" width="29" height="29">
      <YarnTile tile={[dashboard, sectionTiles[item.id]]}>
        <item.icon size={24} />
      </YarnTile>
    </svg>
  );
}

interface ShellProps {
  activeTab: AdminTab;
  onSelectTab: OpenSection;
  orders: DbOrder[];
  loading: boolean;
  refresh: () => void;
  children: ReactNode;
}

export function AdminShell({
  activeTab,
  onSelectTab,
  orders,
  loading,
  refresh,
  children,
}: ShellProps) {
  const { user, profile, signOut } = useAuth();
  const { adminProducts } = useProducts();
  const [panel, setPanel] = useState<"menu" | "search" | "guide" | null>(null);
  const [query, setQuery] = useState("");
  const current = sections.find((s) => s.id === activeTab) ?? sections[0];
  const openCount = orders.filter((o) =>
    ["pending", "confirmed", "crafting"].includes(o.status),
  ).length;
  function go(tab: AdminTab, id?: string) {
    setPanel(null);
    onSelectTab(tab, id);
  }
  function search() {
    setQuery("");
    setPanel("search");
  }
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        search();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const name = profile?.full_name || user?.email?.split("@")[0] || "Admin";
  const matches = (text: string) => text.toLowerCase().includes(query.trim().toLowerCase());
  const nav = (
    <div className="cms-navigation">
      <Brand />
      <nav aria-label="Administration">
        {sections.map((item) => (
          <div key={item.id}>
            {"group" in item && <p className="cms-label">{item.group}</p>}
            <button
              aria-current={activeTab === item.id ? "page" : undefined}
              onClick={() => go(item.id)}
            >
              <SectionIcon item={item} />
              {item.title}
              {item.id === "orders" && openCount > 0 && (
                <span className="cms-count" aria-label={openCount + " open orders"}>
                  {openCount}
                </span>
              )}
            </button>
          </div>
        ))}
      </nav>
      <div className="cms-nav-end">
        <button className="cms-help" onClick={() => setPanel("guide")}>
          <Queenie pose="wave" />
          <span>
            Queenie’s guide<small>Shop admin tips</small>
          </span>
          <HelpCircle size={17} />
        </button>
        <div className="cms-person">
          <span className="cms-monogram">{name[0]?.toUpperCase()}</span>
          <Link to="/profile">
            <strong>{name}</strong>
            <small>Administrator</small>
          </Link>
          <button
            className="cms-icon"
            aria-label="Sign out"
            title="Sign out"
            onClick={() => void signOut()}
          >
            <LogOut size={17} />
          </button>
        </div>
      </div>
    </div>
  );
  return (
    <div className="workshop" data-section={activeTab}>
      <a href="#dashboard-content" className="skip-link">
        Skip to content
      </a>
      <aside className="cms-sidebar">{nav}</aside>
      <Sheet
        open={panel === "menu"}
        onOpenChange={(v) => {
          if (!v) setPanel(null);
        }}
      >
        <SheetContent side="left" className="cms-drawer">
          <SheetTitle className="sr-only">Store navigation</SheetTitle>
          <SheetDescription className="sr-only">
            Choose a section to manage your shop.
          </SheetDescription>
          {nav}
        </SheetContent>
      </Sheet>
      <div className="cms-shell">
        <header className="cms-bar">
          <button
            className="cms-icon cms-menu"
            aria-label="Open navigation"
            onClick={() => setPanel("menu")}
          >
            <Menu size={20} />
          </button>
          <div className="cms-path">
            <span>Admin</span>
            <ChevronRight size={14} />
            <strong>{current.title}</strong>
          </div>
          <button className="cms-finder" onClick={search} aria-label="Search admin">
            <Search size={17} />
            <span>Search admin</span>
            <kbd>
              <CommandIcon size={12} /> K
            </kbd>
          </button>
          <button
            className="cms-icon"
            aria-label="Refresh orders"
            title="Refresh orders"
            onClick={refresh}
            disabled={loading}
          >
            <RefreshCw size={17} className={loading ? "animate-spin" : ""} />
          </button>
          <Link className="cms-button cms-visit" to="/" aria-label="View shop">
            <span>View shop</span>
            <ExternalLink size={16} />
          </Link>
        </header>
        <main id="dashboard-content" tabIndex={-1}>
          {children}
        </main>
      </div>
      <Dialog
        open={panel === "search"}
        onOpenChange={(v) => {
          if (!v) setPanel(null);
        }}
      >
        <DialogContent className="shop-dialog cms-search-dialog">
          <DialogTitle className="sr-only">Search admin</DialogTitle>
          <DialogDescription className="sr-only">
            Find a section, an order or a product.
          </DialogDescription>
          <Command shouldFilter={false} loop>
            <CommandInput
              value={query}
              onValueChange={setQuery}
              placeholder="Search sections, orders, products…"
              aria-label="Find in admin"
            />
            <CommandList>
              <CommandEmpty>No matches. Try a name or an ID.</CommandEmpty>
              <CommandGroup heading="Sections">
                {sections
                  .filter((s) => matches(s.title))
                  .map((s) => (
                    <CommandItem key={s.id} value={s.id} onSelect={() => go(s.id)}>
                      <SectionIcon item={s} />
                      {s.title}
                    </CommandItem>
                  ))}
              </CommandGroup>
              {query.trim() && (
                <>
                  <CommandGroup heading="Orders">
                    {orders
                      .filter((o) => matches(o.order_number + " " + o.customer_name))
                      .slice(0, 6)
                      .map((o) => (
                        <CommandItem
                          key={o.id}
                          value={"order" + o.id}
                          onSelect={() => go("orders", o.id)}
                        >
                          <BasketIcon />
                          {o.order_number} · {o.customer_name}
                        </CommandItem>
                      ))}
                  </CommandGroup>
                  <CommandGroup heading="Products">
                    {adminProducts
                      .filter((p) => matches(p.name + " " + p.id))
                      .slice(0, 6)
                      .map((p) => (
                        <CommandItem
                          key={p.id}
                          value={"product" + p.id}
                          onSelect={() => go("products", p.id)}
                        >
                          <Package />
                          {p.name} · {p.id}
                        </CommandItem>
                      ))}
                  </CommandGroup>
                </>
              )}
            </CommandList>
          </Command>
        </DialogContent>
      </Dialog>
      <Dialog
        open={panel === "guide"}
        onOpenChange={(v) => {
          if (!v) setPanel(null);
        }}
      >
        <DialogContent className="shop-dialog cms-guide">
          <DialogTitle className="queenie-title">
            <Queenie pose="make" /> Queenie’s guide
          </DialogTitle>
          <DialogDescription>Choose a task to jump to the right section.</DialogDescription>
          {(
            [
              [
                "orders",
                "Prepare an order",
                "Open an order to print a packing slip or save tracking details.",
              ],
              [
                "products",
                "Edit the catalogue",
                "Select a product to change its photos, price or shop visibility.",
              ],
              [
                "inventory",
                "Check supplies",
                "Adjust quantities and review items below their stock threshold.",
              ],
              ["store", "Update the storefront", "Preview a new announcement before saving it."],
            ] as const
          ).map(([tab, title, desc]) => (
            <button key={tab} onClick={() => go(tab)}>
              <span>
                <strong>{title}</strong>
                <small>{desc}</small>
              </span>
              <ArrowUpRight size={18} />
            </button>
          ))}
        </DialogContent>
      </Dialog>
    </div>
  );
}
