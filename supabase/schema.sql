-- FUNDWISE — Supabase / PostgreSQL schema
-- Single-portfolio app (no login, per exam rules). All tables have RLS enabled
-- with NO public policies: only the server (service-role key) can read/write.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Benchmark catalogue (source-mapping layer for indices)
-- ---------------------------------------------------------------------------
create table if not exists benchmarks (
  key           text primary key,                 -- e.g. NIFTY50
  name          text not null,                    -- "Nifty 50"
  provider      text not null check (provider in ('yahoo','yahoo_fx','none')),
  symbol        text,                             -- Yahoo symbol, e.g. ^NSEI
  fx_symbol     text,                             -- e.g. USDINR=X for INR-converted foreign indices
  is_proxy      boolean not null default false,   -- true when an ETF price stands in for the index
  is_tri        boolean not null default false,   -- price index vs total-return index
  note          text,
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Funds in Meera's portfolio (managed from the UI, no code changes)
-- ---------------------------------------------------------------------------
create table if not exists funds (
  scheme_code      integer primary key check (scheme_code > 0),
  scheme_name      text not null,
  fund_house       text,
  amfi_category    text,                          -- as published by AMFI / MFAPI
  role_label       text,                          -- friendly label e.g. "Large-cap index"
  benchmark_key    text references benchmarks(key) on update cascade on delete set null,
  benchmark_stated text,                          -- the fund's official benchmark (text)
  peer_group_key   text,                          -- category-average peer group
  units            numeric(20,4) check (units is null or units >= 0),
  invested_amount  numeric(20,2) check (invested_amount is null or invested_amount >= 0),
  is_active        boolean not null default true,
  display_order    integer not null default 0,
  added_at         timestamptz not null default now(),
  removed_at       timestamptz
);
create index if not exists funds_active_idx on funds (is_active, display_order);

-- ---------------------------------------------------------------------------
-- Time series
-- ---------------------------------------------------------------------------
create table if not exists nav_history (
  scheme_code  integer not null,
  nav_date     date not null,
  nav          numeric(20,6) not null check (nav > 0),
  source       text not null default 'mfapi',
  fetched_at   timestamptz not null default now(),
  primary key (scheme_code, nav_date)
);
create index if not exists nav_history_date_idx on nav_history (nav_date desc);

create table if not exists benchmark_history (
  benchmark_key text not null references benchmarks(key) on update cascade on delete cascade,
  value_date    date not null,
  close         numeric(20,6) not null check (close > 0),
  source        text not null,
  fetched_at    timestamptz not null default now(),
  primary key (benchmark_key, value_date)
);

-- Category average peer groups (built from AMFI NAVAll.txt categories)
create table if not exists peer_groups (
  key            text primary key,
  label          text not null,
  amfi_category  text not null,
  name_filter    text,
  member_codes   integer[] not null default '{}',
  method         text not null default 'Direct-Growth schemes in the same AMFI category, oldest scheme codes first (longest history), max 12',
  updated_at     timestamptz not null default now()
);

create table if not exists category_returns (
  peer_group_key text not null references peer_groups(key) on delete cascade,
  as_of          date not null,
  period         text not null check (period in ('1W','1M','YTD')),
  avg_return     numeric(12,6),
  member_count   integer not null default 0,
  computed_at    timestamptz not null default now(),
  primary key (peer_group_key, as_of, period)
);

-- Market index snapshots (Nifty 50 / Midcap 150 / Smallcap 100)
create table if not exists market_snapshots (
  as_of          date not null,
  index_key      text not null,
  close          numeric(20,6),
  change_1w      numeric(12,6),
  change_1m      numeric(12,6),
  change_ytd     numeric(12,6),
  source         text not null,
  created_at     timestamptz not null default now(),
  primary key (as_of, index_key)
);

create table if not exists news_events (
  id            uuid primary key default gen_random_uuid(),
  url           text not null unique,
  title         text not null,
  source_name   text,
  published_at  timestamptz,
  provider      text not null,                  -- gnews | google_news_rss
  tags          text[] not null default '{}',   -- rates, global, largecap, midsmall, inflation...
  fetched_at    timestamptz not null default now()
);
create index if not exists news_events_published_idx on news_events (published_at desc);

-- ---------------------------------------------------------------------------
-- Weekly AI reports (Gemini Flash) + per-fund summaries = weekly snapshots
-- ---------------------------------------------------------------------------
create table if not exists weekly_reports (
  id              uuid primary key default gen_random_uuid(),
  week_ending     date not null unique,            -- the Saturday the report is for
  data_as_of      date,                            -- latest NAV date used
  status          text not null default 'complete' check (status in ('complete','failed')),
  overall_verdict text check (overall_verdict in ('No action needed','One fund worth watching','Consider reviewing your allocation')),
  rule_verdict    text,                            -- deterministic verdict computed in code
  overall_reason  text,
  market_summary  text,
  model           text,
  trigger         text not null default 'manual' check (trigger in ('cron','manual')),
  input_payload   jsonb not null,                  -- exact numbers sent to Gemini (traceability)
  raw_output      jsonb,
  error           text,
  generated_at    timestamptz not null default now()
);
create index if not exists weekly_reports_week_idx on weekly_reports (week_ending desc);

create table if not exists report_fund_summaries (
  report_id      uuid not null references weekly_reports(id) on delete cascade,
  scheme_code    integer not null,
  scheme_name    text not null,
  role_label     text,
  summary        text not null,                    -- exactly three sentences
  signal         text check (signal in ('on_track','watch','lagging','insufficient_data')),
  nav            numeric(20,6),
  nav_date       date,
  fund_1w        numeric(12,6),
  fund_1m        numeric(12,6),
  fund_ytd       numeric(12,6),
  bench_1w       numeric(12,6),
  bench_1m       numeric(12,6),
  bench_ytd      numeric(12,6),
  cat_1w         numeric(12,6),
  cat_1m         numeric(12,6),
  cat_ytd        numeric(12,6),
  benchmark_name text,
  primary key (report_id, scheme_code)
);
create index if not exists rfs_scheme_idx on report_fund_summaries (scheme_code);

-- Job audit log (scheduler evidence + idempotency)
create table if not exists job_runs (
  id           uuid primary key default gen_random_uuid(),
  job          text not null,                     -- daily_refresh | weekly_report | manual_refresh
  trigger      text not null default 'manual',
  status       text not null default 'running' check (status in ('running','success','partial','failed')),
  started_at   timestamptz not null default now(),
  finished_at  timestamptz,
  detail       jsonb
);
create index if not exists job_runs_job_idx on job_runs (job, started_at desc);

-- ---------------------------------------------------------------------------
-- Row level security: deny-all for anon/authenticated; service role bypasses.
-- ---------------------------------------------------------------------------
alter table benchmarks            enable row level security;
alter table funds                 enable row level security;
alter table nav_history           enable row level security;
alter table benchmark_history     enable row level security;
alter table peer_groups           enable row level security;
alter table category_returns      enable row level security;
alter table market_snapshots      enable row level security;
alter table news_events           enable row level security;
alter table weekly_reports        enable row level security;
alter table report_fund_summaries enable row level security;
alter table job_runs              enable row level security;

-- Equal-weighted, chain-linked index of the peer group's daily NAV returns
-- (base 100). Lets charts draw a "category average" line next to the fund.
create table if not exists category_index_history (
  peer_group_key text not null references peer_groups(key) on delete cascade,
  value_date     date not null,
  value          numeric(20,6) not null,
  member_count   integer not null,
  primary key (peer_group_key, value_date)
);
alter table category_index_history enable row level security;
