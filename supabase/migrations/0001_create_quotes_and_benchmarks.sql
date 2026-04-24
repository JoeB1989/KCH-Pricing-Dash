-- ============================================================
-- Migration: 0001_create_quotes_and_benchmarks
-- Description: Core tables for 3PL domestic truckload market
--              intelligence — quotes history and market benchmarks
-- ============================================================

-- Enable UUID generation (available by default in Supabase)
create extension if not exists "pgcrypto";

-- ------------------------------------------------------------
-- Table: quotes
-- Stores individual truckload quote records including bid
-- outcome and market context signals.
-- ------------------------------------------------------------
create table if not exists public.quotes (
  id                  uuid        primary key default gen_random_uuid(),
  created_at          timestamptz not null default now(),

  -- Lane
  origin_city         text        not null,
  origin_state        char(2)     not null,
  dest_city           text        not null,
  dest_state          char(2)     not null,

  -- Market segmentation
  kma_region          text        not null,
  equipment_type      text        not null
    check (equipment_type in ('Van', 'Reefer', 'Flatbed', 'Other')),

  -- Financials
  bid_price           numeric(10, 2) not null check (bid_price >= 0),
  margin              numeric(6, 4)                            -- e.g. 0.1500 = 15%

    check (margin is null or (margin >= -1 and margin <= 1)),

  -- Outcome
  win_rate_status     boolean     not null,                   -- true = win, false = loss

  -- Market signal
  load_to_truck_ratio numeric(6, 2)
    check (load_to_truck_ratio is null or load_to_truck_ratio >= 0)
);

-- Indexes for the most common query patterns
create index if not exists quotes_kma_region_idx
  on public.quotes (kma_region);

create index if not exists quotes_lane_idx
  on public.quotes (origin_state, dest_state);

create index if not exists quotes_equipment_type_idx
  on public.quotes (equipment_type);

create index if not exists quotes_created_at_idx
  on public.quotes (created_at desc);

-- Row Level Security (RLS)
alter table public.quotes enable row level security;

-- Authenticated users can read and insert their own org's quotes.
-- Adjust or replace these policies once auth/org scoping is defined.
create policy "Authenticated users can read quotes"
  on public.quotes for select
  to authenticated
  using (true);

create policy "Authenticated users can insert quotes"
  on public.quotes for insert
  to authenticated
  with check (true);

-- ------------------------------------------------------------
-- Table: market_benchmarks
-- Stores externally sourced market rate data (e.g., DAT, Truckstop,
-- broker feeds) for lane-level benchmarking.
-- ------------------------------------------------------------
create table if not exists public.market_benchmarks (
  id                  uuid        primary key default gen_random_uuid(),
  created_at          timestamptz not null default now(),

  -- Lane
  origin_state        char(2)     not null,
  dest_state          char(2)     not null,
  kma_region          text,

  -- Equipment
  equipment_type      text        not null
    check (equipment_type in ('Van', 'Reefer', 'Flatbed', 'Other')),

  -- Benchmark rates
  avg_rate_per_mile   numeric(6, 2) check (avg_rate_per_mile >= 0),
  low_rate_per_mile   numeric(6, 2) check (low_rate_per_mile >= 0),
  high_rate_per_mile  numeric(6, 2) check (high_rate_per_mile >= 0),
  load_to_truck_ratio numeric(6, 2) check (load_to_truck_ratio >= 0),

  -- Source metadata
  source              text        not null,                   -- e.g., 'DAT', 'Truckstop', 'Manual'
  effective_date      date        not null,
  raw_payload         jsonb                                   -- store the full API response for reprocessing
);

create index if not exists benchmarks_lane_idx
  on public.market_benchmarks (origin_state, dest_state);

create index if not exists benchmarks_kma_region_idx
  on public.market_benchmarks (kma_region);

create index if not exists benchmarks_effective_date_idx
  on public.market_benchmarks (effective_date desc);

create index if not exists benchmarks_source_idx
  on public.market_benchmarks (source);

-- RLS
alter table public.market_benchmarks enable row level security;

create policy "Authenticated users can read benchmarks"
  on public.market_benchmarks for select
  to authenticated
  using (true);

create policy "Authenticated users can insert benchmarks"
  on public.market_benchmarks for insert
  to authenticated
  with check (true);
