// =============================================================================
// types.ts — Mapping logic for the CSV → Supabase upload pipeline
//
// HOW THE MAPPING WORKS (three-stage pipeline):
//
//  Stage 1 — autoMap()
//    When a CSV is dropped, we read its column headers (e.g. "Load ID", "Rate",
//    "Origin City"). autoMap() tries to match each header against a list of
//    known aliases for each database column. The result is a ColumnMapping
//    object: { origin_city: "Origin City", bid_price: "Rate", ... }
//    This is just a *suggestion* — the user can override every mapping in the
//    ColumnMapper UI step.
//
//  Stage 2 — ColumnMapper UI
//    The user sees a table: left side = database column names, right side =
//    dropdowns pre-filled by autoMap(). They can change any dropdown to point
//    a different CSV header at that database column, or leave optional fields
//    unmapped. Required fields must be mapped before proceeding.
//
//  Stage 3 — transformRow()
//    Once the user confirms the mapping, transformRow() is called once per CSV
//    row. It uses the ColumnMapping to pluck the right value out of each raw
//    CSV row, then coerces each value to the correct type for Supabase:
//      - bid_price   → strips "$" and "," → parseFloat
//      - win_rate_status → "win"/"yes"/"1" → true, "loss"/"no"/"0" → false
//      - margin      → handles both "0.15" and "15%" → stored as 0.15
//      - origin/dest state → forced to 2-char uppercase
//      - equipment_type → normalised to "Van" | "Reefer" | "Flatbed" | "Other"
//    Rows where a required field is missing or unparseable return null and are
//    counted as "skipped" in the upload summary.
// =============================================================================

// A CSV row parsed by PapaParse. Keys are the raw header strings from the file.
export type CsvRows = Record<string, string>[];

// The exact column keys that exist in the Supabase `quotes` table.
// (id is excluded — Supabase generates it automatically.
//  created_at is included so users can supply the actual quote date from their
//  CSV rather than having every row default to the upload timestamp.)
export type DbColumn =
  | "origin_city"
  | "origin_state"
  | "dest_city"
  | "dest_state"
  | "kma_region"
  | "equipment_type"
  | "bid_price"
  | "win_rate_status"
  | "margin"
  | "load_to_truck_ratio"
  | "created_at";

export interface DbColumnDef {
  key: DbColumn;
  label: string;   // Human-readable label shown in the mapping UI
  required: boolean;
  hint: string;    // Shown in the mapping table to guide the user
}

// ColumnMapping ties each database column to the CSV header the user chose.
// Example: { origin_city: "Origin City", bid_price: "Rate", margin: undefined }
// Partial<> means optional DB columns may be left unmapped (undefined).
export type ColumnMapping = Partial<Record<DbColumn, string>>;

// Master list of all mappable columns, in display order.
export const DB_COLUMNS: DbColumnDef[] = [
  { key: "origin_city",         label: "Origin City",           required: true,  hint: "City name" },
  { key: "origin_state",        label: "Origin State",          required: true,  hint: "2-letter abbreviation, e.g. TX" },
  { key: "dest_city",           label: "Destination City",      required: true,  hint: "City name" },
  { key: "dest_state",          label: "Destination State",     required: true,  hint: "2-letter abbreviation" },
  { key: "kma_region",          label: "KMA Region",            required: true,  hint: "Key Market Area label" },
  { key: "equipment_type",      label: "Equipment Type",        required: true,  hint: "Van · Reefer · Flatbed · Other" },
  { key: "bid_price",           label: "Bid Price",             required: true,  hint: "Dollar amount, e.g. 1500 or $1,500.00" },
  { key: "win_rate_status",     label: "Win / Loss",            required: true,  hint: "win/loss · yes/no · true/false · 1/0" },
  { key: "margin",              label: "Margin",                required: false, hint: "Decimal (0.15) or percent (15%)" },
  { key: "load_to_truck_ratio", label: "Load-to-Truck Ratio",  required: false, hint: "Numeric ratio" },
  { key: "created_at",          label: "Quote Date",           required: false, hint: "Date of the quote — drives the Win Rate Trend chart. e.g. 2024-03-14 or 3/14/2024" },
];

