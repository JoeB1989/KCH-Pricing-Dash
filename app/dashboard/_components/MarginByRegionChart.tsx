"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import type { RegionMargin } from "../_lib/metrics";

// Color gradient: darker blue for lower margins, brighter for higher
const BAR_COLORS = [
  "#3b82f6", // blue-500
  "#6366f1", // indigo-500
  "#8b5cf6", // violet-500
  "#a855f7", // purple-500
  "#ec4899", // pink-500
  "#14b8a6", // teal-500
  "#f59e0b", // amber-500
  "#10b981", // emerald-500
];

interface Props {
  data: RegionMargin[];
}

export function MarginByRegionChart({ data }: Props) {
  if (data.length === 0) {
    return (
      <div className="flex h-[280px] items-center justify-center">
        <p className="text-sm text-zinc-500">
          No margin data available. Ensure your CSV includes a margin column.
        </p>
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#3f3f46" strokeOpacity={0.4} vertical={false} />
        <XAxis
          dataKey="region"
          tick={{ fill: "#a1a1aa", fontSize: 11 }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tickFormatter={(v) => `${v}%`}
          tick={{ fill: "#a1a1aa", fontSize: 12 }}
          axisLine={false}
          tickLine={false}
          width={42}
        />
        <Tooltip content={<MarginTooltip />} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
        <Bar dataKey="avgMargin" radius={[4, 4, 0, 0]} maxBarSize={56}>
          {data.map((_, index) => (
            <Cell
              key={`cell-${index}`}
              fill={BAR_COLORS[index % BAR_COLORS.length]}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

function MarginTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  const { region, avgMargin, count } = payload[0].payload as RegionMargin;
  return (
    <div className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-medium text-zinc-200">{region}</p>
      <p style={{ color: payload[0].fill }}>Avg Margin: {avgMargin.toFixed(2)}%</p>
      <p className="text-zinc-400">
        {count} quote{count !== 1 ? "s" : ""} with margin data
      </p>
    </div>
  );
}
