-- AlphaBrief: initial schema (Session 02).
--
-- `subnets` and `snapshots` are complete and filled by the Taostats ingest.
-- The other tables are stubs: they exist so later sessions can write to them,
-- and each session finalizes its own columns in a new migration.
--
-- Access model:
--   * Row level security is ON for every table. A table with no policy is
--     readable and writable only by the service role (server-side code).
--   * Public read: `subnets`, `snapshots`, and `reports` where `is_public`.
--   * `usage_events` rows are never public. Only the aggregate views
--     `usage_daily` and `usage_by_subnet` are.
--
-- Every statement can be run twice without error, so this file is safe both
-- with `supabase db push` and pasted into the SQL editor.

-- ---------------------------------------------------------------------------
-- subnets: one row per Bittensor subnet (netuid 0 is Root)
-- ---------------------------------------------------------------------------
create table if not exists public.subnets (
  netuid        integer primary key,
  name          text,
  symbol        text,
  owner_ss58    text,
  registered_at timestamptz,
  github_url    text,
  website       text,
  x_handle      text,
  -- Not written by the Taostats ingest. A later session classifies subnets.
  category      text,
  updated_at    timestamptz not null default now()
);

comment on table public.subnets is
  'One row per subnet. Filled by the Taostats ingest; category is set by a later session.';

-- ---------------------------------------------------------------------------
-- snapshots: one row per subnet per point in time
-- ---------------------------------------------------------------------------
create table if not exists public.snapshots (
  id               bigserial primary key,
  netuid           integer not null references public.subnets (netuid) on delete cascade,
  taken_at         timestamptz not null,
  -- Fraction (0 to 1) of the TAO emitted in that block that went to this subnet.
  emission_share   numeric,
  alpha_price_tao  numeric,
  market_cap_tao   numeric,
  -- TAO bought minus TAO sold through the subnet pool over the previous 24 hours.
  net_flow_tao_24h numeric,
  tao_in_pool      numeric,
  validators       integer,
  miners           integer,
  -- The Taostats rows this snapshot was mapped from, unchanged.
  raw              jsonb
);

comment on table public.snapshots is
  'Subnet metrics over time. Daily ingest rows carry every column; backfilled rows have no net flow or validator and miner counts.';

-- Unique, so a repeated ingest or backfill updates a row instead of adding one.
create unique index if not exists snapshots_netuid_taken_at_key
  on public.snapshots (netuid, taken_at desc);

-- ---------------------------------------------------------------------------
-- Stub tables. Columns are finalized in the sessions that use them.
-- ---------------------------------------------------------------------------

-- Session 09: due-diligence reports.
create table if not exists public.reports (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  netuid         integer references public.subnets (netuid) on delete set null,
  user_id        uuid references auth.users (id) on delete set null,
  is_public      boolean not null default false,
  status         text not null default 'pending',
  question       text,
  content        jsonb,
  content_sha256 text
);

create index if not exists reports_netuid_created_at_idx
  on public.reports (netuid, created_at desc);

-- Session 06: pages and posts that support or contradict a claim.
create table if not exists public.evidence (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  report_id      uuid references public.reports (id) on delete cascade,
  url            text not null,
  title          text,
  snippet        text,
  source         text,
  content_sha256 text,
  fetched_at     timestamptz
);

create index if not exists evidence_report_id_idx on public.evidence (report_id);

-- Session 07: post volume and sentiment per subnet.
create table if not exists public.social_signals (
  id          bigserial primary key,
  netuid      integer not null references public.subnets (netuid) on delete cascade,
  taken_at    timestamptz not null default now(),
  source      text,
  window_days integer,
  post_count  integer,
  sentiment   jsonb,
  raw         jsonb
);

create index if not exists social_signals_netuid_taken_at_idx
  on public.social_signals (netuid, taken_at desc);

-- Session 08: content-addressed objects stored on Hippius.
create table if not exists public.receipts (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  report_id  uuid references public.reports (id) on delete cascade,
  kind       text,
  sha256     text not null,
  bucket     text,
  object_key text,
  size_bytes bigint,
  url        text
);

create index if not exists receipts_report_id_idx on public.receipts (report_id);
create index if not exists receipts_sha256_idx on public.receipts (sha256);

-- Session 12: subnets a user follows.
create table if not exists public.watchlists (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  netuid     integer not null references public.subnets (netuid) on delete cascade,
  unique (user_id, netuid)
);

