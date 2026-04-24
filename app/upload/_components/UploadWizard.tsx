"use client";

import { useState } from "react";
import { DropZone } from "./DropZone";
import { ColumnMapper } from "./ColumnMapper";
import { ReviewStep } from "./ReviewStep";
import { autoMap, type ColumnMapping, type CsvRows } from "./types";

type Step = "upload" | "map" | "review";

const STEPS: { key: Step; label: string }[] = [
  { key: "upload", label: "Upload" },
  { key: "map",    label: "Map Columns" },
  { key: "review", label: "Preview & Upload" },
];

export function UploadWizard() {
  const [step, setStep] = useState<Step>("upload");
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRows, setCsvRows] = useState<CsvRows>([]);
  const [mapping, setMapping] = useState<ColumnMapping>({});

  const handleParsed = (headers: string[], rows: CsvRows) => {
    setCsvHeaders(headers);
    setCsvRows(rows);
    setMapping(autoMap(headers));
    setStep("map");
  };

  const handleMappingConfirmed = (m: ColumnMapping) => {
    setMapping(m);
    setStep("review");
  };

  const currentIndex = STEPS.findIndex((s) => s.key === step);

  return (
    <div>
      {/* Step indicator */}
      <nav className="flex items-center gap-0">
        {STEPS.map((s, i) => {
          const isDone    = i < currentIndex;
          const isCurrent = i === currentIndex;
          return (
            <div key={s.key} className="flex items-center">
              <div className="flex items-center gap-2">
                <span
                  className={[
                    "flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold",
                    isDone
                      ? "bg-blue-600 text-white"
                      : isCurrent
                      ? "border-2 border-blue-600 text-blue-600"
                      : "border-2 border-zinc-300 text-zinc-400",
                  ].join(" ")}
                >
                  {isDone ? "✓" : i + 1}
                </span>
                <span
                  className={[
                    "text-sm font-medium",
                    isCurrent ? "text-zinc-800" : isDone ? "text-zinc-600" : "text-zinc-400",
                  ].join(" ")}
                >
                  {s.label}
                </span>
              </div>
              {i < STEPS.length - 1 && (
                <div
                  className={[
                    "mx-4 h-px w-12",
                    i < currentIndex ? "bg-blue-600" : "bg-zinc-200",
                  ].join(" ")}
                />
              )}
            </div>
          );
        })}
      </nav>

      {step === "upload" && <DropZone onParsed={handleParsed} />}

      {step === "map" && (
        <ColumnMapper
          csvHeaders={csvHeaders}
          initialMapping={mapping}
          rowCount={csvRows.length}
          onConfirm={handleMappingConfirmed}
          onBack={() => setStep("upload")}
        />
      )}

      {step === "review" && (
        <ReviewStep
          csvRows={csvRows}
          mapping={mapping}
          onBack={() => setStep("map")}
        />
      )}
    </div>
  );
}
