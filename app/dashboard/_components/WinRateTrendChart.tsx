"use client";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import type { WinRatePoint } from "../_lib/metrics";

interface Props {
  data: WinRatePoint[];
}

export function WinRateTrendChart({ data }: Props) {
  if (data.length === 0) {
    return <EmptyState message="No quote data to display yet." />;
  }

  if (data.length === 1) {
    return <EmptyState message="Need quotes across at least 2 weeks to show a trend." />;
  }

  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#3f3f46" strokeOpacity={0.4} />
        <XAxis
          dataKey="weekLabel"
          tick={{ fill: "#a1a1aa", fontSize: 12 }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          domain={[0, 100]}
          tickFormatter={(v) => `${v}%`}
          tick={{ fill: "#a1a1aa", fontSize: 12 }}
          axisLine={false}
          tickLine={false}
          width={42}
        />
        {/* 50% reference line — visual break-even for win rate */}
        <ReferenceLine
          y={50}
          stroke="#71717a"
          strokeDasharray="4 4"
          label={{ value: "50%", fill: "#71717a", fontSize: 11, position: "insideTopRight" }}
        />
        <Tooltip content={<WinRateTooltip />} />
        <Line
          type="monotone"
          dataKey="winRate"
          stroke="#3b82f6"
          strokeWidth={2.5}
          dot={{ r: 4, fill: "#3b82f6", strokeWidth: 0 }}
          activeDot={{ r: 6, fill: "#60a5fa" }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

function WinRateTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  const { winRate, wins, total } = payload[0].payload as WinRatePoint;
  return (
    <div className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-medium text-zinc-200">Week of {label}</p>
      <p className="text-blue-400">Win Rate: {winRate.toFixed(1)}%</p>
      <p className="text-zinc-400">
        {wins} win{wins !== 1 ? "s" : ""} / {total} quote{total !== 1 ? "s" : ""}
      </p>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex h-[280px] items-center justify-center">
      <p className="text-sm text-zinc-500">{message}</p>
    </div>
  );
}
