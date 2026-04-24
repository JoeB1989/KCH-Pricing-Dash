"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { DB_COLUMNS, transformRow, type ColumnMapping, type CsvRows } from "./types";

const BATCH_SIZE = 100;
const PREVIEW_ROWS = 10;

interface UploadResult {
  inserted: number;
  skipped: number;
  errors: string[];
}

interface Props {
  csvRows: CsvRows;
  mapping: ColumnMapping;
  onBack: () => void;
}

type UploadState = "idle" | "uploading" | "done";

export function ReviewStep({ csvRows, mapping, onBack }: Props) {
  const [uploadState, setUploadState] = useState<UploadState>("idle");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<UploadResult | null>(null);

  // Pre-transform all rows once for preview and for upload
  const { transformed, skippedCount } = useMemo(() => {
    const transformed: Record<string, unknown>[] = [];
    let skipped = 0;
    for (const row of csvRows) {
      const t = transformRow(row, mapping);
      if (t) transformed.push(t);
      else skipped++;
    }
    return { transformed, skippedCount: skipped };
  }, [csvRows, mapping]);

  const mappedColumns = DB_COLUMNS.filter((c) => mapping[c.key]);
  const previewRows = transformed.slice(0, PREVIEW_ROWS);

  const handleUpload = async () => {
    setUploadState("uploading");
    setProgress(0);

    const supabase = createClient();
    const errors: string[] = [];
    let inserted = 0;

    const batches: Record<string, unknown>[][] = [];
    for (let i = 0; i < transformed.length; i += BATCH_SIZE) {
      batches.push(transformed.slice(i, i + BATCH_SIZE));
    }

    for (let i = 0; i < batches.length; i++) {
      const { error } = await supabase.from("quotes").insert(batches[i]);
      if (error) {
        errors.push(`Batch ${i + 1}: ${error.message}`);
      } else {
        inserted += batches[i].length;
      }
      setProgress(Math.round(((i + 1) / batches.length) * 100));
    }

    setResult({ inserted, skipped: skippedCount + (transformed.length - inserted), errors });
    setUploadState("done");
  };

  if (uploadState === "done" && result) {
    return <UploadSummary result={result} onReset={() => window.location.reload()} />;
  }

  return (
    <div className="mt-6">
      {/* Stats bar */}
      <div className="mb-4 flex flex-wrap gap-3">
        <Stat label="Total CSV rows" value={csvRows.length} />
        <Stat label="Rows ready to upload" value={transformed.length} color="blue" />
        {skippedCount > 0 && (
          <Stat label="Rows skipped (parse errors)" value={skippedCount} color="amber" />
        )}
      </div>

      {skippedCount > 0 && (
        <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800">
          {skippedCount} row{skippedCount !== 1 ? "s were" : " was"} skipped because required
          fields could not be parsed (e.g. missing bid price or unrecognized win/loss value).
        </div>
      )}

      {/* Preview table */}
      <h2 className="mb-2 text-sm font-medium text-zinc-700">
        Preview — first {Math.min(PREVIEW_ROWS, transformed.length)} rows
      </h2>
      <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
        <table className="w-full text-xs">
          <thead className="bg-zinc-50 text-left font-medium uppercase tracking-wide text-zinc-500">
            <tr>
              {mappedColumns.map((col) => (
                <th key={col.key} className="whitespace-nowrap px-4 py-2">
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {previewRows.map((row, i) => (
              <tr key={i} className="hover:bg-zinc-50">
                {mappedColumns.map((col) => (
                  <td key={col.key} className="whitespace-nowrap px-4 py-2 text-zinc-700">
                    {formatCell(col.key, row[col.key])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {transformed.length > PREVIEW_ROWS && (
        <p className="mt-1 text-xs text-zinc-400">
          … and {transformed.length - PREVIEW_ROWS} more rows
        </p>
      )}

      {/* Upload progress */}
      {uploadState === "uploading" && (
        <div className="mt-6">
          <div className="mb-1 flex items-center justify-between text-xs text-zinc-500">
            <span>Uploading…</span>
            <span>{progress}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200">
            <div
              className="h-2 rounded-full bg-blue-500 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      <div className="mt-6 flex justify-between">
        <button
          onClick={onBack}
          disabled={uploadState === "uploading"}
          className="rounded-lg border border-zinc-300 px-5 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-40"
        >
          ← Back
        </button>
        <button
          onClick={handleUpload}
          disabled={uploadState === "uploading" || transformed.length === 0}
          className="rounded-lg bg-blue-600 px-6 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-40"
        >
          {uploadState === "uploading"
            ? "Uploading…"
            : `Upload ${transformed.length.toLocaleString()} rows`}
        </button>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  color = "zinc",
}: {
  label: string;
  value: number;
  color?: "zinc" | "blue" | "amber";
}) {
  const colors = {
    zinc:  "bg-zinc-100 text-zinc-700",
    blue:  "bg-blue-50 text-blue-700",
    amber: "bg-amber-50 text-amber-700",
  };
  return (
    <div className={`rounded-lg px-4 py-2 ${colors[color]}`}>
      <p className="text-xl font-semibold">{value.toLocaleString()}</p>
      <p className="text-xs">{label}</p>
    </div>
  );
}

function UploadSummary({
  result,
  onReset,
}: {
  result: UploadResult;
  onReset: () => void;
}) {
  const hasErrors = result.errors.length > 0;
  return (
    <div className="mt-6 rounded-xl border border-zinc-200 bg-white p-8">
      <div className="mb-6 flex items-center gap-3">
        {hasErrors ? (
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 text-amber-600 text-xl">
            ⚠
          </span>
        ) : (
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-green-100 text-green-600 text-xl">
            ✓
          </span>
        )}
        <h2 className="text-lg font-semibold text-zinc-800">
          {hasErrors ? "Upload completed with errors" : "Upload complete"}
        </h2>
      </div>

      <div className="flex flex-wrap gap-4 mb-6">
        <Stat label="Rows inserted" value={result.inserted} color="blue" />
        {result.skipped > 0 && (
          <Stat label="Rows skipped" value={result.skipped} color="amber" />
        )}
      </div>

      {hasErrors && (
        <div className="mb-6 rounded-md bg-red-50 p-4 text-sm text-red-700 space-y-1">
          <p className="font-medium">Errors:</p>
          {result.errors.map((e, i) => (
            <p key={i}>{e}</p>
          ))}
        </div>
      )}

      <button
        onClick={onReset}
        className="rounded-lg bg-blue-600 px-6 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
      >
        Upload another file
      </button>
    </div>
  );
}

function formatCell(colKey: string, value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (colKey === "win_rate_status") return value ? "Win" : "Loss";
  if (colKey === "bid_price") return `$${Number(value).toLocaleString("en-US", { minimumFractionDigits: 2 })}`;
  if (colKey === "margin" && value !== null) return `${(Number(value) * 100).toFixed(2)}%`;
  return String(value);
}
