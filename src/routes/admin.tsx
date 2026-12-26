import { photoExtension, photoTypes } from "@/lib/product-photo";
import { QueenieScene, StitchIcon } from "@/components/site/Atelier";
import { createFileRoute, Link, useNavigate, useSearch, useBlocker } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  AlertTriangle,
  Boxes,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  Copy,
  Crown,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Gift,
  IndianRupee,
  Kanban,
  List,
  Lock,
  Package,
  Phone,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Square,
  Star,
  Tag,
  Trash2,
  Truck,
  Upload,
  X,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminSidebar";
import { parseAdminTab, type AdminTab } from "@/components/admin/sections";
import { Overview } from "@/components/admin/Overview";
import { rupees } from "@/components/admin/metrics";
import { PackingSlipModal } from "@/components/admin/PackingSlipModal";
import { GiftNotePrintModal } from "@/components/admin/GiftNotePrintModal";
import { OrderKanbanBoard } from "@/components/admin/OrderKanbanBoard";
import { ProductPreviewCard } from "@/components/admin/ProductPreviewCard";
import { useCheckoutStatus } from "@/lib/checkout-status";
import { useAuth } from "@/lib/auth";
import { useProducts } from "@/lib/cms-products";
import { useReviews, type ReviewItem } from "@/lib/cms-reviews";
import { useCoupons, type Coupon } from "@/lib/cms-coupons";
import { useInventory, type InventoryItem } from "@/lib/cms-inventory";
import { categories, type Product, type ProductType } from "@/lib/products";
import { calculateDiscountPercent, formatPrice, parsePriceValue } from "@/lib/product-display";
import {
  exportOrdersToCsv,
  getNextOrderStatus,
  parseAdminNotes,
  serializeAdminNotes,
  getOrderItemImageUrl,
} from "@/lib/order-utils";
import logo from "@/assets/logo.png";
import { useStoreSettings } from "@/lib/store-settings";
import { isSupabaseConfigured, supabase, type DbOrder, type OrderStatus } from "@/lib/supabase";

export const Route = createFileRoute("/admin")({
  component: AdminPage,
  validateSearch: (search: Record<string, unknown>) => ({
    tab: parseAdminTab(search["tab"]),
  }),
  head: () => ({
    meta: [
      { title: "Store dashboard — Inventive Queen" },
      { name: "robots", content: "noindex" },
      { name: "description", content: "Manage orders, products, pricing, and website content." },
    ],
  }),
});

const ALL_STATUSES: { status: OrderStatus; label: string; color: string; nextAction?: string }[] = [
  {
    status: "pending",
    label: "Pending",
    color: "bg-amber-100 text-amber-800 border-amber-300",
    nextAction: "Confirm & Mark Paid",
  },
  {
    status: "confirmed",
    label: "Confirmed",
    color: "bg-sky-100 text-sky-800 border-sky-300",
    nextAction: "Start Crafting",
  },
  {
    status: "crafting",
    label: "Crafting",
    color: "bg-purple-100 text-purple-800 border-purple-300",
    nextAction: "Mark Shipped",
  },
  {
    status: "shipped",
    label: "Shipped",
    color: "bg-blue-100 text-blue-800 border-blue-300",
    nextAction: "Mark Delivered",
  },
  {
    status: "delivered",
    label: "Delivered",
    color: "bg-emerald-100 text-emerald-800 border-emerald-300",
  },
  { status: "cancelled", label: "Cancelled", color: "bg-rose-100 text-rose-800 border-rose-300" },
];

const BADGE_PRESETS = [
  "Bestseller",
  "Popular",
  "New Arrival",
  "Limited Edition",
  "Hand-Crafted",
  "Seasonal",
];

interface ProductDraft {
  id: string;
  name: string;
  price: string;
  originalPrice: string;
  sellingPrice: string;
  discountPercent: string;
  type: ProductType;
  size: string;
  tagline: string;
  description: string;
  imagesText: string;
  badge: string;
  isNewArrival: boolean;
  newArrivalDays: string;
  isActive: boolean;
  sortOrder: number;
  isCmsProduct: boolean;
  isNew?: boolean;
  isIdLocked: boolean;
}

// Advisory only. A maker can intentionally publish a sample or an image-free listing.
function listingChecks(draft: ProductDraft) {
  const checks: string[] = [];
  if (!draft.name.trim() || draft.name.trim().toLowerCase() === "new crochet design")
    checks.push("Give the piece its own name.");
  if (!draft.imagesText.trim()) checks.push("Add a product photo.");
  if (parsePriceValue(draft.sellingPrice || draft.price) <= 1)
    checks.push("Check the selling price.");
  if (!draft.description.trim()) checks.push("Describe the piece.");
  return checks;
}

function toDraft(product: Product): ProductDraft {
  const sellingPrice = product.sellingPrice || product.price;
  const calculatedDiscount = product.originalPrice
    ? calculateDiscountPercent(product.originalPrice, sellingPrice)
    : 0;

  return {
    id: product.id,
    name: product.name,
    price: sellingPrice,
    originalPrice: product.originalPrice ?? "",
    sellingPrice,
    discountPercent: product.discountPercent
      ? String(product.discountPercent)
      : calculatedDiscount > 0
        ? String(calculatedDiscount)
        : "",
    type: product.type || "doll",
    size: product.size || "",
    tagline: product.tagline || "",
    description: product.description || "",
    imagesText: (product.images || []).slice(0, 10).join("\n"),
    badge: product.badge || "",
    isNewArrival: Boolean(product.isNewArrival),
    newArrivalDays: String(product.newArrivalDays ?? 30),
    isActive: product.isActive !== false,
    sortOrder: product.sortOrder ?? 0,
    isCmsProduct: Boolean(product.isCmsProduct),
    isIdLocked: true,
  };
}

function draftToProduct(draft: ProductDraft): Product {
  const sellingPrice = draft.sellingPrice.trim() || draft.price.trim();
  const originalPrice = draft.originalPrice.trim();
  const discountPercent = Number(draft.discountPercent);
  const images = draft.imagesText
    .split(/\r?\n/)
    .map((img) => img.trim())
    .filter(Boolean);

  return {
    id: draft.id.trim(),
    isCmsProduct: draft.isCmsProduct,
    name: draft.name.trim(),
    price: sellingPrice,
    originalPrice: originalPrice || "",
    sellingPrice,
    discountPercent: Number.isFinite(discountPercent) && discountPercent > 0 ? discountPercent : 0,
    type: draft.type,
    size: draft.size.trim() || "",
    tagline: draft.tagline.trim(),
    description: draft.description.trim(),
    images,
    badge: draft.badge.trim() || "",
    isNewArrival: draft.isNewArrival,
    newArrivalDays: Number(draft.newArrivalDays) || 30,
    isActive: draft.isActive,
    sortOrder: Number(draft.sortOrder) || 0,
  };
}