// -----------------------------------------------------------------------------
// STAGE 1: autoMap()
//
// Alias table — for each DB column, every reasonable header name a CSV might
// use. All comparisons are lowercased so "Origin City" matches "origin city".
// Add entries here as you encounter new CSV formats from different brokers/TMS.
// -----------------------------------------------------------------------------
const ALIASES: Record<DbColumn, string[]> = {
  origin_city:         ["origin_city", "origin city", "orig city", "from city", "shipper city", "pickup city"],
  origin_state:        ["origin_state", "origin state", "orig state", "from state", "o state", "origin st", "pickup state"],
  dest_city:           ["dest_city", "destination city", "dest city", "to city", "delivery city", "consignee city", "dropoff city"],
  dest_state:          ["dest_state", "destination state", "dest state", "to state", "d state", "dest st", "delivery state"],
  kma_region:          ["kma_region", "kma", "region", "market", "key market area", "market area"],
  equipment_type:      ["equipment_type", "equipment", "equip type", "trailer type", "mode", "equip", "trailer"],
  bid_price:           ["bid_price", "price", "rate", "bid", "bid rate", "all in rate", "quote price", "total rate", "all-in rate"],
  win_rate_status:     ["win_rate_status", "win", "won", "status", "outcome", "win/loss", "result", "win loss"],
  margin:              ["margin", "margin %", "margin pct", "gm", "gross margin", "margin_pct", "gp%"],
  load_to_truck_ratio: ["load_to_truck_ratio", "ltr", "load to truck", "l/t", "load truck ratio", "load_to_truck"],
  created_at:          ["created_at", "date", "quote date", "ship date", "shipment date", "load date", "pickup date", "service date", "quote_date"],
};

/**
 * Stage 1 — Automatically build an initial ColumnMapping from CSV headers.
 *
 * For each DB column, we scan the alias list top-to-bottom and take the first
 * match we find in the CSV headers. The returned mapping is passed to the
 * ColumnMapper UI as the default, where the user can adjust anything.
 *
 * Example:
 *   CSV headers: ["Load ID", "Rate", "Origin City", "Dest State", "Won?"]
 *   Result:      { bid_price: "Rate", origin_city: "Origin City",
 *                  dest_state: "Dest State" }
 *   "Load ID" and "Won?" didn't match any alias, so those DB columns remain
 *   unmapped and the user will need to set them manually in the UI.
 */
export function autoMap(csvHeaders: string[]): ColumnMapping {
  // Normalize once so we don't repeat toLowerCase() inside the inner loop
  const normalized = csvHeaders.map((h) => h.toLowerCase().trim());
  const mapping: ColumnMapping = {};

  for (const [col, aliases] of Object.entries(ALIASES) as [DbColumn, string[]][]) {
    for (const alias of aliases) {
      const idx = normalized.indexOf(alias.toLowerCase());
      if (idx !== -1) {
        // Store the *original* header (preserving its casing) so we can look
        // up values in the raw CSV row later
        mapping[col] = csvHeaders[idx];
        break; // first alias match wins; stop searching for this DB column
      }
    }
  }

  return mapping;
}

// -----------------------------------------------------------------------------
// STAGE 3: transformRow()
//
// Converts one raw CSV row into a record ready for Supabase insert.
// Called once per row in ReviewStep.tsx, after the user confirms their mapping.
// -----------------------------------------------------------------------------

/**
 * Plucks and coerces values from a single CSV row using the user's mapping.
 *
 * @param csvRow   - One row from PapaParse: { "Rate": "1500", "Origin City": "Dallas", ... }
 * @param mapping  - User-confirmed map: { bid_price: "Rate", origin_city: "Origin City", ... }
 * @returns A Supabase-ready record, or null if the row should be skipped.
 *
 * A row is skipped (returns null) when:
 *   - Any required field is empty after applying the mapping
 *   - bid_price cannot be parsed as a number
 *   - win_rate_status is an unrecognised string
 */
