import type { LucideIcon } from "lucide-react";

interface Props {
  label: string;
  value: string;
  subtext?: string;
  icon: LucideIcon;
  accentClass: string; // Tailwind bg color for the icon badge, e.g. "bg-blue-500/10 text-blue-500"
}

export function KpiCard({ label, value, subtext, icon: Icon, accentClass }: Props) {
  return (
    <div className="flex items-start gap-4 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <div className={`rounded-lg p-2.5 ${accentClass}`}>
        <Icon className="h-5 w-5" strokeWidth={1.75} />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">{label}</p>
        <p className="mt-0.5 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
          {value}
        </p>
        {subtext && (
          <p className="mt-0.5 text-xs text-zinc-400 dark:text-zinc-500">{subtext}</p>
        )}
      </div>
    </div>
  );
}