-- Session 12: alerts raised for a watchlist entry.
create table if not exists public.alerts (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  watchlist_id uuid references public.watchlists (id) on delete cascade,
  kind         text,
  payload      jsonb,
  sent_at      timestamptz
);

create index if not exists alerts_watchlist_id_idx on public.alerts (watchlist_id);

-- Session 05: one row per subnet API call, written by registry.track().
-- `subnet` and `netuid` name the Bittensor subnet that served the call
-- (Chutes 64, Desearch 22, Data Universe 13, Hippius 75). They are not a
-- foreign key to `subnets`, so a call can be logged before the first ingest.
create table if not exists public.usage_events (
  id           bigserial primary key,
  created_at   timestamptz not null default now(),
  subnet       text not null,
  netuid       integer,
  operation    text not null,
  latency_ms   integer,
  units        numeric,
  est_cost_usd numeric,
  ok           boolean not null,
  report_id    uuid references public.reports (id) on delete set null,
  user_id      uuid references auth.users (id) on delete set null
);

create index if not exists usage_events_created_at_idx on public.usage_events (created_at desc);
create index if not exists usage_events_report_id_idx on public.usage_events (report_id);

-- Session 14: fixed-window request counters.
create table if not exists public.rate_limits (
  key          text not null,
  window_start timestamptz not null,
  count        integer not null default 0,
  primary key (key, window_start)
);

-- ---------------------------------------------------------------------------
-- Aggregate views over usage_events (the only public view of that table)
-- ---------------------------------------------------------------------------
-- These views run with their owner's rights (security_invoker = false) on
-- purpose: that is what lets the public read totals while the rows stay
-- private. They expose counts and sums only, never report_id or user_id.

create or replace view public.usage_daily
  with (security_invoker = false) as
select
  (created_at at time zone 'utc')::date as day,
  subnet,
  netuid,
  count(*)::integer                         as calls,
  (count(*) filter (where ok))::integer     as ok_calls,
  coalesce(sum(units), 0)                   as units,
  coalesce(sum(est_cost_usd), 0)            as est_cost_usd,
  round(avg(latency_ms))::integer           as avg_latency_ms
from public.usage_events
group by 1, 2, 3;

create or replace view public.usage_by_subnet
  with (security_invoker = false) as
select
  subnet,
  netuid,
  count(*)::integer                         as calls,
  (count(*) filter (where ok))::integer     as ok_calls,
  coalesce(sum(units), 0)                   as units,
  coalesce(sum(est_cost_usd), 0)            as est_cost_usd,
  round(avg(latency_ms))::integer           as avg_latency_ms,
  min(created_at)                           as first_call_at,
  max(created_at)                           as last_call_at
from public.usage_events
group by 1, 2;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.subnets        enable row level security;
alter table public.snapshots      enable row level security;
alter table public.reports        enable row level security;
alter table public.evidence       enable row level security;
alter table public.social_signals enable row level security;
alter table public.receipts       enable row level security;
alter table public.watchlists     enable row level security;
alter table public.alerts         enable row level security;
alter table public.usage_events   enable row level security;
alter table public.rate_limits    enable row level security;

drop policy if exists "Subnets are public" on public.subnets;
create policy "Subnets are public"
  on public.subnets for select
  to anon, authenticated
  using (true);

drop policy if exists "Snapshots are public" on public.snapshots;
create policy "Snapshots are public"
  on public.snapshots for select
  to anon, authenticated
  using (true);

drop policy if exists "Public reports are readable" on public.reports;
create policy "Public reports are readable"
  on public.reports for select
  to anon, authenticated
  using (is_public);

drop policy if exists "Owners read their own reports" on public.reports;
create policy "Owners read their own reports"
  on public.reports for select
  to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
-- Start from nothing for the public API roles, then grant exactly what the
-- policies above are meant to allow. This holds whether or not the project
-- exposes new tables to those roles by default.
revoke all on
  public.subnets,
  public.snapshots,
  public.reports,
  public.evidence,
  public.social_signals,
  public.receipts,
  public.watchlists,
  public.alerts,
  public.usage_events,
  public.rate_limits,
  public.usage_daily,
  public.usage_by_subnet
from anon, authenticated;

grant select on
  public.subnets,
  public.snapshots,
  public.reports,
  public.usage_daily,
  public.usage_by_subnet
to anon, authenticated;

-- Server-side code uses the service role, which bypasses row level security.
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