export function transformRow(
  csvRow: Record<string, string>,
  mapping: ColumnMapping
): Record<string, unknown> | null {

  /**
   * Helper: given a DB column key, looks up which CSV header the user mapped
   * it to, then reads that header's value from the current row and trims it.
   * Returns "" if the column was left unmapped.
   *
   * Example: get("bid_price") with mapping = { bid_price: "Rate" }
   *   → csvRow["Rate"]?.trim() → "1500"
   */
  const get = (col: DbColumn): string => {
    const header = mapping[col];
    return header ? (csvRow[header]?.trim() ?? "") : "";
  };

  // --- Required fields ---

  const originCity  = get("origin_city");
  // toUpperCase + slice(0,2) enforces the char(2) DB constraint.
  // e.g. "texas" → "TE" won't happen in practice, but "TX" → "TX" is safe.
  const originState = get("origin_state").toUpperCase().slice(0, 2);
  const destCity    = get("dest_city");
  const destState   = get("dest_state").toUpperCase().slice(0, 2);
  const kmaRegion   = get("kma_region");
  const equipRaw    = get("equipment_type");

  // Strip currency symbols, commas, and whitespace before parsing.
  // Handles: "1500", "$1500", "$1,500.00", "1 500"
  const bidRaw   = get("bid_price").replace(/[$,\s]/g, "");
  const winRaw   = get("win_rate_status").toLowerCase();

  // If any required text field is empty, skip this row
  if (!originCity || !originState || !destCity || !destState || !kmaRegion || !equipRaw || !bidRaw) {
    return null;
  }

  const bidPrice = parseFloat(bidRaw);
  if (isNaN(bidPrice)) return null; // couldn't parse the number

  // --- Win / Loss boolean coercion ---
  // The DB column is boolean but CSVs use many different conventions.
  // We accept all of these as "win" (true) or "loss" (false).
  const WIN_VALUES  = new Set(["true", "yes", "win", "w", "1", "won"]);
  const LOSS_VALUES = new Set(["false", "no", "loss", "l", "0", "lost"]);
  let winStatus: boolean | null = null;
  if (WIN_VALUES.has(winRaw))  winStatus = true;
  if (LOSS_VALUES.has(winRaw)) winStatus = false;
  if (winStatus === null) return null; // unrecognised value → skip row

  // --- Optional fields (null if unmapped or blank) ---

  // Margin: accept "15%" or "0.15" — always stored as decimal (0.15 = 15%)
  const marginRaw = get("margin");
  let margin: number | null = null;
  if (marginRaw) {
    if (marginRaw.endsWith("%")) {
      margin = parseFloat(marginRaw) / 100;
    } else {
      const parsed = parseFloat(marginRaw);
      margin = isNaN(parsed) ? null : parsed;
    }
  }

  // Load-to-truck ratio: plain numeric, null if blank or unparseable
  const ltrRaw = get("load_to_truck_ratio");
  const ltr    = ltrRaw ? (parseFloat(ltrRaw) || null) : null;

  // Quote date → created_at override.
  // When mapped, we set created_at explicitly on each row so the Win Rate Trend
  // chart can bucket quotes by their real date rather than the upload timestamp.
  // Supabase accepts an explicit created_at value on insert; rows left unmapped
  // fall through to the column default (now()).
  // Accepts most common date formats (ISO, M/D/YYYY, M-D-YYYY) via Date.parse.
  const createdAtRaw = get("created_at");
  let createdAtOverride: string | null = null;
  if (createdAtRaw) {
    const parsed = new Date(createdAtRaw);
    if (!isNaN(parsed.getTime())) {
      createdAtOverride = parsed.toISOString(); // full ISO timestamp, e.g. "2024-03-14T00:00:00.000Z"
    }
  }

  // --- Equipment type normalisation ---
  // The DB has a CHECK constraint: must be one of Van/Reefer/Flatbed/Other.
  // We map common abbreviations and partial matches to the canonical value.
  const EQUIPMENT_MAP: Record<string, string> = {
    van: "Van", v: "Van",
    reefer: "Reefer", r: "Reefer", refrigerated: "Reefer", ref: "Reefer",
    flatbed: "Flatbed", flat: "Flatbed", fb: "Flatbed",
  };
  const equipType = EQUIPMENT_MAP[equipRaw.toLowerCase()] ?? "Other";

  // Return the fully-typed record ready for supabase.from("quotes").insert().
  // created_at is only included when the user mapped a date column — omitting it
  // lets Supabase apply its default (now()) for rows without a date value.
  return {
    origin_city:         originCity,
    origin_state:        originState,
    dest_city:           destCity,
    dest_state:          destState,
    kma_region:          kmaRegion,
    equipment_type:      equipType,
    bid_price:           bidPrice,
    win_rate_status:     winStatus,
    margin,
    load_to_truck_ratio: ltr,
    ...(createdAtOverride !== null && { created_at: createdAtOverride }),
  };
}