function AdminPage() {
  const navigate = useNavigate();
  const search = useSearch({ from: "/admin" });
  const activeTab = search.tab;
  const [target, setTarget] = useState<{ tab: AdminTab; id: string } | null>(null);

  const { user, isAdmin, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState<DbOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  const [orderError, setOrderError] = useState(false);
  const { loading: catalogLoading, error: catalogError, refreshProducts } = useProducts();
  const setTab = (tab: AdminTab, id?: string) => {
    setTarget(id ? { tab, id } : null);
    if (tab !== activeTab) void navigate({ to: "/admin", search: { tab } });
    else if (!id) window.scrollTo({ top: 0 });
  };

  const [orderRefresh, setOrderRefresh] = useState(0);
  const fetchOrders = () => setOrderRefresh((version) => version + 1);
  useEffect(() => {
    if (authLoading || !isAdmin || !user) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function loadOrders() {
      setOrdersLoading(true);
      try {
        if (!isSupabaseConfigured) throw new Error("Not configured");
        const { data, error } = await supabase
          .from("orders")
          .select("*, order_items(*)")
          .order("created_at", { ascending: false })
          .abortSignal(signal);
        if (error) throw error;
        if (!signal.aborted) {
          setOrders(data || []);
          setOrderError(false);
        }
      } catch {
        if (!signal.aborted) setOrderError(true);
      } finally {
        if (!signal.aborted) setOrdersLoading(false);
      }
    }
    void loadOrders();
    return () => controller.abort();
  }, [authLoading, isAdmin, user, orderRefresh]);

  // A stale dashboard must not replace a newer payment or another editor's notes.
  async function saveOrderChange(
    order: DbOrder,
    updates: Partial<Pick<DbOrder, "status" | "payment_status" | "payment_id" | "admin_notes">>,
  ) {
    const { data, error } = await supabase
      .from("orders")
      .update(updates)
      .eq("id", order.id)
      .eq("updated_at", order.updated_at)
      .select("id,updated_at")
      .single();
    if (error || data?.id !== order.id)
      throw new Error("The change could not be confirmed. Refresh orders and try again.");
    setOrders((prev) =>
      prev.map((ord) =>
        ord.id === order.id ? { ...ord, ...updates, updated_at: data.updated_at } : ord,
      ),
    );
  }

  // Confirm offline payments separately from fulfilment changes.
  const handleOrderStatusChange = async (orderId: string, newStatus: OrderStatus) => {
    try {
      const existing = orders.find((ord) => ord.id === orderId);
      if (!existing || newStatus === existing.status) return;
      const updates: Partial<Pick<DbOrder, "status" | "payment_status" | "payment_id">> = {
        status: newStatus,
      };
      if (
        newStatus === "cancelled" &&
        !window.confirm("Cancel order " + existing.order_number + "? This does not issue a refund.")
      )
        return;
      if (
        ["confirmed", "crafting", "shipped", "delivered"].includes(newStatus) &&
        existing.payment_status !== "paid"
      ) {
        if (existing.payment_status === "refunded") {
          setNotice("This order is refunded. Check the payment record before resuming work.");
          return;
        }
        if (
          !window.confirm(
            "Payment is " +
              existing.payment_status +
              " for " +
              existing.order_number +
              ". Have you independently confirmed receipt of " +
              rupees(existing.amount_total) +
              "? Continuing marks this order as paid.",
          )
        )
          return;
        updates.payment_status = "paid";
        if (!existing.payment_id) updates.payment_id = "Admin Verified";
      }
      await saveOrderChange(existing, updates);
      setNotice(existing.order_number + " updated to " + newStatus + ".");
      setTimeout(() => setNotice(null), 4000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An error occurred";
      alert("Failed to update status: " + msg);
    }
  };

  // Order notes and courier tracking update
  const handleOrderNotesSave = async (orderId: string, rawNotes: string) => {
    try {
      const existing = orders.find((ord) => ord.id === orderId);
      if (!existing) return;
      await saveOrderChange(existing, { admin_notes: rawNotes });
      setNotice("Courier & internal notes saved successfully.");
      setTimeout(() => setNotice(null), 3000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An error occurred";
      alert("Failed to save notes: " + msg);
    }
  };

  // Permanent order deletion handler
  const handleDeleteOrder = async (orderId: string) => {
    const targetOrder = orders.find((o) => o.id === orderId);
    if (!targetOrder) return;
    const orderNum = targetOrder.order_number;
    if (
      !window.confirm(
        `Are you sure you want to permanently delete order ${orderNum} from the database? This action cannot be undone.`,
      )
    ) {
      return;
    }

    try {
      // The order_items foreign key cascades in the same transaction.
      const { data, error } = await supabase
        .from("orders")
        .delete()
        .eq("id", orderId)
        .eq("updated_at", targetOrder.updated_at)
        .select("id")
        .single();
      if (error || data?.id !== orderId)
        throw new Error("Removal could not be confirmed. Refresh orders and try again.");

      setOrders((prev) => prev.filter((ord) => ord.id !== orderId));
      setNotice(`Order ${orderNum} has been permanently deleted from database.`);
      setTimeout(() => setNotice(null), 4000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An error occurred";
      alert("Failed to delete order: " + msg);
    }
  };

  if (authLoading || !user || !isAdmin) {
    return (
      <div className="cms-access">
        <div className="cms-access-card frost">
          <QueenieScene pose="wave" />
          <div>
            <p className="kicker">
              <StitchIcon name="crown" size={26} />
              Inventive Queen
            </p>
            <h1 className="shop-serif">
              {authLoading
                ? "Checking access…"
                : user
                  ? "Admin access required"
                  : "Store dashboard"}
            </h1>
            <p>
              {authLoading
                ? "Opening your workspace…"
                : user
                  ? "Sign in with an administrator account to manage this shop."
                  : "Sign in to manage orders, products and your storefront."}
            </p>
            {!authLoading &&
              (user ? (
                <Link className="pill violet" to="/orders">
                  My orders
                </Link>
              ) : (
                <Link className="pill violet" to="/login" search={{ redirect: "/admin" }}>
                  <Lock size={16} />
                  Sign in
                </Link>
              ))}
            {!authLoading && !user && (
              <Link className="cms-reset" to="/forgot-password" search={{ from: "admin" }}>
                Forgot your password?
              </Link>
            )}
            <Link className="cms-back" to="/">
              Back to the shop
            </Link>
          </div>
        </div>
      </div>
    );
  }
  const needsOrders = ["overview", "orders", "customers"].includes(activeTab);
  const focus = target?.tab === activeTab ? target : null;
  return (
    <AdminShell
      activeTab={activeTab}
      onSelectTab={setTab}
      orders={orders}
      loading={ordersLoading}
      refresh={fetchOrders}
    >
      {notice && (
        <div className="cms-notice" role="status">
          {notice}
          <button aria-label="Dismiss message" className="cms-icon" onClick={() => setNotice(null)}>
            <X size={16} />
          </button>
        </div>
      )}
      {needsOrders && orderError && (
        <div role="alert" className="cms-notice warning">
          <AlertCircle size={18} />
          <span>
            We couldn’t refresh orders.{" "}
            {orders.length ? "Showing the last available records." : "Order data is unavailable."}
          </span>
          <button className="cms-button" onClick={fetchOrders} disabled={ordersLoading}>
            Retry
          </button>
        </div>
      )}
      {needsOrders && !orders.length && (ordersLoading || orderError) ? (
        <div className="cms-empty cms-panel" role="status">
          {ordersLoading ? "Loading orders…" : "Reconnect the order service to view this section."}
        </div>
      ) : (
        <>
          {activeTab === "overview" && <Overview orders={orders} go={setTab} />}
          {activeTab === "orders" && (
            <OrdersAdminSection
              focus={focus}
              orders={orders}
              loading={ordersLoading}
              onStatusChange={handleOrderStatusChange}
              onSaveNotes={handleOrderNotesSave}
              onDeleteOrder={handleDeleteOrder}
            />
          )}
          {activeTab === "products" && <ProductsAdminSection focus={focus} />}
          {activeTab === "inventory" && <InventoryAdminSection />}
          {activeTab === "reviews" && <ReviewsAdminSection />}
          {activeTab === "coupons" && <CouponsAdminSection />}
          {activeTab === "customers" && <CustomersAdminSection orders={orders} />}
          {activeTab === "store" && <StoreSettingsAdminSection />}
          {activeTab === "settings" && (
            <SettingsAdminSection
              userEmail={user.email ?? null}
              checking={ordersLoading || catalogLoading}
              orderError={orderError}
              catalogError={Boolean(catalogError)}
              retry={() => {
                fetchOrders();
                void refreshProducts();
              }}
            />
          )}
        </>
      )}
    </AdminShell>
  );
}

type FocusItem = { id: string } | null;
function useRevealRow(activeId: string) {
  useEffect(() => {
    if (!activeId) return;
    const frame = requestAnimationFrame(() =>
      document.getElementById("row-" + activeId)?.scrollIntoView({ block: "start" }),
    );
    return () => cancelAnimationFrame(frame);
  }, [activeId]);
}

function OrdersAdminSection({
  focus,
  orders,
  loading,
  onStatusChange,
  onSaveNotes,
  onDeleteOrder,
}: {
  focus: FocusItem;
  orders: DbOrder[];
  loading: boolean;
  onStatusChange: (orderId: string, status: OrderStatus) => void;
  onSaveNotes: (orderId: string, notes: string) => void;
  onDeleteOrder: (orderId: string) => void;
}) {
  const [filter, setFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"list" | "kanban">("list");
  const [courierInputs, setCourierInputs] = useState<
    Record<string, { courier: string; tracking: string; notes: string }>
  >({});
  const [selectedPackingOrder, setSelectedPackingOrder] = useState<DbOrder | null>(null);
  const [selectedGiftNoteOrder, setSelectedGiftNoteOrder] = useState<DbOrder | null>(null);

  const [expanded, setExpanded] = useState(focus?.id ?? "");
  useRevealRow(expanded);
  useEffect(() => {
    if (!focus) return;
    setFilter("all");
    setSearchQuery("");
    setViewMode("list");
    setExpanded(focus.id);
  }, [focus]);

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const matchesFilter = filter === "all" || order.status === filter;
      const matchesSearch =
        !searchQuery ||
        order.order_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
        order.customer_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        order.phone.includes(searchQuery) ||
        (order.pincode && order.pincode.includes(searchQuery));
      return matchesFilter && matchesSearch;
    });
  }, [orders, filter, searchQuery]);

  const handleSaveOrderDetails = (orderId: string) => {
    const input = courierInputs[orderId];
    if (!input) return;
    const serialized = serializeAdminNotes({
      courier: input.courier,
      trackingNumber: input.tracking,
      internalNotes: input.notes,
    });
    onSaveNotes(orderId, serialized);
  };

  return (
    <div className="space-y-5">
      <div className="cms-title">
        <div>
          <h1>Orders</h1>
          <p>
            {orders.length} total · {orders.filter((o) => o.status === "pending").length} pending
          </p>
        </div>
        <button
          className="cms-button"
          onClick={() => exportOrdersToCsv(filteredOrders)}
          disabled={!filteredOrders.length}
        >
          <Download size={16} />
          Export CSV
        </button>
      </div>
      <div className="cms-toolbar">
        {/* View Mode Toggle */}
        <div className="cms-segment">
          <button
            type="button"
            aria-pressed={viewMode === "list"}
            onClick={() => setViewMode("list")}
            className={`px-3 py-1 rounded-full transition-all inline-flex items-center gap-1 ${
              viewMode === "list"
                ? "bg-lilac-deep text-white shadow-sm"
                : "text-muted-foreground hover:text-lilac-deep"
            }`}
          >
            <List className="size-3.5" /> List
          </button>
          <button
            type="button"
            aria-pressed={viewMode === "kanban"}
            onClick={() => setViewMode("kanban")}
            className={`px-3 py-1 rounded-full transition-all inline-flex items-center gap-1 ${
              viewMode === "kanban"
                ? "bg-lilac-deep text-white shadow-sm"
                : "text-muted-foreground hover:text-lilac-deep"
            }`}
          >
            <Kanban className="size-3.5" /> Board
          </button>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-2.5 size-3.5 text-muted-foreground" />
          <input
            type="text"
            aria-label="Search orders"
            placeholder="Order number, name or phone"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="rounded-xl border border-white/80 bg-white/80 pl-9 pr-3 py-1.5 text-xs outline-none focus:border-lilac-deep"
          />
        </div>

        {/* Status Filter */}
        <select
          aria-label="Filter by order status"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="rounded-xl border border-white/80 bg-white/80 px-3 py-1.5 text-xs font-bold text-lilac-deep outline-none focus:border-lilac-deep"
        >
          <option value="all">All Orders ({orders.length})</option>
          <option value="pending">Pending</option>
          <option value="confirmed">Confirmed</option>
          <option value="crafting">In Hand-Crafting</option>
          <option value="shipped">Dispatched / Shipped</option>
          <option value="delivered">Delivered</option>
          <option value="cancelled">Cancelled</option>
        </select>

        <span className="cms-total" role="status">
          {filteredOrders.length} of {orders.length}
        </span>
      </div>
      {/* Orders Content Area */}
      {loading && !orders.length ? (
        <div className="py-16 text-center">
          <RefreshCw className="size-6 animate-spin mx-auto text-lilac-deep mb-2" />
          <p className="text-xs text-muted-foreground">Loading orders from workshop database...</p>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="liquid-glass rounded-3xl p-8 text-center text-muted-foreground text-xs">
          {orders.length ? (
            <>
              <p>No matching orders</p>
              <button
                className="cms-button mt-3"
                onClick={() => {
                  setSearchQuery("");
                  setFilter("all");
                }}
              >
                Clear filters
              </button>
            </>
          ) : (
            "Your orders will appear here."
          )}
        </div>
      ) : viewMode === "kanban" ? (
        <OrderKanbanBoard
          orders={filteredOrders}
          onStatusChange={onStatusChange}
          onOpenPackingSlip={(order) => setSelectedPackingOrder(order)}
          onOpenGiftNote={(order) => setSelectedGiftNoteOrder(order)}
          onDeleteOrder={onDeleteOrder}
        />
      ) : (
        <div className="cms-records cms-panel">
          {filteredOrders.map((order) => {
            const saved = parseAdminNotes(order.admin_notes);
            const currentInput = courierInputs[order.id] ?? {
              courier: saved.courier,
              tracking: saved.trackingNumber,
              notes: saved.internalNotes,
            };
            const nextStatus = getNextOrderStatus(order.status);
            const statusConfig = ALL_STATUSES.find((s) => s.status === order.status);

            return (
              <article key={order.id} id={"row-" + order.id} className="cms-record">
                <button
                  className="cms-summary cms-order-line"
                  aria-expanded={expanded === order.id}
                  onClick={() => setExpanded(expanded === order.id ? "" : order.id)}
                >
                  <span className="cms-monogram">
                    {order.customer_name[0]?.toUpperCase() || "·"}
                  </span>
                  <span>
                    <strong>{order.customer_name}</strong>
                    <small>{order.order_number}</small>
                  </span>
                  <time>
                    {new Date(order.created_at).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </time>
                  <span className={"cms-status " + order.status}>{order.status}</span>
                  <span className="cms-amount">
                    <b>{rupees(order.amount_total)}</b>
                    <small>{order.payment_status}</small>
                  </span>
                  <ChevronDown size={17} />
                </button>
                {expanded === order.id && (
                  <div className="cms-details space-y-4">
                    {/* Order Top Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/50">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="font-mono text-sm font-black text-lilac-deep">
                          {order.order_number}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {new Date(order.created_at).toLocaleString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                        <span className={"cms-status " + order.payment_status}>
                          {order.payment_status}
                        </span>
                        {order.payment_id && (
                          <span className="text-xs text-muted-foreground">{order.payment_id}</span>
                        )}
                      </div>
                      {/* One-Click Pipeline Stepper & Actions */}
                      <div className="flex flex-wrap items-center gap-2">
                        {/* Advance to next pipeline stage */}
                        {nextStatus && (
                          <button
                            onClick={() => onStatusChange(order.id, nextStatus)}
                            className="clay-primary liquid-btn rounded-full px-3.5 py-1 text-xs font-bold shadow-sm inline-flex items-center gap-1.5 hover:scale-102"
                          >
                            <span>{statusConfig?.nextAction || `Advance to ${nextStatus}`}</span>
                            <ArrowRight className="size-3" />
                          </button>
                        )}

                        {/* Status Dropdown */}
                        <select
                          aria-label="Update order status"
                          value={order.status}
                          onChange={(e) => onStatusChange(order.id, e.target.value as OrderStatus)}
                          className="rounded-xl border border-white/80 bg-white/90 px-3 py-1 text-xs font-extrabold text-lilac-deep shadow-sm outline-none focus:ring-2 focus:ring-lilac-deep/30"
                        >
                          {ALL_STATUSES.map((s) => (
                            <option key={s.status} value={s.status}>
                              {s.label}
                            </option>
                          ))}
                        </select>

                        {/* Direct Call / Contact */}
                        <a
                          href={`tel:${order.phone}`}
                          className="clay rounded-full px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1"
                          title="Call customer directly"
                        >
                          <Phone className="size-3.5" /> Call Customer
                        </a>

                        {/* Printable Packing Slip */}
                        <button
                          onClick={() => setSelectedPackingOrder(order)}
                          className="clay rounded-full px-3 py-1 text-xs font-bold text-lilac-deep hover:bg-white/60 inline-flex items-center gap-1"
                          title="Generate and print royal packing slip"
                        >
                          <Printer className="size-3.5" /> Packing Slip
                        </button>

                        {/* Wax-Sealed Gift Note Print */}
                        {order.gift_note && (
                          <button
                            onClick={() => setSelectedGiftNoteOrder(order)}
                            className="clay rounded-full px-3 py-1 text-xs font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 inline-flex items-center gap-1 border border-amber-300 shadow-sm"
                            title="Print wax-sealed calligraphy gift note"
                          >
                            <Gift className="size-3.5 text-amber-700" /> Gift Note
                          </button>
                        )}

                        {/* Delete Order from Database */}
                        <button
                          type="button"
                          onClick={() => onDeleteOrder(order.id)}
                          className="clay rounded-full px-3 py-1 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 inline-flex items-center gap-1 border border-rose-200 transition-colors"
                          title="Permanently remove this order and items from database"
                        >
                          <Trash2 className="size-3.5 text-rose-600" /> Delete
                        </button>
                      </div>
                    </div>

                    {/* Details Grid: Customer Info + Ordered Items + Courier Details */}
                    <div className="grid gap-4 md:grid-cols-12 text-xs">
                      {/* Customer Delivery Info */}
                      <div className="md:col-span-4 rounded-2xl bg-white/60 p-3.5 border border-white/70 space-y-1.5">
                        <span className="font-bold text-[10px] uppercase tracking-wider text-muted-foreground block">
                          Delivery Address
                        </span>
                        <p className="font-bold text-foreground text-sm">{order.customer_name}</p>
                        <p className="text-muted-foreground">Phone: +91 {order.phone}</p>
                        <p className="text-muted-foreground leading-relaxed">{order.address}</p>
                        <p className="font-bold text-foreground">Pincode: {order.pincode}</p>
                        {order.gift_note && (
                          <div className="mt-2 pt-2 border-t border-white/60 text-[11px]">
                            <span className="font-bold text-lilac-deep inline-flex items-center gap-1">
                              <Crown className="size-3 text-amber-600" />
                              <span>Gift note</span>
                            </span>
                            <p className="italic text-muted-foreground mt-0.5">
                              "{order.gift_note}"
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Ordered Items */}
                      <div className="md:col-span-4 space-y-2">
                        <p className="font-bold text-muted-foreground uppercase text-[10px] tracking-wider">
                          Ordered items ({order.order_items?.length ?? 0})
                        </p>
                        <div className="divide-y divide-white/40 max-h-36 overflow-y-auto pr-1">
                          {order.order_items?.map((item) => (
                            <div
                              key={item.id}
                              className="py-1.5 flex items-center justify-between gap-2"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <img
                                  src={getOrderItemImageUrl(item)}
                                  alt={item.product_name}
                                  className="size-8 rounded-md object-cover flex-shrink-0"
                                  onError={(e) => {
                                    (e.target as HTMLImageElement).src = logo;
                                  }}
                                />
                                <span className="font-semibold text-foreground">
                                  {item.product_name}
                                  {item.custom && (
                                    <small className="basket-note block">{item.custom}</small>
                                  )}
                                </span>
                              </div>
                              <span className="font-bold text-muted-foreground whitespace-nowrap shrink-0">
                                {item.quantity} × {rupees(item.unit_price)}
                              </span>
                            </div>
                          ))}
                        </div>
                        <div className="pt-2 border-t border-white/50 text-right font-black text-sm text-lilac-deep">
                          Total: ₹{order.amount_total?.toLocaleString("en-IN")}
                        </div>
                      </div>

                      {/* Courier Tracking & Dispatch Info */}
                      <div className="md:col-span-4 rounded-2xl bg-white/60 p-3.5 border border-white/70 flex flex-col justify-between space-y-2">
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="font-bold text-muted-foreground uppercase text-[10px] tracking-wider flex items-center gap-1">
                              <Truck className="size-3 text-lilac-deep" /> Courier &amp; Tracking
                            </span>
                          </div>

                          <div className="space-y-1.5">
                            <input
                              type="text"
                              aria-label="Courier"
                              placeholder="Courier name"
                              value={currentInput.courier}
                              onChange={(e) =>
                                setCourierInputs((prev) => ({
                                  ...prev,
                                  [order.id]: { ...currentInput, courier: e.target.value },
                                }))
                              }
                              className="w-full rounded-xl border border-white/80 bg-white/90 px-2.5 py-1 text-xs outline-none focus:border-lilac-deep font-medium"
                            />

                            <input
                              type="text"
                              aria-label="Tracking number"
                              placeholder="Tracking number"
                              value={currentInput.tracking}
                              onChange={(e) =>
                                setCourierInputs((prev) => ({
                                  ...prev,
                                  [order.id]: { ...currentInput, tracking: e.target.value },
                                }))
                              }
                              className="w-full rounded-xl border border-white/80 bg-white/90 px-2.5 py-1 text-xs outline-none focus:border-lilac-deep font-mono"
                            />

                            <textarea
                              rows={2}
                              aria-label="Internal notes"
                              placeholder="Internal notes"
                              value={currentInput.notes}
                              onChange={(e) =>
                                setCourierInputs((prev) => ({
                                  ...prev,
                                  [order.id]: { ...currentInput, notes: e.target.value },
                                }))
                              }
                              className="w-full rounded-xl border border-white/80 bg-white/80 p-2 text-xs outline-none focus:border-lilac-deep"
                            />
                          </div>
                        </div>

                        <div className="text-right pt-1">
                          <button
                            disabled={!courierInputs[order.id]}
                            onClick={() => handleSaveOrderDetails(order.id)}
                            className="clay rounded-full px-3.5 py-1 text-[11px] font-bold text-lilac-deep hover:bg-white/60 inline-flex items-center gap-1"
                          >
                            <Save className="size-3" /> Save Details
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Royal Packing Slip Modal */}
      <PackingSlipModal
        order={selectedPackingOrder}
        onClose={() => setSelectedPackingOrder(null)}
      />

      {/* Calligraphy Gift Note Studio Modal */}
      <GiftNotePrintModal
        order={selectedGiftNoteOrder}
        onClose={() => setSelectedGiftNoteOrder(null)}
      />
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   PRODUCTS CMS COMPONENT
   ───────────────────────────────────────────────────────────── */
function ProductsAdminSection({ focus }: { focus: FocusItem }) {
  const {
    adminProducts,
    loading,
    error,
    refreshProducts,
    saveProduct,
    deleteProduct,
    uploadProductImage,
    generateProductId,
  } = useProducts();

  // Keep local edits separate from data refreshed after saving another product.
  const saved = useMemo(() => adminProducts.map(toDraft), [adminProducts]);
  const [edits, setEdits] = useState<Map<string, ProductDraft>>(new Map());
  const merge = (local: Map<string, ProductDraft>) => {
    const ids = new Set(saved.map((d) => d.id));
    return [
      ...Array.from(local.values()).filter((d) => !ids.has(d.id)),
      ...saved.map((d) => local.get(d.id) ?? d),
    ];
  };
  const drafts = merge(edits);
  function setDrafts(change: (items: ProductDraft[]) => ProductDraft[]) {
    setEdits((prev) => {
      const baseline = new Map(saved.map((d) => [d.id, d]));
      return new Map(
        change(merge(prev))
          .filter((d) => baseline.get(d.id) !== d)
          .map((d) => [d.id, d]),
      );
    });
  }
  function clearEdit(draft: ProductDraft) {
    setEdits((prev) => {
      if (prev.get(draft.id) !== draft) return prev;
      const next = new Map(prev);
      next.delete(draft.id);
      return next;
    });
  }
  useBlocker({
    disabled: !edits.size,
    enableBeforeUnload: true,
    shouldBlockFn: () => !window.confirm("Leave Products and discard unsaved changes?"),
  });
  const [expanded, setExpanded] = useState(focus?.id ?? "");
  useRevealRow(expanded);
  const [visibility, setVisibility] = useState("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [savingId, setSavingId] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  function showDraft(id: string) {
    setCategoryFilter("all");
    setSearchTerm("");
    setVisibility("all");
    setExpanded(id);
  }
  useEffect(() => {
    if (focus) showDraft(focus.id);
  }, [focus]);

  const updateDraft = (id: string, patch: Partial<ProductDraft>) => {
    setDrafts((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    if (filteredDrafts.length > 0 && filteredDrafts.every((d) => selectedIds.includes(d.id))) {
      setSelectedIds((prev) => prev.filter((id) => !filteredDrafts.some((d) => d.id === id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...filteredDrafts.map((d) => d.id)])));
    }
  };

  const handleBulkDiscount = (pct: number) => {
    if (selectedIds.length === 0) return;
    setDrafts((prev) =>
      prev.map((d) => {
        if (!selectedIds.includes(d.id)) return d;
        const orig = parsePriceValue(d.originalPrice) || parsePriceValue(d.price) || 1000;
        const newSell = Math.max(1, Math.round(orig - (orig * pct) / 100));
        return {
          ...d,
          originalPrice: d.originalPrice || d.price,
          sellingPrice: formatPrice(newSell),
          price: formatPrice(newSell),
          discountPercent: String(pct),
        };
      }),
    );
    setStatusMsg(
      `Applied ${pct}% festive discount to ${selectedIds.length} creations! Choose Save selected to publish.`,
    );
    setTimeout(() => setStatusMsg(null), 4000);
  };

  const handleBulkBadge = (badge: string) => {
    if (selectedIds.length === 0) return;
    setDrafts((prev) => prev.map((d) => (selectedIds.includes(d.id) ? { ...d, badge } : d)));
    setStatusMsg(`Updated badge to "${badge || "None"}" for ${selectedIds.length} creations!`);
    setTimeout(() => setStatusMsg(null), 4000);
  };

  const handleBulkVisibility = (isActive: boolean) => {
    if (selectedIds.length === 0) return;
    setDrafts((prev) => prev.map((d) => (selectedIds.includes(d.id) ? { ...d, isActive } : d)));
    setStatusMsg(
      `Marked ${selectedIds.length} creations as ${isActive ? "Active (Storefront Visible)" : "Hidden"}!`,
    );
    setTimeout(() => setStatusMsg(null), 4000);
  };

  const handleBulkSave = async () => {
    if (selectedIds.length === 0) return;
    setSavingId("bulk");
    try {
      const toSave = drafts.filter((d) => selectedIds.includes(d.id));
      for (const draft of toSave) {
        const prod = draftToProduct(draft);
        if (!prod.name || !prod.price) throw new Error("A product needs a title and price.");
        await saveProduct(prod);
        clearEdit(draft);
        setSelectedIds((prev) => prev.filter((id) => id !== draft.id));
      }
      setStatusMsg(`Saved ${toSave.length} products.`);
      setSelectedIds([]);
      setTimeout(() => setStatusMsg(null), 4000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An error occurred";
      alert("Bulk save failed: " + msg);
    } finally {
      setSavingId("");
    }
  };

  const handlePricingChange = (
    id: string,
    field: "originalPrice" | "sellingPrice" | "discountPercent",
    val: string,
  ) => {
    setDrafts((prev) =>
      prev.map((d) => {
        if (d.id !== id) return d;
        const next = { ...d, [field]: val };
        const orig = parsePriceValue(next.originalPrice);
        const sell = parsePriceValue(next.sellingPrice);

        if (field === "discountPercent") {
          const pct = Math.max(0, Math.min(99, Number(val) || 0));
          next.discountPercent = pct > 0 ? String(pct) : "";
          if (orig > 0 && pct > 0) {
            next.sellingPrice = formatPrice(Math.max(1, Math.round(orig - (orig * pct) / 100)));
          }
        } else {
          const calc = calculateDiscountPercent(next.originalPrice, next.sellingPrice);
          next.discountPercent = calc > 0 ? String(calc) : "";
        }

        next.price = next.sellingPrice || (sell > 0 ? formatPrice(sell) : d.price);
        return next;
      }),
    );
  };

  const handleAddNewProduct = async () => {
    setSavingId("new");
    try {
      const newId = await generateProductId("doll");
      if (drafts.some((d) => d.id === newId)) throw new Error("ID already in use. Try again.");
      const newDraft: ProductDraft = {
        id: newId,
        name: "New Crochet Design",
        price: "₹1,200",
        originalPrice: "",
        sellingPrice: "₹1,200",
        discountPercent: "",
        type: "doll",
        size: "Regular",
        tagline: "Handmade crochet amigurumi",
        description: "",
        imagesText: "",
        badge: "New",
        isNewArrival: true,
        newArrivalDays: "30",
        isActive: true,
        sortOrder: 1,
        isCmsProduct: false,
        isNew: true,
        isIdLocked: true,
      };
      setDrafts((prev) => [newDraft, ...prev]);
      showDraft(newDraft.id);
      setStatusMsg("New draft created! Fill in the details and click Save.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An error occurred";
      alert("Error generating ID: " + msg);
    } finally {
      setSavingId("");
    }
  };

  // Duplicate / Clone existing product
  const handleDuplicateProduct = async (original: ProductDraft) => {
    setSavingId(original.id);
    try {
      const newId = await generateProductId(original.type);
      if (drafts.some((d) => d.id === newId)) throw new Error("ID already in use. Try again.");
      const clonedDraft: ProductDraft = {
        ...original,
        id: newId,
        name: `${original.name} (Variant)`,
        isCmsProduct: false,
        isNew: true,
        isIdLocked: true,
      };

      setDrafts((prev) => [clonedDraft, ...prev]);
      showDraft(clonedDraft.id);
      setStatusMsg(`Duplicated "${original.name}" as "${clonedDraft.name}" with ID: ${newId}`);
      setTimeout(() => setStatusMsg(null), 4000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An error occurred";
      alert("Failed to duplicate: " + msg);
    } finally {
      setSavingId("");
    }
  };

  const handleSaveProduct = async (draft: ProductDraft) => {
    const product = draftToProduct(draft);
    if (!product.id || !product.name || !product.price) {
      alert("Please ensure product ID, Name, and Selling Price are provided.");
      return;
    }

    setSavingId(draft.id);
    try {
      await saveProduct(product);
      clearEdit(draft);
      setStatusMsg(`Saved "${product.name}" to the catalogue.`);
      setTimeout(() => setStatusMsg(null), 3000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An error occurred";
      alert("Save failed: " + msg);
    } finally {
      setSavingId("");
    }
  };

  const handleDeleteProduct = async (draft: ProductDraft) => {
    if (draft.isNew) {
      if (!window.confirm("Discard this new product draft?")) return;
      clearEdit(draft);
      setExpanded("");
      setSelectedIds((prev) => prev.filter((id) => id !== draft.id));
      return;
    }

    if (
      !confirm(`Are you sure you want to delete or revert CMS customizations for "${draft.name}"?`)
    ) {
      return;
    }

    setSavingId(draft.id);
    try {
      await deleteProduct(draft.id);
      clearEdit(draft);
      setExpanded("");
      setSelectedIds((prev) => prev.filter((id) => id !== draft.id));
      setStatusMsg(`Removed CMS entry for ${draft.name}.`);
      setTimeout(() => setStatusMsg(null), 3000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An error occurred";
      alert("Delete failed: " + msg);
    } finally {
      setSavingId("");
    }
  };

  const handleFileUpload = async (draft: ProductDraft, files: FileList | null) => {
    if (!files || files.length === 0) return;
    setSavingId(draft.id);
    try {
      const existing = draft.imagesText.split(/\r?\n/).filter(Boolean);
      const batch = Array.from(files);
      if (existing.length + batch.length > 10)
        throw new Error("A product can have up to 10 photos.");
      batch.forEach(photoExtension);
      for (const file of batch) {
        existing.push(await uploadProductImage(draft.id, file));
        updateDraft(draft.id, { imagesText: existing.join("\n") });
      }
      setStatusMsg("Images uploaded! Click 'Save Product' to commit changes.");
      setTimeout(() => setStatusMsg(null), 3000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An error occurred";
      alert("Image upload failed: " + msg);
    } finally {
      setSavingId("");
    }
  };

  const needsReview = drafts.filter((d) => d.isActive && listingChecks(d).length > 0);
  const filteredDrafts = drafts.filter((d) => {
    if (d.id === expanded) return true;
    const match =
      visibility === "all" ||
      (visibility === "review"
        ? needsReview.includes(d)
        : visibility === "edited"
          ? edits.has(d.id)
          : visibility === (d.isActive ? "active" : "hidden"));
    return (
      match &&
      (categoryFilter === "all" || d.type === categoryFilter) &&
      (d.name + " " + d.id).toLowerCase().includes(searchTerm.trim().toLowerCase())
    );
  });

  return (
    <div className="space-y-5">
      <div className="cms-title">
        <div>
          <h1>Products</h1>
          <p>
            {drafts.length} products · {drafts.filter((d) => d.isActive).length} active
            {edits.size > 0 ? " · " + edits.size + " unsaved" : ""}
          </p>
        </div>
        <button
          className="cms-button primary"
          onClick={handleAddNewProduct}
          disabled={Boolean(savingId) || loading || !!error}
        >
          <Plus size={17} />
          Add product
        </button>
      </div>
      {error && (
        <div className="cms-notice warning" role="alert">
          The catalogue couldn’t be loaded. Your local edits are still here.
          <button className="cms-button" onClick={() => void refreshProducts()}>
            Retry
          </button>
        </div>
      )}
      {!error && needsReview.length > 0 && visibility !== "review" && (
        <div className="cms-notice warning">
          <span>
            {needsReview.length} {needsReview.length === 1 ? "listing needs" : "listings need"} a
            check. Review details and visibility.
          </span>
          <button
            type="button"
            className="cms-button"
            onClick={() => {
              setVisibility("review");
              setCategoryFilter("all");
              setSearchTerm("");
              setExpanded("");
              setSelectedIds([]);
            }}
          >
            Review listings
          </button>
        </div>
      )}
      <div className="cms-toolbar">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-2.5 size-3.5 text-muted-foreground" />
          <input
            type="text"
            aria-label="Search products"
            placeholder="Search by name or ID"
            value={searchTerm}
            onChange={(e) => {
              setExpanded("");
              setSelectedIds([]);
              setSearchTerm(e.target.value);
            }}
            className="rounded-xl border border-white/80 bg-white/80 pl-9 pr-3 py-1.5 text-xs outline-none focus:border-lilac-deep"
          />
        </div>

        {/* Category Filter */}
        <select
          aria-label="Product category"
          value={categoryFilter}
          onChange={(e) => {
            setExpanded("");
            setSelectedIds([]);
            setCategoryFilter(e.target.value);
          }}
          className="rounded-xl border border-white/80 bg-white/80 px-3 py-1.5 text-xs font-bold text-lilac-deep outline-none focus:border-lilac-deep"
        >
          <option value="all">All Categories ({drafts.length})</option>
          <option value="doll">Dolls</option>
          <option value="bouquet">Flowers &amp; Bouquets</option>
          <option value="plushie">Plushies &amp; Animals</option>
          <option value="keychain">Keychains &amp; Charms</option>
          <option value="misc">Bookmarks &amp; Misc</option>
        </select>

        <select
          aria-label="Product visibility"
          value={visibility}
          onChange={(e) => {
            setExpanded("");
            setSelectedIds([]);
            setVisibility(e.target.value);
          }}
          className="rounded-xl border px-3 text-sm"
        >
          <option value="all">All products</option>
          <option value="active">Active</option>
          <option value="hidden">Hidden</option>
          <option value="edited">Unsaved changes</option>
          <option value="review">Needs review ({needsReview.length})</option>
        </select>
        {/* Bulk Selection Toggle */}
        <button
          type="button"
          onClick={toggleSelectAll}
          disabled={!filteredDrafts.length || !!savingId || !!error}
          className="clay rounded-xl px-3 py-1.5 text-xs font-bold text-lilac-deep hover:bg-white/60 inline-flex items-center gap-1.5 shadow-sm"
          title="Select all products shown for bulk festive discount or badge assignment"
        >
          {filteredDrafts.length > 0 && filteredDrafts.every((d) => selectedIds.includes(d.id)) ? (
            <CheckSquare className="size-3.5 text-lilac-deep" />
          ) : (
            <Square className="size-3.5 text-muted-foreground" />
          )}
          <span>
            {filteredDrafts.length > 0 && filteredDrafts.every((d) => selectedIds.includes(d.id))
              ? "Deselect All"
              : `Select All (${filteredDrafts.length})`}
          </span>
        </button>
      </div>
      {loading && !drafts.length && (
        <p role="status" className="cms-empty">
          Loading products…
        </p>
      )}
      {!loading && !error && !filteredDrafts.length && (
        <div className="cms-panel cms-empty">
          {drafts.length ? (
            <>
              <p>No matching products.</p>
              <button className="cms-button" onClick={() => showDraft("")}>
                Clear filters
              </button>
            </>
          ) : (
            "Add your first product to get started."
          )}
        </div>
      )}
      {statusMsg && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800 font-semibold">
          {statusMsg}
        </div>
      )}

      {/* Bulk actions stay in the document flow on small screens */}
      {selectedIds.length > 0 && (
        <fieldset
          disabled={!!savingId || !!error}
          className="cms-bulk bg-lilac-deep/95 backdrop-blur-2xl text-white rounded-3xl p-4 shadow-2xl border border-white/20 flex flex-wrap items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom-4 duration-200"
        >
          <div className="flex items-center gap-2">
            <span className="bg-white/20 text-white size-7 rounded-full flex items-center justify-center font-black text-xs">
              {selectedIds.length}
            </span>
            <span className="text-xs font-bold">selected</span>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-[11px] text-white/70 hover:text-white underline ml-1"
            >
              Clear
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Quick Festive Discount */}
            <div className="flex items-center gap-1 bg-white/10 rounded-full p-1 text-[11px] font-bold">
              <span className="px-2 text-white/80">Discount</span>
              <button
                type="button"
                onClick={() => handleBulkDiscount(10)}
                className="bg-white/20 hover:bg-white/30 px-2.5 py-0.5 rounded-full"
              >
                10%
              </button>
              <button
                type="button"
                onClick={() => handleBulkDiscount(15)}
                className="bg-white/20 hover:bg-white/30 px-2.5 py-0.5 rounded-full"
              >
                15%
              </button>
              <button
                type="button"
                onClick={() => handleBulkDiscount(20)}
                className="bg-white/20 hover:bg-white/30 px-2.5 py-0.5 rounded-full"
              >
                20%
              </button>
            </div>

            {/* Quick Badge */}
            <div className="flex items-center gap-1 bg-white/10 rounded-full p-1 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => handleBulkBadge("Bestseller")}
                className="hover:bg-white/20 px-2.5 py-0.5 rounded-full"
              >
                Bestseller
              </button>
              <button
                type="button"
                onClick={() => handleBulkBadge("Limited Edition")}
                className="hover:bg-white/20 px-2.5 py-0.5 rounded-full"
              >
                Limited Edition
              </button>
            </div>

            {/* Visibility */}
            <div className="flex items-center gap-1 bg-white/10 rounded-full p-1 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => handleBulkVisibility(true)}
                className="hover:bg-white/20 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 text-emerald-300"
              >
                <Eye className="size-3" /> Show
              </button>
              <button
                type="button"
                onClick={() => handleBulkVisibility(false)}
                className="hover:bg-white/20 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 text-rose-300"
              >
                <EyeOff className="size-3" /> Hide
              </button>
            </div>

            {/* Save All Selected */}
            <button
              type="button"
              onClick={handleBulkSave}
              disabled={savingId === "bulk"}
              className="clay-primary liquid-btn rounded-full px-4 py-1.5 text-xs font-black shadow-lg inline-flex items-center gap-1.5 text-lilac-deep bg-white hover:bg-white/90"
            >
              <Save className="size-3.5" />
              {savingId === "bulk" ? "Saving..." : "Save selected"}
            </button>
          </div>
        </fieldset>
      )}
      {/* Products Grid / Editor List */}
      <div className="cms-records cms-panel">
        {filteredDrafts.map((draft) => {
          const isSaving = savingId === draft.id;
          const checks = listingChecks(draft);
          const imageList = draft.imagesText.split(/\r?\n/).filter(Boolean);
          const orig = parsePriceValue(draft.originalPrice);
          const sell = parsePriceValue(draft.sellingPrice);
          const savings = orig > sell ? orig - sell : 0;

          return (
            <article className="cms-record" id={"row-" + draft.id} key={draft.id}>
              <div className="cms-product-line">
                <label className="cms-check">
                  <input
                    type="checkbox"
                    aria-label={"Select " + draft.name}
                    disabled={!!savingId || !!error}
                    checked={selectedIds.includes(draft.id)}
                    onChange={() => toggleSelect(draft.id)}
                  />
                </label>
                <button
                  className="cms-summary cms-product"
                  aria-expanded={expanded === draft.id}
                  onClick={() => setExpanded(expanded === draft.id ? "" : draft.id)}
                >
                  {imageList[0] ? (
                    <img src={imageList[0]} alt="" loading="lazy" />
                  ) : (
                    <span className="cms-monogram">
                      <Package size={19} />
                    </span>
                  )}
                  <span>
                    <strong>{draft.name || "Untitled product"}</strong>
                    <small>
                      {draft.id}
                      {edits.has(draft.id) ? " · Unsaved" : ""}
                    </small>
                  </span>
                  <span className="cms-category">{draft.type}</span>
                  <span className={"cms-status " + (draft.isActive ? "delivered" : "cancelled")}>
                    {draft.isNew ? "Draft" : draft.isActive ? "Active" : "Hidden"}
                  </span>
                  <b>{draft.sellingPrice || draft.price}</b>
                  <ChevronDown size={17} />
                </button>
              </div>
              {expanded === draft.id && (
                <fieldset className="cms-details" disabled={!!savingId || !!error}>
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b">
                    <strong className="text-sm">
                      {edits.has(draft.id) ? "Unsaved changes" : "Product details"}
                    </strong>
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Duplicate Product */}
                      <button
                        onClick={() => handleDuplicateProduct(draft)}
                        disabled={isSaving}
                        className="clay rounded-full px-3 py-1 text-xs font-bold text-lilac-deep hover:bg-white/60 inline-flex items-center gap-1 shadow-sm"
                        title="Clone this creation into a new draft"
                      >
                        <Copy className="size-3.5" /> Duplicate
                      </button>

                      {/* Active/Hidden Toggle */}
                      <button
                        onClick={() => updateDraft(draft.id, { isActive: !draft.isActive })}
                        className={`rounded-full px-3 py-1 text-xs font-bold transition-all inline-flex items-center gap-1 ${
                          draft.isActive
                            ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                            : "bg-slate-200 text-slate-700 hover:bg-slate-300"
                        }`}
                      >
                        {draft.isActive ? (
                          <Eye className="size-3.5" />
                        ) : (
                          <EyeOff className="size-3.5" />
                        )}
                        {draft.isActive ? "Active" : "Hidden"}
                      </button>

                      {/* Save button */}
                      <button
                        onClick={() => handleSaveProduct(draft)}
                        disabled={isSaving}
                        className="clay-primary liquid-btn rounded-full px-4 py-1.5 text-xs font-bold shadow-md inline-flex items-center gap-1.5 hover:scale-102"
                      >
                        <Save className="size-3.5" />
                        {isSaving ? "Saving..." : "Save Product"}
                      </button>

                      {/* Delete / Revert button */}
                      <button
                        onClick={() => handleDeleteProduct(draft)}
                        disabled={isSaving}
                        className="rounded-full p-2 text-rose-500 hover:bg-rose-50 hover:text-rose-700 transition-colors"
                        title="Delete or revert product"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </div>

                  {checks.length > 0 && (
                    <div className="cms-notice warning mt-4">
                      <div>
                        <strong>
                          {draft.isActive
                            ? edits.has(draft.id)
                              ? "Visible to customers after saving"
                              : "Visible to customers"
                            : edits.has(draft.id)
                              ? "Hidden from the shop after saving"
                              : "Hidden from the shop"}
                        </strong>
                        <p className="mt-1 text-sm">{checks.join(" ")}</p>
                      </div>
                      {draft.isActive && (
                        <button
                          type="button"
                          className="cms-button"
                          onClick={() => updateDraft(draft.id, { isActive: false })}
                        >
                          <EyeOff size={16} /> Mark as hidden
                        </button>
                      )}
                    </div>
                  )}
                  {/* Split Editor Layout: Form on Left + Live Preview on Right */}
                  <div className="grid gap-6 lg:grid-cols-12 pt-4">
                    {/* Form Fields: 8 columns */}
                    <div className="lg:col-span-8 space-y-4 text-xs">
                      <div className="grid gap-3 sm:grid-cols-12">
                        {/* Product Name */}
                        <div className="sm:col-span-8">
                          <label
                            htmlFor="admin-field-1"
                            className="block font-bold text-foreground mb-1"
                          >
                            Product Title *
                          </label>
                          <input
                            id="admin-field-1"
                            type="text"
                            value={draft.name}
                            onChange={(e) => updateDraft(draft.id, { name: e.target.value })}
                            className="w-full rounded-xl border border-white/80 bg-white/90 px-3 py-2 text-xs font-bold outline-none focus:border-lilac-deep"
                          />
                        </div>

                        {/* Category */}
                        <div className="sm:col-span-4">
                          <label
                            htmlFor="admin-field-2"
                            className="block font-bold text-foreground mb-1"
                          >
                            Category
                          </label>
                          <select
                            id="admin-field-2"
                            value={draft.type}
                            onChange={(e) =>
                              updateDraft(draft.id, { type: e.target.value as ProductType })
                            }
                            className="w-full rounded-xl border border-white/80 bg-white/90 px-3 py-2 text-xs font-bold text-lilac-deep outline-none focus:border-lilac-deep"
                          >
                            <option value="doll">Doll</option>
                            <option value="bouquet">Bouquet / Flower</option>
                            <option value="plushie">Plushie / Animal</option>
                            <option value="keychain">Keychain / Charm</option>
                            <option value="misc">Bookmark / Misc</option>
                          </select>
                        </div>

                        {/* Size */}
                        <div className="sm:col-span-6">
                          <label
                            htmlFor="admin-field-3"
                            className="block font-bold text-foreground mb-1"
                          >
                            Size / Dimensions
                          </label>
                          <input
                            id="admin-field-3"
                            type="text"
                            placeholder="e.g. 5 inches · 12.7 cm"
                            value={draft.size}
                            onChange={(e) => updateDraft(draft.id, { size: e.target.value })}
                            className="w-full rounded-xl border border-white/80 bg-white/90 px-3 py-2 text-xs outline-none focus:border-lilac-deep"
                          />
                        </div>

                        {/* Tagline */}
                        <div className="sm:col-span-6">
                          <label
                            htmlFor="admin-field-4"
                            className="block font-bold text-foreground mb-1"
                          >
                            Tagline
                          </label>
                          <input
                            id="admin-field-4"
                            type="text"
                            placeholder="Brief catchphrase shown in store..."
                            value={draft.tagline}
                            onChange={(e) => updateDraft(draft.id, { tagline: e.target.value })}
                            className="w-full rounded-xl border border-white/80 bg-white/90 px-3 py-2 text-xs outline-none focus:border-lilac-deep"
                          />
                        </div>

                        {/* Pricing Grid */}
                        <div className="sm:col-span-4">
                          <label
                            htmlFor="admin-field-5"
                            className="block font-bold text-foreground mb-1"
                          >
                            Original Price (Strike)
                          </label>
                          <input
                            id="admin-field-5"
                            type="text"
                            placeholder="e.g. ₹1,800"
                            value={draft.originalPrice}
                            onChange={(e) =>
                              handlePricingChange(draft.id, "originalPrice", e.target.value)
                            }
                            className="w-full rounded-xl border border-white/80 bg-white/90 px-3 py-2 text-xs outline-none focus:border-lilac-deep"
                          />
                        </div>

                        <div className="sm:col-span-4">
                          <label
                            htmlFor="admin-field-6"
                            className="block font-bold text-foreground mb-1"
                          >
                            Selling Price *
                          </label>
                          <input
                            id="admin-field-6"
                            type="text"
                            placeholder="e.g. ₹1,499"
                            value={draft.sellingPrice}
                            onChange={(e) =>
                              handlePricingChange(draft.id, "sellingPrice", e.target.value)
                            }
                            className="w-full rounded-xl border border-white/80 bg-white/90 px-3 py-2 text-xs font-bold text-emerald-700 outline-none focus:border-lilac-deep"
                          />
                        </div>

                        <div className="sm:col-span-4">
                          <label
                            htmlFor="admin-field-7"
                            className="block font-bold text-foreground mb-1"
                          >
                            Discount %
                          </label>
                          <input
                            id="admin-field-7"
                            type="text"
                            placeholder="e.g. 15"
                            value={draft.discountPercent}
                            onChange={(e) =>
                              handlePricingChange(draft.id, "discountPercent", e.target.value)
                            }
                            className="w-full rounded-xl border border-white/80 bg-white/90 px-3 py-2 text-xs font-bold text-purple-700 outline-none focus:border-lilac-deep"
                          />
                        </div>

                        {/* Discount & Savings Info */}
                        {savings > 0 && (
                          <div className="sm:col-span-12 rounded-xl bg-purple-50/70 border border-purple-200/70 px-3 py-1.5 text-[11px] text-purple-800 font-semibold flex items-center justify-between">
                            <span className="inline-flex items-center gap-1">
                              <Sparkles className="size-3 text-purple-600 inline" /> Customer saves
                              ₹{savings.toLocaleString("en-IN")} ({draft.discountPercent}% OFF)
                            </span>
                            <span className="font-normal text-muted-foreground">
                              Original ₹{orig} → Selling ₹{sell}
                            </span>
                          </div>
                        )}

                        {/* Badge Selection & Quick Presets */}
                        <div className="sm:col-span-12 space-y-1.5">
                          <label className="block font-bold text-foreground">Store Badge</label>
                          <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                            {BADGE_PRESETS.map((b) => (
                              <button
                                key={b}
                                type="button"
                                onClick={() => updateDraft(draft.id, { badge: b })}
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border transition-all ${
                                  draft.badge === b
                                    ? "bg-lilac-deep text-white border-lilac-deep"
                                    : "bg-white/80 text-lilac-deep border-white/90 hover:bg-lilac/20"
                                }`}
                              >
                                {b}
                              </button>
                            ))}
                          </div>
                          <input
                            type="text"
                            placeholder="Custom badge text..."
                            value={draft.badge}
                            onChange={(e) => updateDraft(draft.id, { badge: e.target.value })}
                            className="w-full rounded-xl border border-white/80 bg-white/90 px-3 py-1.5 text-xs outline-none focus:border-lilac-deep"
                          />
                        </div>

                        {/* Description */}
                        <div className="sm:col-span-12">
                          <label
                            htmlFor="admin-field-8"
                            className="block font-bold text-foreground mb-1"
                          >
                            Product Description
                          </label>
                          <textarea
                            id="admin-field-8"
                            rows={3}
                            value={draft.description}
                            onChange={(e) => updateDraft(draft.id, { description: e.target.value })}
                            className="w-full rounded-xl border border-white/80 bg-white/90 px-3 py-2 text-xs outline-none focus:border-lilac-deep leading-relaxed"
                          />
                        </div>
                      </div>

                      {/* Images Upload & URLs */}
                      <div className="rounded-2xl bg-white/60 p-3.5 border border-white/70 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-foreground text-xs">
                            Product Photos ({imageList.length})
                          </span>
                          <label className="clay rounded-full px-3 py-1 text-[11px] font-bold text-lilac-deep cursor-pointer hover:bg-white/60 inline-flex items-center gap-1">
                            <Upload className="size-3" /> Upload Photo
                            <input
                              type="file"
                              accept={photoTypes}
                              disabled={Boolean(savingId)}
                              multiple
                              className="hidden"
                              onChange={(e) => handleFileUpload(draft, e.target.files)}
                            />
                          </label>
                        </div>

                        {/* Thumbnails preview */}
                        {imageList.length > 0 && (
                          <div className="flex flex-wrap gap-2.5">
                            {imageList.map((imgUrl, i) => (
                              <div
                                key={i}
                                className="relative size-16 rounded-xl overflow-hidden shadow-sm border border-white/80 group"
                              >
                                <img src={imgUrl} alt="" className="size-full object-cover" />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = imageList.filter((_, idx) => idx !== i);
                                    updateDraft(draft.id, { imagesText: next.join("\n") });
                                  }}
                                  className="absolute top-1 right-1 size-4 rounded-full bg-rose-600 text-white flex items-center justify-center text-[10px] opacity-0 group-hover:opacity-100 transition-opacity"
                                  title="Remove image"
                                >
                                  ×
                                </button>
                              </div>
                            ))}
                          </div>
                        )}

                        <div>
                          <label
                            htmlFor="admin-field-9"
                            className="block text-[11px] font-semibold text-muted-foreground mb-1"
                          >
                            Image URLs (one URL per line):
                          </label>
                          <textarea
                            id="admin-field-9"
                            rows={2}
                            placeholder="https://... or /src/assets/..."
                            value={draft.imagesText}
                            onChange={(e) => updateDraft(draft.id, { imagesText: e.target.value })}
                            className="w-full rounded-xl border border-white/80 bg-white/80 p-2 font-mono text-[11px] outline-none focus:border-lilac-deep"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Live Card Preview: 4 columns */}
                    <div className="lg:col-span-4 flex flex-col items-center justify-start border-t lg:border-t-0 lg:border-l border-white/60 pt-4 lg:pt-0 lg:pl-6">
                      <ProductPreviewCard
                        name={draft.name}
                        price={draft.price}
                        originalPrice={draft.originalPrice}
                        sellingPrice={draft.sellingPrice}
                        discountPercent={draft.discountPercent}
                        badge={draft.badge}
                        tagline={draft.tagline}
                        imagesText={draft.imagesText}
                        type={draft.type}
                        isActive={draft.isActive}
                      />
                    </div>
                  </div>
                  {edits.has(draft.id) && (
                    <div className="cms-save-line">
                      <button
                        className="cms-button"
                        onClick={() => {
                          if (draft.isNew) {
                            void handleDeleteProduct(draft);
                            return;
                          }
                          clearEdit(draft);
                        }}
                      >
                        Discard edits
                      </button>
                      <button
                        className="cms-button primary"
                        onClick={() => void handleSaveProduct(draft)}
                      >
                        <Save size={16} />
                        Save changes
                      </button>
                    </div>
                  )}
                </fieldset>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   YARN & CRAFT SUPPLIES INVENTORY CMS COMPONENT
   ───────────────────────────────────────────────────────────── */
function InventoryAdminSection() {
  const { inventory, lowStockItems, totalValue, adjustQuantity, addItem, deleteItem } =
    useInventory();

  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [newItem, setNewItem] = useState<{
    name: string;
    category: "yarn" | "hardware" | "packaging" | "acc";
    quantity: number;
    unit: string;
    minThreshold: number;
    colorHex: string;
    costPerUnit: number;
    supplier: string;
  }>({
    name: "",
    category: "yarn",
    quantity: 10,
    unit: "spools",
    minThreshold: 4,
    colorHex: "#7E57C2",
    costPerUnit: 95,
    supplier: "",
  });

  const filteredItems = useMemo(() => {
    return inventory.filter((item) => {
      const matchesCat = categoryFilter === "all" || item.category === categoryFilter;
      const matchesSearch =
        !searchQuery ||
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.supplier && item.supplier.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesCat && matchesSearch;
    });
  }, [inventory, categoryFilter, searchQuery]);

  const handleCreateItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItem.name.trim()) {
      alert("Please provide a supply material name.");
      return;
    }
    addItem({
      name: newItem.name.trim(),
      category: newItem.category,
      quantity: Number(newItem.quantity) || 0,
      unit: newItem.unit.trim() || "pcs",
      minThreshold: Number(newItem.minThreshold) || 3,
      colorHex: newItem.category === "yarn" ? newItem.colorHex : "",
      costPerUnit: Number(newItem.costPerUnit) || 0,
      supplier: newItem.supplier.trim() || "",
    });
    setStatusMsg(`Added "${newItem.name}" to workshop inventory!`);
    setShowAddForm(false);
    setNewItem({
      name: "",
      category: "yarn",
      quantity: 10,
      unit: "spools",
      minThreshold: 4,
      colorHex: "#7E57C2",
      costPerUnit: 95,
      supplier: "",
    });
    setTimeout(() => setStatusMsg(null), 3000);
  };

  const getCategoryLabel = (cat: string) => {
    switch (cat) {
      case "yarn":
        return "Milk Cotton Yarn";
      case "hardware":
        return "Hardware & Safety Eyes";
      case "packaging":
        return "Luxury Packaging";
      case "acc":
        return "Wax Seals & Accessories";
      default:
        return cat;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Control Bar */}
      <div className="cms-title cms-secondary">
        <div>
          <h1>Yarn &amp; supplies</h1>
          <p>Track quantities, costs and supplies running low.</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-2.5 size-3.5 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search materials or supplier..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="rounded-xl border border-white/80 bg-white/80 pl-9 pr-3 py-1.5 text-xs outline-none focus:border-lilac-deep"
            />
          </div>

          {/* Category Filter */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-white/80 bg-white/80 px-3 py-1.5 text-xs font-bold text-lilac-deep outline-none focus:border-lilac-deep"
          >
            <option value="all">All Categories ({inventory.length})</option>
            <option value="yarn">Yarn Spools</option>
            <option value="hardware">Hardware &amp; Eyes</option>
            <option value="packaging">Packaging &amp; Boxes</option>
            <option value="acc">Wax Seals &amp; Ribbon</option>
          </select>

          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="clay-primary liquid-btn rounded-full px-4 py-2 text-xs font-bold shadow-md inline-flex items-center gap-1.5"
          >
            <Plus className="size-3.5" /> {showAddForm ? "Cancel" : "Add Material"}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800 font-semibold">
          {statusMsg}
        </div>
      )}

      {/* Workshop Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="liquid-glass rounded-3xl p-4 border border-white/60">
          <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block">
            Supply Catalog Items
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-lilac-deep font-mono">
              {inventory.length}
            </span>
            <span className="text-xs text-muted-foreground">different materials</span>
          </div>
        </div>

        <div
          className={`liquid-glass rounded-3xl p-4 border ${lowStockItems.length > 0 ? "border-amber-300 bg-amber-50/40" : "border-white/60"}`}
        >
          <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block">
            Low Stock Alerts
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span
              className={`text-2xl font-black font-mono ${lowStockItems.length > 0 ? "text-amber-600" : "text-emerald-600"}`}
            >
              {lowStockItems.length}
            </span>
            <span className="text-xs text-muted-foreground">items below threshold</span>
          </div>
        </div>

        <div className="liquid-glass rounded-3xl p-4 border border-white/60">
          <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block">
            Material Inventory Value
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-foreground font-mono">
              ₹{totalValue.toLocaleString("en-IN")}
            </span>
            <span className="text-xs text-muted-foreground">estimated stock worth</span>
          </div>
        </div>
      </div>

      {/* Low Stock Warning Banner */}
      {lowStockItems.length > 0 && (
        <div className="rounded-3xl bg-amber-50 border border-amber-300 p-4 text-xs space-y-2">
          <div className="flex items-center gap-2 font-bold text-amber-900">
            <AlertTriangle className="size-4 text-amber-600 flex-shrink-0" />
            <span>
              Low Stock Warning — {lowStockItems.length} craft materials need reordering soon!
            </span>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            {lowStockItems.map((item) => (
              <span
                key={item.id}
                className="bg-white/80 border border-amber-200 text-amber-900 px-2.5 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1.5"
              >
                {item.colorHex && (
                  <span
                    className="size-2 rounded-full ring-1 ring-black/10"
                    style={{ backgroundColor: item.colorHex }}
                  />
                )}
                <strong>{item.name}</strong>: only {item.quantity} {item.unit} left (min:{" "}
                {item.minThreshold})
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Add New Material Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreateItem}
          className="liquid-glass rounded-3xl p-6 border border-white/80 shadow-md space-y-4 animate-in fade-in duration-200"
        >
          <div className="flex items-center justify-between pb-3 border-b border-white/60">
            <h3 className="font-display font-bold text-lilac-deep text-sm">
              Add Material to Workshop Supplies
            </h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-xs text-muted-foreground hover:text-lilac-deep"
            >
              Cancel
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-12 text-xs">
            <div className="sm:col-span-6">
              <label htmlFor="admin-field-10" className="block font-bold text-foreground mb-1">
                Material Name *
              </label>
              <input
                id="admin-field-10"
                type="text"
                required
                placeholder="e.g. Milk Cotton Yarn — Sky Blue"
                value={newItem.name}
                onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
                className="w-full rounded-xl border border-white/80 bg-white/90 px-3 py-2 text-xs font-semibold outline-none focus:border-lilac-deep"
              />
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="admin-field-11" className="block font-bold text-foreground mb-1">
                Category
              </label>
              <select
                id="admin-field-11"
                value={newItem.category}
                onChange={(e) =>
                  setNewItem({
                    ...newItem,
                    category: e.target.value as InventoryItem["category"],
                  })
                }
                className="w-full rounded-xl border border-white/80 bg-white/90 px-3 py-2 text-xs font-bold text-lilac-deep outline-none focus:border-lilac-deep"
              >
                <option value="yarn">Yarn Spool</option>
                <option value="hardware">Hardware &amp; Eyes</option>
                <option value="packaging">Packaging &amp; Box</option>
                <option value="acc">Wax Seals &amp; Ribbon</option>
              </select>
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="admin-field-12" className="block font-bold text-foreground mb-1">
                Unit
              </label>
              <input
                id="admin-field-12"
                type="text"
                placeholder="spools, pairs, pcs, boxes"
                value={newItem.unit}
                onChange={(e) => setNewItem({ ...newItem, unit: e.target.value })}
                className="w-full rounded-xl border border-white/80 bg-white/90 px-3 py-2 text-xs outline-none focus:border-lilac-deep"
              />
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="admin-field-13" className="block font-bold text-foreground mb-1">
                Current Quantity
              </label>
              <input
                id="admin-field-13"
                type="number"
                min="0"
                value={newItem.quantity}
                onChange={(e) => setNewItem({ ...newItem, quantity: Number(e.target.value) || 0 })}
                className="w-full rounded-xl border border-white/80 bg-white/90 px-3 py-2 text-xs font-bold outline-none focus:border-lilac-deep"
              />
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="admin-field-14" className="block font-bold text-foreground mb-1">
                Min. Threshold (Alert)
              </label>
              <input
                id="admin-field-14"
                type="number"
                min="1"
                value={newItem.minThreshold}
                onChange={(e) =>
                  setNewItem({ ...newItem, minThreshold: Number(e.target.value) || 1 })
                }
                className="w-full rounded-xl border border-white/80 bg-white/90 px-3 py-2 text-xs outline-none focus:border-lilac-deep"
              />
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="admin-field-15" className="block font-bold text-foreground mb-1">
                Cost Per Unit (₹)
              </label>
              <input
                id="admin-field-15"
                type="number"
                min="0"
                value={newItem.costPerUnit}
                onChange={(e) =>
                  setNewItem({ ...newItem, costPerUnit: Number(e.target.value) || 0 })
                }
                className="w-full rounded-xl border border-white/80 bg-white/90 px-3 py-2 text-xs outline-none focus:border-lilac-deep"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block font-bold text-foreground mb-1">Color (Hex/Swatch)</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={newItem.colorHex}
                  onChange={(e) => setNewItem({ ...newItem, colorHex: e.target.value })}
                  className="size-8 rounded-lg cursor-pointer border border-white/80 bg-white"
                />
                <input
                  type="text"
                  value={newItem.colorHex}
                  onChange={(e) => setNewItem({ ...newItem, colorHex: e.target.value })}
                  className="w-full rounded-xl border border-white/80 bg-white/90 px-2 py-2 text-xs font-mono outline-none focus:border-lilac-deep"
                />
              </div>
            </div>

            <div className="sm:col-span-12">
              <label htmlFor="admin-field-16" className="block font-bold text-foreground mb-1">
                Supplier / Vendor
              </label>
              <input
                id="admin-field-16"
                type="text"
                placeholder="e.g. Vardhman Premium, Ganga Soft, CraftSupplies Mumbai"
                value={newItem.supplier}
                onChange={(e) => setNewItem({ ...newItem, supplier: e.target.value })}
                className="w-full rounded-xl border border-white/80 bg-white/90 px-3 py-2 text-xs outline-none focus:border-lilac-deep"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="clay rounded-full px-4 py-1.5 text-xs font-bold text-muted-foreground hover:bg-white/60"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="clay-primary liquid-btn rounded-full px-5 py-1.5 text-xs font-bold shadow-md"
            >
              Save Supply Material
            </button>
          </div>
        </form>
      )}

      {/* Inventory Items Grid */}
      <div className="cms-supplies grid gap-4">
        {filteredItems.map((item) => {
          const isLow = item.quantity <= item.minThreshold;

          return (
            <div
              key={item.id}
              className={`liquid-glass rounded-3xl p-5 border transition-all shadow-sm space-y-3 ${
                isLow ? "border-amber-300 bg-amber-50/20" : "border-white/70"
              }`}
            >
              {/* Card Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  {item.colorHex ? (
                    <span
                      className="size-5 rounded-full ring-2 ring-white/80 shadow-sm flex-shrink-0"
                      style={{ backgroundColor: item.colorHex }}
                    />
                  ) : (
                    <div className="size-5 rounded-full bg-lilac/30 flex items-center justify-center flex-shrink-0">
                      <Boxes className="size-3 text-lilac-deep" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <h4
                      className="font-display font-bold text-foreground text-sm"
                      title={item.name}
                    >
                      {item.name}
                    </h4>
                    <span className="text-[10px] text-muted-foreground">
                      {getCategoryLabel(item.category)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (confirm(`Remove "${item.name}" from inventory?`)) {
                      deleteItem(item.id);
                    }
                  }}
                  className="text-muted-foreground hover:text-rose-600 transition-colors p-1"
                  title="Delete supply material"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>

              {/* Quantity Counter & Steppers */}
              <div className="cms-stock rounded-2xl bg-white/70 p-3 border border-white/80 flex items-center justify-between">
                <div>
                  <div className="flex items-baseline gap-1.5">
                    <span
                      className={`font-mono text-xl font-black ${isLow ? "text-amber-600" : "text-lilac-deep"}`}
                    >
                      {item.quantity}
                    </span>
                    <span className="text-xs font-semibold text-muted-foreground">{item.unit}</span>
                  </div>
                  {isLow && (
                    <span className="text-[10px] font-bold text-amber-700 inline-flex items-center gap-1">
                      <AlertCircle className="size-3 text-amber-600 inline shrink-0" />
                      <span>Low stock (min: {item.minThreshold})</span>
                    </span>
                  )}
                </div>

                {/* Steppers */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => adjustQuantity(item.id, -5)}
                    className="clay rounded-lg size-7 text-[11px] font-bold text-muted-foreground hover:bg-white flex items-center justify-center shadow-xs"
                    aria-label={"Subtract 5 · " + item.name}
                    title="Subtract 5"
                  >
                    -5
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustQuantity(item.id, -1)}
                    className="clay rounded-lg size-7 text-xs font-bold text-muted-foreground hover:bg-white flex items-center justify-center shadow-xs"
                    aria-label={"Subtract 1 · " + item.name}
                    title="Subtract 1"
                  >
                    -1
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustQuantity(item.id, 1)}
                    className="clay rounded-lg size-7 text-xs font-bold text-lilac-deep hover:bg-white flex items-center justify-center shadow-xs"
                    aria-label={"Add 1 · " + item.name}
                    title="Add 1"
                  >
                    +1
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustQuantity(item.id, 5)}
                    className="clay rounded-lg size-7 text-[11px] font-bold text-lilac-deep hover:bg-white flex items-center justify-center shadow-xs"
                    aria-label={"Add 5 · " + item.name}
                    title="Add 5"
                  >
                    +5
                  </button>
                </div>
              </div>

              {/* Bottom Specs: Supplier & Cost */}
              <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1 border-t border-white/50">
                <span>{item.supplier || "In-house Supply"}</span>
                <span className="font-semibold text-foreground">
                  ₹{item.costPerUnit}/{item.unit.replace(/s$/, "")} · Total ₹
                  {(item.quantity * item.costPerUnit).toLocaleString("en-IN")}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   REVIEWS & STORIES CMS COMPONENT
   ───────────────────────────────────────────────────────────── */
function ReviewsAdminSection() {
  const {
    reviews,
    addReview,
    updateReview,
    deleteReview,
    error: reviewError,
    retry: retryReviews,
    saving: savingReview,
  } = useReviews();
  const [showAddForm, setShowAddForm] = useState(false);
  const [filterCategory, setFilterCategory] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const [newReview, setNewReview] = useState({
    handle: "",
    location: "",
    item: "",
    category: "doll" as ReviewItem["category"],
    rating: 5,

    text: "",
    isApproved: true,
    isFeatured: true,
  });

  const filtered = useMemo(() => {
    return reviews.filter((r) => {
      const matchCat = filterCategory === "all" || r.category === filterCategory;
      const matchSearch =
        !searchQuery ||
        r.handle.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.item.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.text.toLowerCase().includes(searchQuery.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [reviews, filterCategory, searchQuery]);

  const avgRating = useMemo(() => {
    if (reviews.length === 0) return "—";
    const total = reviews.reduce((sum, r) => sum + r.rating, 0);
    return (total / reviews.length).toFixed(2);
  }, [reviews]);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReview.handle.trim() || !newReview.text.trim()) {
      alert("Please provide at least a customer handle and review text.");
      return;
    }

    const saved = await addReview({
      handle: newReview.handle.startsWith("@")
        ? newReview.handle.trim()
        : `@${newReview.handle.trim()}`,
      location: newReview.location.trim() || "India",
      item: newReview.item.trim() || "Handcrafted Crochet",
      category: newReview.category,
      rating: newReview.rating,

      text: newReview.text.trim(),

      isApproved: newReview.isApproved,
      isFeatured: newReview.isFeatured,
    });

    if (!saved) return;
    setNewReview({
      handle: "",
      location: "",
      item: "",
      category: "doll",
      rating: 5,

      text: "",
      isApproved: true,
      isFeatured: true,
    });
    setShowAddForm(false);
    setNotice("Review saved.");
    setTimeout(() => setNotice(null), 3500);
  };

  return (
    <div className="space-y-6">
      {reviewError && (
        <div className="cms-notice warning" role="alert">
          {reviewError}
          <button className="cms-button" onClick={retryReviews}>
            Retry
          </button>
        </div>
      )}
      <div className="cms-title cms-secondary">
        <div>
          <h1>Reviews</h1>
          <p>Manage the customer stories displayed in your shop.</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 size-3.5 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search reviews..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="rounded-xl border border-white/80 bg-white/80 pl-9 pr-3 py-1.5 text-xs outline-none focus:border-lilac-deep"
            />
          </div>

          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="rounded-xl border border-white/80 bg-white/80 px-3 py-1.5 text-xs font-bold text-lilac-deep outline-none focus:border-lilac-deep"
          >
            <option value="all">All Categories ({reviews.length})</option>
            <option value="doll">Dolls</option>
            <option value="bouquet">Bouquets &amp; Flowers</option>
            <option value="plushie">Plushies</option>
            <option value="keychain">Keychains</option>
            <option value="misc">Bookmarks &amp; Misc</option>
          </select>

          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="clay-primary liquid-btn rounded-full px-4 py-2 text-xs font-bold shadow-md inline-flex items-center gap-1.5"
          >
            <Plus className="size-3.5" /> {showAddForm ? "Close Form" : "Add Review"}
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800 font-semibold flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="size-3.5 text-emerald-700" />
            <span>{notice}</span>
          </span>
          <button onClick={() => setNotice(null)} className="text-emerald-700">
            <X className="size-4" />
          </button>
        </div>
      )}

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="liquid-glass rounded-2xl p-4 border border-white/60 text-center">
          <span className="font-display text-2xl font-black text-lilac-deep">{reviews.length}</span>
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mt-0.5">
            Total Reviews
          </p>
        </div>
        <div className="liquid-glass rounded-2xl p-4 border border-white/60 text-center">
          <span className="font-display text-2xl font-black text-amber-500 flex items-center justify-center gap-1">
            {avgRating} <Star className="size-4 fill-amber-400 text-amber-400" />
          </span>
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mt-0.5">
            Average Rating
          </p>
        </div>
        <div className="liquid-glass rounded-2xl p-4 border border-white/60 text-center">
          <span className="font-display text-2xl font-black text-emerald-600">
            {reviews.filter((r) => r.isApproved).length}
          </span>
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mt-0.5">
            Live / Approved
          </p>
        </div>
        <div className="liquid-glass rounded-2xl p-4 border border-white/60 text-center">
          <span className="font-display text-2xl font-black text-purple-600">
            {reviews.filter((r) => r.isFeatured).length}
          </span>
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mt-0.5">
            Featured Reviews
          </p>
        </div>
      </div>

      {/* Add Review Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="liquid-glass rounded-3xl p-6 border border-white/70 shadow-md space-y-4 text-xs animate-in fade-in"
        >
          <div className="flex items-center justify-between pb-3 border-b border-white/50">
            <h3 className="font-display text-sm font-bold text-lilac-deep">
              Add Customer Testimonial / Story
            </h3>
            <span className="text-[11px] text-muted-foreground">Will appear on /reviews</span>
          </div>

          <div className="grid gap-4 sm:grid-cols-12">
            <div className="sm:col-span-4">
              <label htmlFor="admin-field-17" className="block font-bold text-foreground mb-1">
                Customer Handle / Name *
              </label>
              <input
                id="admin-field-17"
                type="text"
                required
                placeholder="e.g. @ananya_r or Ananya Sharma"
                value={newReview.handle}
                onChange={(e) => setNewReview({ ...newReview, handle: e.target.value })}
                className="w-full rounded-xl border border-white/80 bg-white/90 px-3 py-2 outline-none focus:border-lilac-deep font-medium"
              />
            </div>

            <div className="sm:col-span-4">
              <label htmlFor="admin-field-18" className="block font-bold text-foreground mb-1">
                Location / City
              </label>
              <input
                id="admin-field-18"
                type="text"
                placeholder="e.g. Mumbai, Bengaluru, Delhi"
                value={newReview.location}
                onChange={(e) => setNewReview({ ...newReview, location: e.target.value })}
                className="w-full rounded-xl border border-white/80 bg-white/90 px-3 py-2 outline-none focus:border-lilac-deep"
              />
            </div>

            <div className="sm:col-span-4">
              <label htmlFor="admin-field-19" className="block font-bold text-foreground mb-1">
                Product Purchased
              </label>
              <input
                id="admin-field-19"
                type="text"
                placeholder="e.g. Custom Anime Doll, Pastel Bouquet"
                value={newReview.item}
                onChange={(e) => setNewReview({ ...newReview, item: e.target.value })}
                className="w-full rounded-xl border border-white/80 bg-white/90 px-3 py-2 outline-none focus:border-lilac-deep font-medium"
              />
            </div>

            <div className="sm:col-span-4">
              <label htmlFor="admin-field-20" className="block font-bold text-foreground mb-1">
                Category
              </label>
              <select
                id="admin-field-20"
                value={newReview.category}
                onChange={(e) =>
                  setNewReview({
                    ...newReview,
                    category: e.target.value as ReviewItem["category"],
                  })
                }
                className="w-full rounded-xl border border-white/80 bg-white/90 px-3 py-2 text-lilac-deep font-bold outline-none focus:border-lilac-deep"
              >
                <option value="doll">Doll</option>
                <option value="bouquet">Bouquet</option>
                <option value="plushie">Plushie</option>
                <option value="keychain">Keychain</option>
                <option value="misc">Bookmark / Misc</option>
              </select>
            </div>

            <div className="sm:col-span-4">
              <label className="block font-bold text-foreground mb-1">Rating (1 to 5 Stars)</label>
              <div className="flex items-center gap-1.5 pt-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    aria-label={star + " stars"}
                    onClick={() => setNewReview({ ...newReview, rating: star })}
                    className="p-1 hover:scale-110 transition-transform"
                  >
                    <Star
                      className={`size-5 ${
                        star <= newReview.rating
                          ? "fill-amber-400 text-amber-400"
                          : "text-slate-300 fill-slate-100"
                      }`}
                    />
                  </button>
                ))}
                <span className="ml-2 font-bold text-foreground">{newReview.rating} Stars</span>
              </div>
            </div>

            <div className="sm:col-span-4">
              <label className="inline-flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={newReview.isFeatured}
                  onChange={(e) => setNewReview({ ...newReview, isFeatured: e.target.checked })}
                />
                Feature on homepage
              </label>
            </div>

            <div className="sm:col-span-12">
              <label htmlFor="admin-field-22" className="block font-bold text-foreground mb-1">
                Review Experience &amp; Feedback *
              </label>
              <textarea
                id="admin-field-22"
                rows={3}
                required
                placeholder="Share what the customer loved about the custom stitching, packaging, or recipient's reaction..."
                value={newReview.text}
                onChange={(e) => setNewReview({ ...newReview, text: e.target.value })}
                className="w-full rounded-xl border border-white/80 bg-white/90 p-3 leading-relaxed outline-none focus:border-lilac-deep"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="clay rounded-full px-4 py-2 text-xs font-bold text-muted-foreground hover:text-foreground"
            >
              Cancel
            </button>
            <button
              disabled={savingReview}
              type="submit"
              className="clay-primary liquid-btn rounded-full px-6 py-2 text-xs font-bold shadow-md"
            >
              Publish Customer Review
            </button>
          </div>
        </form>
      )}

      {/* Reviews Cards List */}
      <div className="grid gap-4 sm:grid-cols-2">
        {filtered.map((rev) => (
          <div
            key={rev.id}
            className={`liquid-glass rounded-3xl p-5 border transition-all flex flex-col justify-between space-y-3 ${
              rev.isApproved ? "border-white/70" : "border-slate-300 opacity-70 bg-slate-50/50"
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/40">
                <div className="flex items-center gap-2">
                  <div className="flex text-amber-400">
                    {Array.from({ length: rev.rating }).map((_, i) => (
                      <Star key={i} className="size-3.5 fill-amber-400" />
                    ))}
                  </div>
                  <span className="font-bold text-xs text-foreground">{rev.handle}</span>
                </div>
                <span className="text-[10px] font-bold text-muted-foreground bg-white/60 px-2 py-0.5 rounded-full">
                  {rev.location} · {rev.category}
                </span>
              </div>

              <div className="mt-2.5">
                <span className="font-bold text-[11px] text-lilac-deep block mb-1">
                  Ordered: {rev.item}
                </span>
                <p className="text-xs text-foreground/90 italic leading-relaxed">"{rev.text}"</p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-white/40 text-[11px]">
              <span className="text-muted-foreground">{rev.date}</span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => updateReview(rev.id, { isApproved: !rev.isApproved })}
                  className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] transition-all ${
                    rev.isApproved
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-200 text-slate-700"
                  }`}
                >
                  {rev.isApproved ? "Live" : "Hidden"}
                </button>

                <button
                  type="button"
                  onClick={() => updateReview(rev.id, { isFeatured: !rev.isFeatured })}
                  className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] transition-all ${
                    rev.isFeatured
                      ? "bg-purple-100 text-purple-800"
                      : "bg-white/80 text-muted-foreground"
                  }`}
                >
                  {rev.isFeatured ? (
                    <span className="inline-flex items-center gap-1">
                      <Star className="size-2.5 fill-purple-700 text-purple-700 inline" />
                      <span>Featured</span>
                    </span>
                  ) : (
                    "Standard"
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (confirm(`Delete review from ${rev.handle}?`)) deleteReview(rev.id);
                  }}
                  className="p-1 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-full"
                  title="Delete review"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   COUPONS & PROMOTIONS CMS COMPONENT
   ───────────────────────────────────────────────────────────── */
function CouponsAdminSection() {
  const { coupons, addCoupon, updateCoupon, deleteCoupon, resetCoupons } = useCoupons();
  const [showAddForm, setShowAddForm] = useState(false);
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<"percentage" | "flat">("percentage");
  const [discountValue, setDiscountValue] = useState("10");
  const [minOrderValue, setMinOrderValue] = useState("999");
  const [description, setDescription] = useState("");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleCreateCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) {
      alert("Please enter a valid coupon code (e.g. ROYAL20).");
      return;
    }

    addCoupon({
      code: cleanCode,
      discountType,
      discountValue: Number(discountValue) || 0,
      minOrderValue: Number(minOrderValue) || 0,
      description:
        description.trim() ||
        `${discountValue}${discountType === "percentage" ? "%" : "₹"} discount on orders above ₹${minOrderValue}`,
      isActive: true,
      createdAt: new Date().toISOString(),
    });

    setCode("");
    setDescription("");
    setShowAddForm(false);
    setNotice(
      `Coupon code "${cleanCode}" created! Customers can apply it at checkout immediately.`,
    );
    setTimeout(() => setNotice(null), 3500);
  };

  const handleCopy = (couponCode: string) => {
    navigator.clipboard.writeText(couponCode);
    setCopiedCode(couponCode);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="cms-title cms-secondary">
        <div>
          <h1>Coupons</h1>
          <p>Create and manage checkout discounts.</p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="clay-primary liquid-btn rounded-full px-4 py-2 text-xs font-bold shadow-md inline-flex items-center gap-1.5"
          >
            <Plus className="size-3.5" /> {showAddForm ? "Close Form" : "Create Coupon"}
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800 font-semibold flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5">
            <Crown className="size-3.5 text-emerald-700" />
            <span>{notice}</span>
          </span>
          <button onClick={() => setNotice(null)} className="text-emerald-700">
            <X className="size-4" />
          </button>
        </div>
      )}

      {/* Add Coupon Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreateCoupon}
          className="liquid-glass rounded-3xl p-6 border border-white/70 shadow-md space-y-4 text-xs animate-in fade-in"
        >
          <div className="pb-3 border-b border-white/50">
            <h3 className="font-display text-sm font-bold text-lilac-deep">
              Create New Promotional Code
            </h3>
          </div>

          <div className="grid gap-4 sm:grid-cols-12">
            <div className="sm:col-span-4">
              <label htmlFor="admin-field-23" className="block font-bold text-foreground mb-1">
                Coupon Code *
              </label>
              <input
                id="admin-field-23"
                type="text"
                required
                placeholder="e.g. ROYAL15"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                className="w-full rounded-xl border border-white/80 bg-white/90 px-3 py-2 font-mono font-bold uppercase outline-none focus:border-lilac-deep"
              />
            </div>

            <div className="sm:col-span-4">
              <label htmlFor="admin-field-24" className="block font-bold text-foreground mb-1">
                Discount Type
              </label>
              <select
                id="admin-field-24"
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as Coupon["discountType"])}
                className="w-full rounded-xl border border-white/80 bg-white/90 px-3 py-2 font-bold text-lilac-deep outline-none focus:border-lilac-deep"
              >
                <option value="percentage">Percentage Discount (%)</option>
                <option value="flat">Flat Rupee Discount (₹)</option>
              </select>
            </div>

            <div className="sm:col-span-4">
              <label htmlFor="admin-field-25" className="block font-bold text-foreground mb-1">
                Discount Value {discountType === "percentage" ? "(%)" : "(₹)"} *
              </label>
              <input
                id="admin-field-25"
                type="number"
                required
                min={1}
                max={discountType === "percentage" ? 90 : 10000}
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="w-full rounded-xl border border-white/80 bg-white/90 px-3 py-2 font-bold outline-none focus:border-lilac-deep"
              />
            </div>

            <div className="sm:col-span-4">
              <label htmlFor="admin-field-26" className="block font-bold text-foreground mb-1">
                Minimum Cart Value (₹)
              </label>
              <input
                id="admin-field-26"
                type="number"
                min={0}
                value={minOrderValue}
                onChange={(e) => setMinOrderValue(e.target.value)}
                className="w-full rounded-xl border border-white/80 bg-white/90 px-3 py-2 outline-none focus:border-lilac-deep"
              />
            </div>

            <div className="sm:col-span-8">
              <label htmlFor="admin-field-27" className="block font-bold text-foreground mb-1">
                Description shown to customer
              </label>
              <input
                id="admin-field-27"
                type="text"
                placeholder="e.g. 15% off bespoke bouquets on orders above ₹1,499"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-white/80 bg-white/90 px-3 py-2 outline-none focus:border-lilac-deep"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="clay rounded-full px-4 py-2 text-xs font-bold text-muted-foreground hover:text-foreground"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="clay-primary liquid-btn rounded-full px-6 py-2 text-xs font-bold shadow-md"
            >
              Save &amp; Activate Coupon
            </button>
          </div>
        </form>
      )}

      {/* Coupons List */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {coupons.map((c) => (
          <div
            key={c.code}
            className={`liquid-glass rounded-3xl p-5 border relative overflow-hidden transition-all flex flex-col justify-between space-y-4 ${
              c.isActive
                ? "border-white/70 shadow-sm"
                : "border-slate-300 opacity-60 bg-slate-50/50"
            }`}
          >
            {/* Ticket Notch Aesthetic */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-black bg-lilac-deep text-white px-3 py-1 rounded-xl shadow-sm">
                    {c.code}
                  </span>
                  <button
                    onClick={() => handleCopy(c.code)}
                    className="clay rounded-lg p-1 text-muted-foreground hover:text-lilac-deep"
                    title="Copy code"
                  >
                    <Copy className="size-3" />
                  </button>
                  {copiedCode === c.code && (
                    <span className="text-[10px] text-emerald-700 font-bold">Copied!</span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => updateCoupon(c.code, { isActive: !c.isActive })}
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                    c.isActive ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-700"
                  }`}
                >
                  {c.isActive ? "Active" : "Disabled"}
                </button>
              </div>

              <div>
                <span className="font-extrabold text-sm text-foreground block">
                  {c.discountType === "percentage"
                    ? `${c.discountValue}% OFF`
                    : `₹${c.discountValue} FLAT OFF`}
                </span>
                <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                  {c.description}
                </p>
              </div>

              <div className="pt-2 text-[11px] text-muted-foreground">
                Min. Order:{" "}
                <strong className="text-foreground">
                  ₹{c.minOrderValue.toLocaleString("en-IN")}
                </strong>
              </div>
            </div>

            <div className="pt-3 border-t border-white/50 flex items-center justify-between text-[11px]">
              <span className="text-emerald-700 font-semibold flex items-center gap-1">
                <CheckCircle2 className="size-3" /> Ready at Checkout
              </span>
              <button
                onClick={() => {
                  if (confirm(`Delete coupon code "${c.code}"?`)) deleteCoupon(c.code);
                }}
                className="text-rose-500 hover:text-rose-700 p-1"
                title="Delete coupon"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   CUSTOMERS & CUSTOMERS CRM COMPONENT
   ───────────────────────────────────────────────────────────── */
function CustomersAdminSection({ orders }: { orders: DbOrder[] }) {
  const [search, setSearch] = useState("");

  const patrons = useMemo(() => {
    const patronMap: Record<
      string,
      {
        name: string;
        phone: string;
        totalOrders: number;
        totalSpent: number;
        lastOrderDate: string;
        address: string;
        pincode: string;
        recentItems: string[];
      }
    > = Object.create(null);

    orders.forEach((ord) => {
      const cleanPhone = ord.phone ? ord.phone.replace(/[^\d]/g, "") : "";
      const key = cleanPhone || ord.customer_name.trim().toLowerCase();

      if (!patronMap[key]) {
        patronMap[key] = {
          name: ord.customer_name,
          phone: ord.phone,
          totalOrders: 0,
          totalSpent: 0,
          lastOrderDate: ord.created_at,
          address: ord.address,
          pincode: ord.pincode,
          recentItems: [],
        };
      }

      patronMap[key]!.totalOrders += 1;
      if (ord.payment_status === "paid") patronMap[key]!.totalSpent += ord.amount_total || 0;

      if (new Date(ord.created_at) > new Date(patronMap[key]!.lastOrderDate)) {
        patronMap[key]!.lastOrderDate = ord.created_at;
        patronMap[key]!.address = ord.address;
        patronMap[key]!.pincode = ord.pincode;
      }

      (ord.order_items || []).forEach((item) => {
        const patron = patronMap[key];
        if (patron && !patron.recentItems.includes(item.product_name)) {
          patron.recentItems.push(item.product_name);
        }
      });
    });

    return Object.values(patronMap).sort((a, b) => b.totalSpent - a.totalSpent);
  }, [orders]);

  const filteredCustomers = useMemo(() => {
    if (!search) return patrons;
    const s = search.toLowerCase();
    return patrons.filter(
      (p) =>
        p.name.toLowerCase().includes(s) ||
        p.phone?.includes(s) ||
        p.address?.toLowerCase().includes(s) ||
        p.pincode?.includes(s),
    );
  }, [patrons, search]);

  const repeatCustomers = patrons.filter((p) => p.totalOrders > 1);
  const totalLTV = patrons.reduce((acc, curr) => acc + curr.totalSpent, 0);
  const avgLTV = patrons.length > 0 ? Math.round(totalLTV / patrons.length) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="cms-title cms-secondary">
        <div>
          <h1>Customers</h1>
          <p>Browse customer details and paid order totals.</p>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-2.5 size-3.5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search by name, phone or city"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="rounded-xl border border-white/80 bg-white/80 pl-9 pr-3 py-1.5 text-xs outline-none focus:border-lilac-deep"
          />
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="liquid-glass rounded-2xl p-4 border border-white/60 text-center">
          <span className="font-display text-2xl font-black text-lilac-deep">{patrons.length}</span>
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mt-0.5">
            Customers
          </p>
        </div>
        <div className="liquid-glass rounded-2xl p-4 border border-white/60 text-center">
          <span className="font-display text-2xl font-black text-purple-600">
            {repeatCustomers.length}
          </span>
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mt-0.5">
            Returning (
            {patrons.length > 0 ? Math.round((repeatCustomers.length / patrons.length) * 100) : 0}%)
          </p>
        </div>
        <div className="liquid-glass rounded-2xl p-4 border border-white/60 text-center">
          <span className="font-display text-2xl font-black text-emerald-600">
            ₹{avgLTV.toLocaleString("en-IN")}
          </span>
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mt-0.5">
            Avg Customer LTV
          </p>
        </div>
        <div className="liquid-glass rounded-2xl p-4 border border-white/60 text-center">
          <span className="font-display text-2xl font-black text-amber-500">
            {patrons.length > 0 && patrons[0]
              ? `₹${patrons[0].totalSpent.toLocaleString("en-IN")}`
              : "₹0"}
          </span>
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mt-0.5">
            Top Customer Spend
          </p>
        </div>
      </div>

      {/* Customer Directory Cards */}
      {filteredCustomers.length === 0 ? (
        <div className="liquid-glass rounded-3xl p-8 text-center text-xs text-muted-foreground">
          No customer records match your search query.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredCustomers.map((patron, i) => {
            let phoneClean = patron.phone.replace(/[^\d]/g, "");
            if (phoneClean.length === 10) phoneClean = `91${phoneClean}`;

            return (
              <div
                key={i}
                className="liquid-glass rounded-3xl p-5 border border-white/60 shadow-sm flex flex-col justify-between space-y-4 hover:shadow-md transition-all"
              >
                <div>
                  <div className="flex items-center justify-between pb-3 border-b border-white/40">
                    <div className="flex items-center gap-2.5">
                      <div className="size-9 rounded-full bg-lilac-deep text-white font-black text-sm flex items-center justify-center shadow-sm">
                        {patron.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <h4 className="font-bold text-xs text-foreground">{patron.name}</h4>
                        <p className="text-[10px] text-muted-foreground">+91 {patron.phone}</p>
                      </div>
                    </div>

                    {patron.totalOrders > 1 && (
                      <span className="bg-purple-100 text-purple-800 text-[10px] font-black px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                        <Crown className="size-2.5 text-purple-700" /> VIP Customer
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 my-3 p-2.5 rounded-2xl bg-white/60 text-xs">
                    <div>
                      <span className="text-[10px] text-muted-foreground block">Total Spend</span>
                      <span className="font-extrabold text-emerald-700">
                        ₹{patron.totalSpent.toLocaleString("en-IN")}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-muted-foreground block">Orders Placed</span>
                      <span className="font-extrabold text-foreground">
                        {patron.totalOrders} {patron.totalOrders === 1 ? "order" : "orders"}
                      </span>
                    </div>
                  </div>

                  <div className="text-[11px] space-y-1 text-muted-foreground">
                    <p className="line-clamp-2 leading-relaxed">
                      <strong className="text-foreground">Address:</strong> {patron.address} (PIN:{" "}
                      {patron.pincode})
                    </p>
                    {patron.recentItems.length > 0 && (
                      <p className="line-clamp-1 pt-1">
                        <strong className="text-foreground">Creations:</strong>{" "}
                        {patron.recentItems.join(", ")}
                      </p>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-white/40 flex items-center justify-between">
                  <span className="text-[10px] text-muted-foreground">
                    Last:{" "}
                    {new Date(patron.lastOrderDate).toLocaleDateString("en-IN", {
                      month: "short",
                      day: "numeric",
                    })}
                  </span>

                  <a
                    href={`tel:${phoneClean}`}
                    className="clay rounded-full px-3 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1 shadow-sm"
                    title={`Call patron ${patron.name}`}
                  >
                    <Phone className="size-3" /> Call Customer
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   STORE & ANNOUNCEMENT CMS COMPONENT
   ───────────────────────────────────────────────────────────── */
function StoreSettingsAdminSection() {
  const { settings, updateSettings, resetSettings } = useStoreSettings();
  const [draft, setDraft] = useState(settings);
  const [savedMsg, setSavedMsg] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const handleSave = () => {
    updateSettings(draft);
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 3000);
  };

  return (
    <div className="liquid-glass rounded-3xl p-6 border border-white/60 space-y-6">
      <div className="cms-title cms-secondary">
        <div>
          <h1>Store &amp; banner</h1>
          <p className="text-xs text-muted-foreground">
            Preview your announcement and manage order availability.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              if (window.confirm("Restore the default settings and announcement?")) resetSettings();
            }}
            className="clay rounded-full px-3 py-1.5 text-xs font-bold text-muted-foreground hover:text-foreground"
          >
            Reset Defaults
          </button>
          <button
            onClick={handleSave}
            className="clay-primary liquid-btn rounded-full px-5 py-2 text-xs font-bold shadow-md inline-flex items-center gap-1.5"
          >
            <Save className="size-3.5" /> Save changes
          </button>
        </div>
      </div>

      {savedMsg && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800 font-semibold flex items-center gap-2">
          <CheckCircle2 className="size-4 text-emerald-600" />
          Settings saved in this browser. Check the storefront to confirm the update.
        </div>
      )}

      {/* Live Announcement Banner Preview */}
      <div className="space-y-2">
        <label className="block text-xs font-bold text-muted-foreground uppercase tracking-wider">
          Announcement preview
        </label>
        <div className="relative overflow-hidden bg-lilac-deep text-white rounded-2xl p-3 text-center text-xs shadow-md">
          <div className="flex flex-wrap items-center justify-center gap-2">
            {draft.announcementBadge && (
              <span className="skeu-badge text-[10px]">{draft.announcementBadge}</span>
            )}
            <span className="font-medium">{draft.announcementText}</span>
            {draft.announcementLink && (
              <span className="font-semibold underline underline-offset-4 cursor-pointer">
                {draft.announcementLinkLabel || "How to order →"}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Form Fields */}
      <div className="grid gap-4 sm:grid-cols-12 text-xs">
        {/* Announcement Text */}
        <div className="sm:col-span-8">
          <label htmlFor="store-announcement" className="block font-bold text-foreground mb-1">
            Announcement message
          </label>
          <textarea
            id="store-announcement"
            rows={2}
            value={draft.announcementText}
            onChange={(e) => setDraft({ ...draft, announcementText: e.target.value })}
            className="w-full rounded-xl border border-white/80 bg-white/90 px-3 py-2 text-xs outline-none focus:border-lilac-deep font-medium"
          />
        </div>

        {/* Announcement Badge */}
        <div className="sm:col-span-4">
          <label htmlFor="admin-field-28" className="block font-bold text-foreground mb-1">
            Badge Text
          </label>
          <input
            id="admin-field-28"
            type="text"
            placeholder="e.g. Limited slots"
            value={draft.announcementBadge}
            onChange={(e) => setDraft({ ...draft, announcementBadge: e.target.value })}
            className="w-full rounded-xl border border-white/80 bg-white/90 px-3 py-2 text-xs outline-none focus:border-lilac-deep"
          />
        </div>

        {/* Link URL */}
        <div className="sm:col-span-6">
          <label htmlFor="admin-field-29" className="block font-bold text-foreground mb-1">
            Link Destination
          </label>
          <input
            id="admin-field-29"
            type="text"
            placeholder="e.g. /how-to-order or /dolls"
            value={draft.announcementLink}
            onChange={(e) => setDraft({ ...draft, announcementLink: e.target.value })}
            className="w-full rounded-xl border border-white/80 bg-white/90 px-3 py-2 text-xs outline-none focus:border-lilac-deep"
          />
        </div>

        {/* Link Label */}
        <div className="sm:col-span-6">
          <label htmlFor="admin-field-30" className="block font-bold text-foreground mb-1">
            Link Action Label
          </label>
          <input
            id="admin-field-30"
            type="text"
            placeholder="e.g. How to order →"
            value={draft.announcementLinkLabel}
            onChange={(e) => setDraft({ ...draft, announcementLinkLabel: e.target.value })}
            className="w-full rounded-xl border border-white/80 bg-white/90 px-3 py-2 text-xs outline-none focus:border-lilac-deep"
          />
        </div>

        {/* Store Order Acceptance Toggle */}
        <div className="sm:col-span-12 rounded-2xl bg-white/60 p-4 border border-white/70 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h4 className="font-bold text-foreground text-sm">Accept new orders</h4>
            <p className="text-muted-foreground text-xs mt-0.5">
              Pause checkout when you need a break from new orders.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDraft({ ...draft, isStoreOpen: !draft.isStoreOpen })}
            className={`rounded-full px-4 py-2 text-xs font-black transition-all ${
              draft.isStoreOpen
                ? "bg-emerald-500 text-white shadow-md"
                : "bg-rose-500 text-white shadow-md"
            }`}
          >
            {draft.isStoreOpen ? (
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-emerald-200 animate-pulse inline-block" />
                <span>Orders open</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-rose-200 inline-block" />
                <span>Orders paused</span>
              </span>
            )}
          </button>
        </div>

        {/* Free Shipping Threshold */}
        <div className="sm:col-span-6">
          <label htmlFor="admin-field-31" className="block font-bold text-foreground mb-1">
            Free Delivery Threshold (₹)
          </label>
          <input
            id="admin-field-31"
            type="number"
            value={draft.freeShippingThreshold}
            onChange={(e) =>
              setDraft({ ...draft, freeShippingThreshold: Number(e.target.value) || 0 })
            }
            className="w-full rounded-xl border border-white/80 bg-white/90 px-3 py-2 text-xs outline-none focus:border-lilac-deep"
          />
        </div>

        {/* Customer Support Number */}
        <div className="sm:col-span-6">
          <label htmlFor="admin-field-32" className="block font-bold text-foreground mb-1">
            Customer support number
          </label>
          <input
            id="admin-field-32"
            type="text"
            placeholder="e.g. 919876543210"
            value={draft.supportPhone}
            onChange={(e) => setDraft({ ...draft, supportPhone: e.target.value })}
            className="w-full rounded-xl border border-white/80 bg-white/90 px-3 py-2 text-xs outline-none focus:border-lilac-deep font-mono"
          />
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   SETTINGS COMPONENT
   ───────────────────────────────────────────────────────────── */
function SettingsAdminSection({
  userEmail,
  checking,
  orderError,
  catalogError,
  retry,
}: {
  userEmail: string | null;
  checking: boolean;
  orderError: boolean;
  catalogError: boolean;
  retry: () => void;
}) {
  const { available: checkoutReady, check } = useCheckoutStatus();
  return (
    <div>
      <div className="cms-title">
        <div>
          <h1>Settings</h1>
          <p>Account access and store connections</p>
        </div>
        <button
          className="cms-button"
          disabled={checking}
          onClick={() => {
            retry();
            check();
          }}
        >
          <RefreshCw size={16} />
          {checking ? "Checking…" : "Check connections"}
        </button>
      </div>
      <div className="cms-connections">
        <section className="cms-panel">
          <ShieldCheck />
          <h2>Administrator</h2>
          <strong>{userEmail}</strong>
          <p>
            This account has access to the store dashboard. Review staff permissions with your
            Supabase administrator.
          </p>
          <Link to="/profile" className="cms-button">
            My profile <ArrowRight size={14} />
          </Link>
        </section>
        <section className="cms-panel">
          <Package />
          <h2>Store data</h2>
          <p>Connection status reflects the most recent requests for orders and products.</p>
          <div aria-live="polite">
            {[
              ["Orders", orderError],
              ["Product catalogue", catalogError],
            ].map(([label, failed]) => {
              const available = isSupabaseConfigured && !failed;
              return (
                <div key={String(label)} className="cms-connection-row">
                  <strong>{label}</strong>
                  <span
                    className={
                      "cms-status " + (checking ? "" : available ? "delivered" : "pending")
                    }
                  >
                    {checking ? "Checking" : available ? "Available" : "Unavailable"}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
        <section className="cms-panel">
          <IndianRupee />
          <h2>Razorpay</h2>
          <div className="cms-connection-row w-full" role="status">
            <strong>Online checkout</strong>
            <span className={"cms-status " + (checkoutReady ? "delivered" : "pending")}>
              {checkoutReady === null ? "Checking" : checkoutReady ? "Configured" : "Paused"}
            </span>
          </div>
          {checkoutReady === false && (
            <p>
              Customers can request a quote. Check order availability, server keys and the checkout
              migration.
            </p>
          )}
          <p>
            Check transactions, refunds and payment provider settings in Razorpay. This panel does
            not test live charges.
          </p>
          <a
            className="cms-button"
            href="https://dashboard.razorpay.com/"
            target="_blank"
            rel="noreferrer"
          >
            Open Razorpay <ExternalLink size={15} />
          </a>
        </section>
      </div>
    </div>
  );
}
