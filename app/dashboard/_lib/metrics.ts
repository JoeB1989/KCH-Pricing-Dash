// =============================================================================
// metrics.ts — Pure data transformation functions for the dashboard
//
// All functions take the raw Quote[] array from Supabase and return
// chart-ready data. No Supabase calls happen here — just math and grouping.
// =============================================================================

// Mirrors the columns in the Supabase `quotes` table.
export interface Quote {
  id: string;
  created_at: string;       // ISO 8601 timestamp — set to the actual quote date during CSV upload
  origin_city: string;
  origin_state: string;
  dest_city: string;
  dest_state: string;
  kma_region: string;
  equipment_type: string;
  bid_price: number;
  win_rate_status: boolean; // true = win, false = loss
  margin: number | null;    // decimal, e.g. 0.15 = 15%
  load_to_truck_ratio: number | null;
}

// --- Output shapes for the three KPI cards ---
export interface KpiMetrics {
  totalQuotes: number;
  avgMarginPct: number | null; // percentage, e.g. 15.2 — null if no margin data
  overallWinRatePct: number;   // percentage, e.g. 62.5
}

// --- Output shape for the Win Rate trend line chart ---
export interface WinRatePoint {
  weekLabel: string;   // X-axis label: "Mar 11"
  weekKey: string;     // Sort key: "2024-03-11"
  winRate: number;     // Y-axis value: percentage, e.g. 57.1
  wins: number;        // shown in tooltip
  total: number;       // shown in tooltip
}

// --- Output shape for the Margin by KMA Region bar chart ---
export interface RegionMargin {
  region: string;      // X-axis label
  avgMargin: number;   // Y-axis value: percentage, e.g. 14.8
  count: number;       // number of quotes with margin data (shown in tooltip)
}

// =============================================================================
// computeKpis
//
// Straightforward aggregation over the whole dataset.
//   totalQuotes   = count of all rows
//   avgMarginPct  = mean of non-null margin values, converted to %
//   overallWinRatePct = (# true win_rate_status) / total * 100
// =============================================================================
export function computeKpis(quotes: Quote[]): KpiMetrics {
  const total = quotes.length;
  if (total === 0) return { totalQuotes: 0, avgMarginPct: null, overallWinRatePct: 0 };

  const wins = quotes.filter((q) => q.win_rate_status).length;
  const overallWinRatePct = (wins / total) * 100;

  const marginsWithData = quotes
    .filter((q) => q.margin !== null)
    .map((q) => q.margin as number);

  const avgMarginPct =
    marginsWithData.length > 0
      ? (marginsWithData.reduce((a, b) => a + b, 0) / marginsWithData.length) * 100
      : null;

  return { totalQuotes: total, avgMarginPct, overallWinRatePct };
}

// =============================================================================
// computeWinRateTrend
//
// HOW THE GROUPING WORKS:
//
//   Goal: show how win rate changes week over week on a line chart.
//
//   1. Bucket each quote by the Monday of its `created_at` week.
//      We work in UTC throughout to avoid timezone-shift bugs.
//      Example: a quote created on Thursday 2024-03-14 → bucket "2024-03-11"
//              (the Monday of that week)
//
//   2. Accumulate wins and total count per bucket:
//      { "2024-03-11": { wins: 4, total: 7 } }
//
//   3. Compute win rate per bucket:
//      winRate = (wins / total) * 100  →  57.1%
//
//   4. Sort buckets chronologically (ascending) so the line flows left → right.
//
//   5. Format the bucket key into a short display label for the X-axis:
//      "2024-03-11" → "Mar 11"
//
//   Result: [{ weekLabel: "Mar 11", winRate: 57.1, wins: 4, total: 7 }, ...]
// =============================================================================
export function computeWinRateTrend(quotes: Quote[]): WinRatePoint[] {
  // Accumulator: weekKey → { wins, total }
  const buckets: Record<string, { wins: number; total: number }> = {};

  for (const q of quotes) {
    const weekKey = getUTCWeekStart(q.created_at);
    if (!buckets[weekKey]) buckets[weekKey] = { wins: 0, total: 0 };
    buckets[weekKey].total += 1;
    if (q.win_rate_status) buckets[weekKey].wins += 1;
  }

  return Object.entries(buckets)
    .sort(([a], [b]) => a.localeCompare(b)) // chronological sort on ISO date strings
    .map(([weekKey, { wins, total }]) => ({
      weekKey,
      weekLabel: formatWeekLabel(weekKey),
      winRate: parseFloat(((wins / total) * 100).toFixed(1)),
      wins,
      total,
    }));
}

// =============================================================================
// computeMarginByRegion
//
// HOW THE GROUPING WORKS:
//
//   Goal: compare average gross margin across KMA regions on a bar chart.
//
//   1. Iterate all quotes. For each quote that has a non-null margin value,
//      push that margin into a list keyed by the quote's kma_region.
//      Quotes with null margin are skipped — they had no margin data in the CSV.
//
//      Example accumulator after processing:
//      { "Southeast": [0.12, 0.15, 0.18], "Southwest": [0.10, 0.14] }
//
//   2. For each region, compute:
//      avgMargin = (sum of margins / count) * 100  → percentage
//
//   3. Filter out any region that had zero quotes with margin data.
//
//   4. Sort descending by avgMargin — highest-margin regions appear first,
//      making it easy to spot which lanes are most profitable.
//
//   Result: [{ region: "Southeast", avgMargin: 15.0, count: 3 }, ...]
// =============================================================================
export function computeMarginByRegion(quotes: Quote[]): RegionMargin[] {
  // Accumulator: region → list of margin decimals
  const regionMargins: Record<string, number[]> = {};

  for (const q of quotes) {
    if (q.margin === null) continue; // skip quotes with no margin data
    if (!regionMargins[q.kma_region]) regionMargins[q.kma_region] = [];
    regionMargins[q.kma_region].push(q.margin);
  }

  return Object.entries(regionMargins)
    .filter(([, margins]) => margins.length > 0)
    .map(([region, margins]) => ({
      region,
      avgMargin: parseFloat(
        ((margins.reduce((a, b) => a + b, 0) / margins.length) * 100).toFixed(2)
      ),
      count: margins.length,
    }))
    .sort((a, b) => b.avgMargin - a.avgMargin); // highest margin first
}

// --- Helpers ---

/**
 * Returns the ISO date string for the Monday of the week containing `isoTimestamp`.
 * All arithmetic is done in UTC to avoid DST/timezone-shift bugs.
 *
 * Example: "2024-03-14T10:30:00Z" (Thursday) → "2024-03-11" (Monday)
 */
function getUTCWeekStart(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  const utcDay = date.getUTCDay(); // 0=Sun, 1=Mon, ..., 6=Sat
  const daysToMonday = utcDay === 0 ? -6 : 1 - utcDay;
  const monday = new Date(date);
  monday.setUTCDate(date.getUTCDate() + daysToMonday);
  return monday.toISOString().split("T")[0]; // "2024-03-11"
}

/**
 * Formats a "YYYY-MM-DD" week key into a short display label.
 * Uses a local Date constructor (not UTC) to avoid off-by-one display issues.
 *
 * Example: "2024-03-11" → "Mar 11"
 */
function formatWeekLabel(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
