create table if not exists public.google_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null check (provider in ('gsc', 'ads')),
  status text not null default 'disconnected' check (status in ('connected', 'disconnected', 'error')),
  account_label text,
  refresh_token text,
  access_token text,
  token_expires_at timestamptz,
  last_synced_at timestamptz,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, provider)
);

create table if not exists public.gsc_page_metrics (
  id uuid primary key default gen_random_uuid(),
  page text not null,
  query text not null,
  clicks integer not null default 0,
  impressions integer not null default 0,
  ctr numeric(8,4) not null default 0,
  position numeric(8,2) not null default 0,
  synced_at timestamptz not null default now(),
  unique (page, query)
);

create table if not exists public.ads_campaign_metrics (
  id uuid primary key default gen_random_uuid(),
  campaign_id text not null unique,
  campaign_name text not null,
  status text not null default '',
  impressions integer not null default 0,
  clicks integer not null default 0,
  cost_micros bigint not null default 0,
  conversions numeric(12,2) not null default 0,
  synced_at timestamptz not null default now()
);

create table if not exists public.page_copy_overrides (
  id uuid primary key default gen_random_uuid(),
  path text not null unique,
  title text,
  description text,
  h1 text,
  hero text,
  section_heading text,
  paragraphs text[],
  status text not null default 'published' check (status in ('draft', 'published')),
  updated_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.agent_runs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users (id),
  status text not null check (status in ('queued', 'running', 'completed', 'failed')),
  source text not null check (source in ('gsc', 'ads', 'audit')),
  summary text not null default '',
  proposals jsonb not null default '[]'::jsonb
);

create index if not exists gsc_page_metrics_impressions_idx
  on public.gsc_page_metrics (impressions desc);
create index if not exists agent_runs_created_at_idx
  on public.agent_runs (created_at desc);

alter table public.google_connections enable row level security;
alter table public.gsc_page_metrics enable row level security;
alter table public.ads_campaign_metrics enable row level security;
alter table public.page_copy_overrides enable row level security;
alter table public.agent_runs enable row level security;

create policy "users manage own google connections"
on public.google_connections
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "authenticated read gsc metrics"
on public.gsc_page_metrics
for select
using (auth.role() = 'authenticated');

create policy "authenticated read ads metrics"
on public.ads_campaign_metrics
for select
using (auth.role() = 'authenticated');

create policy "public can read published page overrides"
on public.page_copy_overrides
for select
using (status = 'published');

create policy "authenticated can write page overrides"
on public.page_copy_overrides
for all
using (auth.role() = 'authenticated')
with check (auth.role() = 'authenticated');

create policy "authenticated can read agent runs"
on public.agent_runs
for select
using (auth.role() = 'authenticated');

create policy "authenticated can insert agent runs"
on public.agent_runs
for insert
with check (auth.role() = 'authenticated');
