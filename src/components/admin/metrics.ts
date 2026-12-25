import type { DbOrder } from "@/lib/supabase";
import { getOrderItemImageUrl } from "@/lib/order-utils";

export type Period = "7" | "30" | "all";
const shopDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
export const rupees = (value: number) =>
  "₹" + value.toLocaleString("en-IN", { maximumFractionDigits: 2 });
// Avoid relying on the punctuation or field order of a particular browser locale.
function dayKey(date: Date) {
  const fields = Object.fromEntries(
    shopDate.formatToParts(date).map(({ type, value }) => [type, value]),
  );
  return [fields["year"], fields["month"], fields["day"]].join("-");
}
const dayMs = 86_400_000;

export function getMetrics(orders: DbOrder[], period: Period, now = new Date()) {
  const today = dayKey(now);
  const start =
    period === "all" ? null : dayKey(new Date(now.getTime() - (Number(period) - 1) * dayMs));
  const included = orders.filter((o) => {
    if (!start) return true;
    const day = dayKey(new Date(o.created_at));
    return day >= start && day <= today;
  });
  const paid = included.filter((o) => o.payment_status === "paid");
  const amount = paid.reduce((sum, o) => sum + o.amount_total, 0);
  const open = included.filter((o) =>
    ["pending", "confirmed", "crafting"].includes(o.status),
  ).length;
  const sales = new Map<
    string,
    { id: string; image: string; name: string; units: number; amount: number }
  >();
  const byMonth =
    !start &&
    paid.some((o) => dayKey(new Date(o.created_at)) < dayKey(new Date(now.getTime() - 89 * dayMs)));
  const buckets = new Map<string, number>();
  if (!byMonth) {
    const days = period === "all" ? 90 : Number(period);
    for (let i = days - 1; i >= 0; i--) buckets.set(dayKey(new Date(now.getTime() - i * dayMs)), 0);
  }
  for (const order of paid) {
    const date = dayKey(new Date(order.created_at));
    const key = byMonth ? date.slice(0, 7) : date;
    buckets.set(key, (buckets.get(key) ?? 0) + order.amount_total);
    for (const item of order.order_items ?? []) {
      const id = item.product_id || item.product_name;
      const product = sales.get(id) ?? {
        id,
        name: item.product_name,
        image: getOrderItemImageUrl(item),
        units: 0,
        amount: 0,
      };
      product.units += item.quantity;
      product.amount += item.unit_price * item.quantity;
      sales.set(id, product);
    }
  }
  if (byMonth) {
    const first = [...buckets.keys()].sort()[0];
    if (first) {
      const cursor = new Date(first + "-01T00:00:00Z");
      while (cursor.toISOString().slice(0, 7) <= today.slice(0, 7)) {
        const key = cursor.toISOString().slice(0, 7);
        if (!buckets.has(key)) buckets.set(key, 0);
        cursor.setUTCMonth(cursor.getUTCMonth() + 1);
      }
    }
  }
  const label = new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    month: "short",
    ...(byMonth ? { year: "2-digit" } : { day: "numeric" }),
  });
  const series = [...buckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, revenue]) => ({
      date: label.format(new Date(date + (byMonth ? "-01" : "") + "T00:00:00Z")),
      revenue,
    }));
  return {
    included,
    amount,
    paidCount: paid.length,
    average: paid.length ? amount / paid.length : 0,
    open,
    series,
    top: [...sales.values()].sort((a, b) => b.units - a.units || b.amount - a.amount).slice(0, 5),
  };
}
