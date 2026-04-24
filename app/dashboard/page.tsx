// This is an async Server Component — it runs on the server for every request,
// fetching fresh data from Supabase before the page renders. The loading.tsx
// skeleton is shown automatically while this function is executing.

import { createClient } from "@/lib/supabase/server";
import { DashboardClient } from "./_components/DashboardClient";
import type { Quote } from "./_lib/metrics";

export const metadata = {
  title: "Dashboard | 3PL Market Intelligence",
};

export default async function DashboardPage() {
  const supabase = await createClient();

  // Fetch all quotes, ordered by created_at ascending so the trend chart
  // displays chronologically without needing a client-side sort.
  const { data, error } = await supabase
    .from("quotes")
    .select("*")
    .order("created_at", { ascending: true });

  if (error) {
    // Surface the error in the UI rather than silently failing.
    return (
      <main className="min-h-screen bg-zinc-950 px-6 py-10">
        <div className="rounded-xl border border-red-800 bg-red-950/40 px-6 py-5 text-sm text-red-400">
          <p className="font-semibold">Failed to load quotes from Supabase</p>
          <p className="mt-1 font-mono text-xs opacity-70">{error.message}</p>
          <p className="mt-2 text-xs text-red-500">
            Check that your .env.local credentials are correct and that RLS
            policies allow the authenticated user to read the quotes table.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main>
      <DashboardClient
        initialQuotes={(data ?? []) as Quote[]}
        fetchedAt={new Date().toISOString()}
      />
    </main>
  );
}
