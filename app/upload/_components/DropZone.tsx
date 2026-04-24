"use client";

import { useCallback, useRef, useState } from "react";
import Papa from "papaparse";
import { UploadCloud } from "lucide-react";
import type { CsvRows } from "./types";

interface Props {
  onParsed: (headers: string[], rows: CsvRows) => void;
}

export function DropZone({ onParsed }: Props) {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const parseFile = useCallback(
    (file: File) => {
      setError(null);
      if (!file.name.toLowerCase().endsWith(".csv")) {
        setError("Please upload a .csv file.");
        return;
      }

      Papa.parse<Record<string, string>>(file, {
        header: true,
        skipEmptyLines: true,
        complete: (result) => {
          const headers = result.meta.fields ?? [];
          if (headers.length === 0) {
            setError("The CSV has no headers. Please check the file.");
            return;
          }
          if (result.data.length === 0) {
            setError("The CSV has no data rows.");
            return;
          }
          onParsed(headers, result.data);
        },
        error: (err) => setError(`Parse error: ${err.message}`),
      });
    },
    [onParsed]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) parseFile(file);
    },
    [parseFile]
  );

  return (
    <div className="mt-6">
      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={[
          "flex flex-col items-center justify-center gap-4 rounded-xl border-2 border-dashed",
          "cursor-pointer px-8 py-20 text-center transition-colors",
          isDragging
            ? "border-blue-500 bg-blue-50"
            : "border-zinc-300 bg-zinc-50 hover:border-zinc-400 hover:bg-zinc-100",
        ].join(" ")}
      >
        <UploadCloud className="h-12 w-12 text-zinc-400" strokeWidth={1.5} />
        <div>
          <p className="text-base font-medium text-zinc-700">
            Drag &amp; drop your CSV here
          </p>
          <p className="mt-1 text-sm text-zinc-500">
            or click to browse — .csv files only
          </p>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept=".csv"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) parseFile(file);
            e.target.value = "";
          }}
        />
      </div>

      {error && (
        <p className="mt-3 rounded-md bg-red-50 px-4 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

