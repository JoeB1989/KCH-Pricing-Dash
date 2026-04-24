"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, FileText, TrendingUp, Trophy } from "lucide-react";
import { KpiCard } from "./KpiCard";
import { WinRateTrendChart } from "./WinRateTrendChart";
import { MarginByRegionChart } from "./MarginByRegionChart";
import {
  computeKpis,
  computeWinRateTrend,
  computeMarginByRegion,
  type Quote,
} from "../_lib/metrics";

interface Props {
  initialQuotes: Quote[];
  fetchedAt: string; // ISO string — passed from the server so client shows "as of" time
}

export function DashboardClient({ initialQuotes, fetchedAt }: Props) {
  const router = useRouter();
  // useTransition tracks when router.refresh() is re-rendering the server component.
  // isPending becomes true the moment refresh is called and false when new data lands.
  const [isPending, startTransition] = useTransition();

  const [lastFetchedAt, setLastFetchedAt] = useState(fetchedAt);

  function handleRefresh() {
    startTransition(() => {
      // router.refresh() tells Next.js to re-run the server component (page.tsx),
      // which re-fetches from Supabase and streams fresh data back to this client.
      // No full page reload — only the server component subtree is re-executed.
      router.refresh();
    });
    setLastFetchedAt(new Date().toISOString());
  }

  // Derive all chart data from the quotes. These are pure, synchronous transforms —
  // no additional network calls. See _lib/metrics.ts for the grouping logic.
  const kpis     = computeKpis(initialQuotes);
  const trend    = computeWinRateTrend(initialQuotes);
  const byRegion = computeMarginByRegion(initialQuotes);

  const lastUpdated = new Date(lastFetchedAt).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="min-h-screen bg-zinc-950 px-6 py-10 text-zinc-100">
      {/* ── Header ── */}
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-100">
            Market Intelligence Dashboard
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            {initialQuotes.length.toLocaleString()} quotes · last updated at {lastUpdated}
          </p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={isPending}
          className="flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm font-medium text-zinc-300 transition-colors hover:border-zinc-600 hover:bg-zinc-800 disabled:opacity-50"
        >
          <RefreshCw
            className={`h-4 w-4 ${isPending ? "animate-spin" : ""}`}
            strokeWidth={2}
          />
          {isPending ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      {/* ── KPI Cards ── */}
      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard
          label="Total Quotes"
          value={kpis.totalQuotes.toLocaleString()}
          subtext="All time"
          icon={FileText}
          accentClass="bg-blue-500/10 text-blue-400"
        />
        <KpiCard
          label="Average Margin"
          value={
            kpis.avgMarginPct !== null
              ? `${kpis.avgMarginPct.toFixed(2)}%`
              : "—"
          }
          subtext={
            kpis.avgMarginPct !== null
              ? "Across quotes with margin data"
              : "No margin data uploaded yet"
          }
          icon={TrendingUp}
          accentClass="bg-emerald-500/10 text-emerald-400"
        />
        <KpiCard
          label="Overall Win Rate"
          value={`${kpis.overallWinRatePct.toFixed(1)}%`}
          subtext={`${initialQuotes.filter((q) => q.win_rate_status).length} wins of ${kpis.totalQuotes} quotes`}
          icon={Trophy}
          accentClass="bg-amber-500/10 text-amber-400"
        />
      </div>

      {/* ── Charts ── */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartPanel
          title="Win Rate Trend"
          description="Weekly win rate (%) over time — grouped by week start (Monday)"
        >
          <WinRateTrendChart data={trend} />
        </ChartPanel>

        <ChartPanel
          title="Average Margin by KMA Region"
          description="Mean gross margin per Key Market Area — sorted highest to lowest"
        >
          <MarginByRegionChart data={byRegion} />
        </ChartPanel>
      </div>
    </div>
  );
}

function ChartPanel({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
      <h2 className="text-sm font-semibold text-zinc-100">{title}</h2>
      <p className="mb-5 mt-0.5 text-xs text-zinc-500">{description}</p>
      {children}
    </div>
  );
}
