"use client";

import { useState } from "react";
import { DB_COLUMNS, type ColumnMapping } from "./types";

interface Props {
  csvHeaders: string[];
  initialMapping: ColumnMapping;
  rowCount: number;
  onConfirm: (mapping: ColumnMapping) => void;
  onBack: () => void;
}

export function ColumnMapper({
  csvHeaders,
  initialMapping,
  rowCount,
  onConfirm,
  onBack,
}: Props) {
  const [mapping, setMapping] = useState<ColumnMapping>(initialMapping);
  const [submitted, setSubmitted] = useState(false);

  const requiredCols = DB_COLUMNS.filter((c) => c.required);
  const unmappedRequired = requiredCols.filter((c) => !mapping[c.key]);

  const handleSelect = (dbCol: keyof ColumnMapping, csvHeader: string) => {
    setMapping((prev) => ({
      ...prev,
      [dbCol]: csvHeader === "" ? undefined : csvHeader,
    }));
  };

  const handleConfirm = () => {
    setSubmitted(true);
    if (unmappedRequired.length > 0) return;
    onConfirm(mapping);
  };

  return (
    <div className="mt-6">
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-zinc-500">
          <span className="font-medium text-zinc-700">{rowCount.toLocaleString()}</span>{" "}
          rows detected. Map your CSV columns to the database fields below.
        </p>
        <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs text-zinc-600">
          {csvHeaders.length} CSV columns found
        </span>
      </div>

      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-zinc-50 text-left text-xs font-medium uppercase tracking-wide text-zinc-500">
            <tr>
              <th className="px-5 py-3">Database Column</th>
              <th className="px-5 py-3">Required</th>
              <th className="px-5 py-3">Hint</th>
              <th className="px-5 py-3">Map to CSV Column</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {DB_COLUMNS.map((col) => {
              const isUnmapped = submitted && col.required && !mapping[col.key];
              return (
                <tr key={col.key} className={isUnmapped ? "bg-red-50" : ""}>
                  <td className="px-5 py-3 font-mono text-xs text-zinc-700">
                    {col.key}
                  </td>
                  <td className="px-5 py-3">
                    {col.required ? (
                      <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">
                        Required
                      </span>
                    ) : (
                      <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-500">
                        Optional
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-zinc-400">{col.hint}</td>
                  <td className="px-5 py-3">
                    <select
                      value={mapping[col.key] ?? ""}
                      onChange={(e) => handleSelect(col.key, e.target.value)}
                      className={[
                        "w-full rounded-md border px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500",
                        isUnmapped
                          ? "border-red-400 bg-red-50"
                          : "border-zinc-300 bg-white",
                      ].join(" ")}
                    >
                      <option value="">— not mapped —</option>
                      {csvHeaders.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                    {isUnmapped && (
                      <p className="mt-1 text-xs text-red-600">
                        This field is required.
                      </p>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {submitted && unmappedRequired.length > 0 && (
        <p className="mt-3 rounded-md bg-red-50 px-4 py-2 text-sm text-red-700">
          Please map all required fields before continuing (
          {unmappedRequired.map((c) => c.label).join(", ")}).
        </p>
      )}

      <div className="mt-6 flex justify-between">
        <button
          onClick={onBack}
          className="rounded-lg border border-zinc-300 px-5 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50"
        >
          ← Back
        </button>
        <button
          onClick={handleConfirm}
          className="rounded-lg bg-blue-600 px-6 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700"
        >
          Preview &amp; Upload →
        </button>
      </div>
    </div>
  );
}
