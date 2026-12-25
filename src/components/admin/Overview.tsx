import { useMemo, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Clock3,
  IndianRupee,
  ReceiptText,
  ShoppingBag,
} from "lucide-react";
import type { DbOrder } from "@/lib/supabase";
import { StatCard } from "./StatCard";
import { RevenueChart } from "./RevenueChart";
import { OrderStatusChart } from "./OrderStatusChart";
import { getMetrics, rupees, type Period } from "./metrics";
import type { OpenSection } from "./sections";

export function Overview({ orders, go }: { orders: DbOrder[]; go: OpenSection }) {
  const [period, setPeriod] = useState<Period>("30");
  const { included, amount, average, paidCount, open, series, top } = useMemo(
    () => getMetrics(orders, period),
    [orders, period],
  );
  const paid = paidCount + (paidCount === 1 ? " paid order" : " paid orders");
  return (
    <div className="cms-overview">
      <div className="cms-title">
        <div>
          <h1>Overview</h1>
          <p>
            {new Date().toLocaleDateString("en-IN", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
              timeZone: "Asia/Kolkata",
            })}
          </p>
        </div>
        <div className="cms-segment" aria-label="Reporting period" role="group">
          <CalendarDays size={16} />
          {(
            [
              ["7", "7 days"],
              ["30", "30 days"],
              ["all", "All time"],
            ] as const
          ).map(([id, name]) => (
            <button key={id} aria-pressed={id === period} onClick={() => setPeriod(id)}>
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="cms-stats" aria-live="polite">
        <StatCard
          title="Paid revenue"
          icon={IndianRupee}
          value={rupees(amount)}
          accent="iris"
          subtitle={paid}
        />
        <StatCard
          title="Orders"
          icon={ShoppingBag}
          value={String(included.length)}
          accent="sky"
          subtitle="All payment states"
        />
        <StatCard
          title="In progress"
          icon={Clock3}
          value={String(open)}
          accent="peach"
          subtitle="Awaiting dispatch"
        />
        <StatCard
          title="Average order"
          icon={ReceiptText}
          value={rupees(average)}
          accent="mint"
          subtitle="Per paid order"
        />
      </div>
      <div className="cms-columns">
        <RevenueChart series={series} total={amount} />
        <OrderStatusChart orders={included} />
        <section className="cms-panel cms-recent">
          <div className="cms-panel-top">
            <h2>Recent orders</h2>
            <button onClick={() => go("orders")}>
              View all <ArrowRight size={15} />
            </button>
          </div>
          {included.length ? (
            <div>
              {included.slice(0, 5).map((o) => (
                <button key={o.id} className="cms-recent-line" onClick={() => go("orders", o.id)}>
                  <span className="cms-monogram">{o.customer_name[0]?.toUpperCase() || "·"}</span>
                  <span>
                    <strong>{o.customer_name}</strong>
                    <small>{o.order_number}</small>
                  </span>
                  <span className={"cms-status " + o.status}>{o.status}</span>
                  <b>{rupees(o.amount_total)}</b>
                </button>
              ))}
            </div>
          ) : (
            <p className="cms-empty">No orders in this period.</p>
          )}
        </section>
        <section className="cms-panel cms-leaders">
          <div className="cms-panel-top">
            <h2>Top products</h2>
            <span>Units sold</span>
          </div>
          {top.length ? (
            top.map((item) => (
              <div key={item.id} className="cms-top-line">
                <img src={item.image} alt="" />
                <span>
                  <strong>{item.name}</strong>
                  <small>{rupees(item.amount)}</small>
                </span>
                <b>{item.units}</b>
              </div>
            ))
          ) : (
            <p className="cms-empty">Items from paid orders will appear here.</p>
          )}
        </section>
      </div>
    </div>
  );
}
