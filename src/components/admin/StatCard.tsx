import { type LucideIcon } from "lucide-react";

interface StatCardProps {
  title: string;
  value: string;
  icon: LucideIcon;
  accent?: string;
  subtitle?: string;
}

export function StatCard({
  title,
  value,
  icon: Icon,
  accent = "bg-lilac/30 text-lilac-deep",
  subtitle,
}: StatCardProps) {
  return (
    <div className="rounded-2xl bg-white p-4 shadow-xs border border-slate-200">
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-semibold text-slate-600">{title}</p>
          <p className="text-xl sm:text-2xl font-bold tracking-tight tabular-nums break-words text-slate-900">
            {value}
          </p>
          {subtitle && <p className="text-[11px] text-muted-foreground">{subtitle}</p>}
        </div>
        <div
          className={`size-9 rounded-xl ${accent} flex items-center justify-center shadow-sm flex-shrink-0`}
        >
          <Icon className="size-5" />
        </div>
      </div>
    </div>
  );
}
