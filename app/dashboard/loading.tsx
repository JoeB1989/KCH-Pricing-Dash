// Shown by Next.js automatically while page.tsx is fetching data from Supabase.
// Mirrors the layout of DashboardClient so there's no layout shift on load.
export default function DashboardLoading() {
  return (
    <div className="min-h-screen bg-zinc-950 px-6 py-10">
      {/* Header skeleton */}
      <div className="mb-8 flex items-start justify-between">
        <div className="space-y-2">
          <div className="h-7 w-72 animate-pulse rounded-md bg-zinc-800" />
          <div className="h-4 w-48 animate-pulse rounded-md bg-zinc-800" />
        </div>
        <div className="h-9 w-28 animate-pulse rounded-lg bg-zinc-800" />
      </div>

      {/* KPI card skeletons */}
      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="flex items-start gap-4 rounded-xl border border-zinc-800 bg-zinc-900 p-5"
          >
            <div className="h-10 w-10 animate-pulse rounded-lg bg-zinc-800" />
            <div className="space-y-2">
              <div className="h-4 w-24 animate-pulse rounded bg-zinc-800" />
              <div className="h-7 w-16 animate-pulse rounded bg-zinc-800" />
              <div className="h-3 w-32 animate-pulse rounded bg-zinc-800" />
            </div>
          </div>
        ))}
      </div>

      {/* Chart panel skeletons */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
            <div className="mb-1 h-4 w-40 animate-pulse rounded bg-zinc-800" />
            <div className="mb-5 h-3 w-64 animate-pulse rounded bg-zinc-800" />
            <div className="h-[280px] animate-pulse rounded-lg bg-zinc-800" />
          </div>
        ))}
      </div>
    </div>
  );
}
