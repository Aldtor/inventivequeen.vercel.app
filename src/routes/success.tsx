import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Check, CheckCircle, Package, RefreshCw, Truck } from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { supabase, type DbOrder } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/success")({
  component: SuccessPage,
  validateSearch: (search: Record<string, unknown>) => ({
    orderId: typeof search["orderId"] === "string" ? search["orderId"] : "",
    orderNumber: typeof search["orderNumber"] === "string" ? search["orderNumber"] : "",
  }),
  head: () => ({
    meta: [{ title: "Order status — Inventive Queen" }, { name: "robots", content: "noindex" }],
  }),
});

const steps = ["Placed", "Crafting", "Dispatched", "Delivered"];
const stage = { pending: 0, confirmed: 0, crafting: 1, shipped: 2, delivered: 3, cancelled: 0 };
type Receipt = Pick<
  DbOrder,
  | "id"
  | "order_number"
  | "status"
  | "payment_status"
  | "amount_total"
  | "address"
  | "pincode"
  | "customer_name"
>;

function SuccessPage() {
  const { orderId } = Route.useSearch();
  const { user, loading } = useAuth();
  return (
    <SiteLayout>
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="liquid-glass p-8 sm:p-12">
          {loading ? (
            <p role="status">Checking your account…</p>
          ) : orderId && user ? (
            <OrderSummary key={user.id + orderId} orderId={orderId} userId={user.id} />
          ) : (
            <>
              <h1 className="shop-serif text-3xl">Order status</h1>
              <p className="mt-3 text-muted-foreground">
                {user
                  ? "Open My orders to choose an order to track."
                  : "Sign in to view your orders and payment status."}
              </p>
            </>
          )}
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/orders" className="pill violet">
              <Truck />
              My orders
            </Link>
            <Link to="/contact" className="pill frost">
              Contact us
            </Link>
          </div>
        </div>
      </div>
    </SiteLayout>
  );
}

function OrderSummary({ orderId, userId }: { orderId: string; userId: string }) {
  const [order, setOrder] = useState<Receipt | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  // The receipt only displays the saved status. Opening a link must never confirm a payment.
  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from("orders")
          .select(
            "id, order_number, status, payment_status, amount_total, address, pincode, customer_name",
          )
          .eq("id", orderId)
          .eq("user_id", userId)
          .maybeSingle();
        if (active) setOrder(error ? null : data);
      } catch {
        if (active) setOrder(null);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [orderId, userId, attempt]);

  if (loading) return <p role="status">Checking order status…</p>;
  const paid = order?.payment_status === "paid";
  const cancelled = order?.status === "cancelled";
  const complete = paid && !cancelled;
  const pending = order?.payment_status === "pending" && !cancelled;
  const title = !order
    ? "Order details unavailable"
    : cancelled
      ? "Order cancelled"
      : complete
        ? "Thank you for your order!"
        : pending
          ? "Payment pending"
          : order.payment_status === "refunded"
            ? "Payment refunded"
            : "Payment incomplete";
  const Icon = complete ? CheckCircle : Package;
  return (
    <div aria-live="polite">
      <Icon size={48} className={complete ? "mx-auto text-emerald-700" : "mx-auto text-primary"} />
      <h1 className="shop-serif mt-4 text-3xl sm:text-4xl">{title}</h1>
      {order ? (
        <>
          <p className="mt-3 text-muted-foreground">
            Order <strong>{order.order_number}</strong>
          </p>
          <dl className="my-6 space-y-3 rounded-2xl border bg-white p-4 text-left text-sm">
            <div className="flex flex-wrap justify-between gap-2">
              <dt>Payment status</dt>
              <dd className="font-semibold capitalize">{order.payment_status}</dd>
            </div>
            <div className="flex flex-wrap justify-between gap-2">
              <dt>Total</dt>
              <dd className="font-semibold">₹{order.amount_total.toLocaleString("en-IN")}</dd>
            </div>
            {complete && order.address && (
              <div className="border-t pt-3">
                <dt className="mb-1 font-semibold">Delivering to</dt>
                <dd>
                  {order.customer_name} · {order.address}, {order.pincode}
                </dd>
              </div>
            )}
          </dl>
          {complete && (
            <ol aria-label="Order progress" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {steps.map((step, i) => (
                <li
                  key={step}
                  aria-current={i === stage[order.status] ? "step" : undefined}
                  className="text-sm font-medium"
                >
                  <span
                    className={`mx-auto mb-1 grid size-9 place-items-center rounded-full ${i <= stage[order.status] ? "bg-primary text-white" : "bg-secondary"}`}
                  >
                    {i < stage[order.status] ? <Check size={18} /> : i + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
          )}
        </>
      ) : (
        <p className="mt-3 text-muted-foreground">
          We couldn’t load this order. Check My orders or contact us for help.
        </p>
      )}
      {pending && (
        <p className="text-sm">
          We’re waiting for confirmation. If you’ve already paid, check the status again before
          making another payment.
        </p>
      )}
      {(!order || pending) && (
        <button className="pill frost mt-4" onClick={() => setAttempt((a) => a + 1)}>
          <RefreshCw />
          Check again
        </button>
      )}
    </div>
  );
}
