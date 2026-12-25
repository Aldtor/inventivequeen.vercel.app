import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { rupees } from "./metrics";

const compact = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });
export function RevenueChart({
  series,
  total,
}: {
  series: { date: string; revenue: number }[];
  total: number;
}) {
  return (
    <section className="cms-panel cms-chart">
      <div className="cms-panel-top">
        <h2>Revenue</h2>
        <span className="cms-key">
          <i />
          Paid orders
        </span>
      </div>
      {total > 0 ? (
        <div className="cms-plot">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <AreaChart data={series} margin={{ top: 10, right: 14, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="sales-purple" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#a782ef" stopOpacity={0.46} />
                  <stop offset="100%" stopColor="#b997f6" stopOpacity={0.03} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="#e9e6f0" strokeDasharray="4 5" />
              <XAxis
                dataKey="date"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#706b83", fontSize: 12 }}
                tickMargin={10}
                minTickGap={22}
                interval="preserveStartEnd"
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                width={56}
                tick={{ fill: "#706b83", fontSize: 11 }}
                tickFormatter={(v) => "₹" + compact.format(v)}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: 14,
                  border: "1px solid #e7e0ed",
                  boxShadow: "0 5px 18px #4b236311",
                  fontSize: 13,
                }}
                formatter={(v) => [rupees(Number(v)), "Revenue"]}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="#8053c5"
                strokeWidth={2.8}
                fill="url(#sales-purple)"
                isAnimationActive={false}
                dot={series.length <= 7 ? { r: 3, fill: "white", strokeWidth: 2 } : false}
                activeDot={{ r: 5 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="cms-empty">Revenue will appear here when a payment is recorded.</p>
      )}
    </section>
  );
}
