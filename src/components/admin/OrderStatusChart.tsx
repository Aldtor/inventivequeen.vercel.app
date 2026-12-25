import type { DbOrder, OrderStatus } from "@/lib/supabase";

const colors: Record<OrderStatus, string> = {
  pending: "#edac54",
  confirmed: "#80a0ea",
  crafting: "#9063d8",
  shipped: "#da84ae",
  delivered: "#46ab94",
  cancelled: "#c9c5d4",
};
export function OrderStatusChart({ orders }: { orders: DbOrder[] }) {
  const statuses = (Object.keys(colors) as OrderStatus[]).map((name) => {
    const n = orders.filter((o) => o.status === name).length;
    return { name, n, color: colors[name] };
  });
  let end = 0;
  const segments = statuses
    .filter((s) => s.n)
    .map((s) => {
      const from = end;
      end += (s.n * 360) / orders.length;
      const gap = from === 0 && end === 360 ? 0 : Math.min(2, (end - from) / 4);
      return (
        s.color +
        " " +
        from +
        "deg " +
        (end - gap) +
        "deg,white " +
        (end - gap) +
        "deg " +
        end +
        "deg"
      );
    });
  return (
    <section className="cms-panel cms-breakdown">
      <div className="cms-panel-top">
        <h2>Order status</h2>
      </div>
      <div className="cms-ring-wrap">
        <div
          className="cms-ring"
          style={{
            background: segments.length ? "conic-gradient(" + segments.join(",") + ")" : "#efecf4",
          }}
        >
          <div>
            <strong>{orders.length}</strong>
            <small>Orders</small>
          </div>
        </div>
        <ul>
          {statuses.map((s) => (
            <li key={s.name}>
              <i style={{ background: s.color }} />
              {s.name}
              <b>{s.n}</b>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
