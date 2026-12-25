import type { LucideIcon } from "lucide-react";
interface StatCardProps {
  title: string;
  value: string;
  icon: LucideIcon;
  accent: string;
  subtitle: string;
}
export function StatCard({ title, value, icon: Icon, accent, subtitle }: StatCardProps) {
  return (
    <div className="cms-panel cms-stat">
      <div>
        <span className={accent}>
          <Icon size={18} />
        </span>
        {title}
      </div>
      <strong className={value.length > 10 ? "long-value" : ""}>{value}</strong>
      <small>{subtitle}</small>
    </div>
  );
}
