-- ChurchFireTracker: discovery pipeline tables and source-health columns.
-- Additive and defensive so this can apply before or after the core schema.
-- Does not alter existing columns except to ADD new nullable ones.
-- Does not publish incidents. candidates.status is exactly:
--   new, reviewing, accepted, rejected, duplicate

create extension if not exists postgis with schema extensions;
create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- candidates: unverified reports awaiting the daily verification run
-- ---------------------------------------------------------------------------
create table if not exists public.candidates (
  id uuid primary key default gen_random_uuid(),
  first_seen_at timestamptz not null default now(),
  url text not null,
  url_hash text not null,
  title text,
  snippet text,
  language text,
  published_at timestamptz,
  outlet text,
  feed text,
  query text,
  detected_incident_type text,
  place_text text,
  location extensions.geography(Point, 4326),
  matched_church_id text,
  matched_incident_id text,
  cluster_key text,
  relevance_score numeric,
  status text not null default 'new',
  review_note text,
  reviewed_at timestamptz,
  refs jsonb,
  constraint candidates_url_hash_key unique (url_hash),
  constraint candidates_status_check check (
    status in ('new', 'reviewing', 'accepted', 'rejected', 'duplicate')
  ),
  constraint candidates_detected_incident_type_check check (
    detected_incident_type is null
    or detected_incident_type in ('fire', 'explosion', 'vandalism', 'break_in_theft')
  ),
  constraint candidates_url_check check (url ~* '^https?://[^[:space:]]+$'),
  constraint candidates_url_hash_check check (url_hash ~ '^[a-f0-9]{64}$')
);

comment on table public.candidates is
  'Unverified news hits from ingest. A daily verification run reads this table and may accept or reject rows. Ingest never publishes incidents.';
comment on column public.candidates.url_hash is
  'SHA-256 hex of the normalized URL. Unique so the same report is stored once.';
comment on column public.candidates.status is
  'new, reviewing, accepted, rejected, or duplicate. No other values are allowed.';
comment on column public.candidates.feed is
  'gdelt, gnews:<lang>, or wikidata.';
comment on column public.candidates.refs is
  'Discovery-only reference URLs, used especially for Wikidata P854 citations. Wikidata and Wikipedia are never publishable sources.';

create index if not exists candidates_url_hash_idx on public.candidates (url_hash);
create index if not exists candidates_status_first_seen_at_idx
  on public.candidates (status, first_seen_at);
create index if not exists candidates_matched_church_id_idx
  on public.candidates (matched_church_id);
create index if not exists candidates_matched_incident_id_idx
  on public.candidates (matched_incident_id);
create index if not exists candidates_cluster_key_idx
  on public.candidates (cluster_key);
create index if not exists candidates_location_gist_idx
  on public.candidates using gist (location);

-- If an earlier draft of this table already exists, add the refs column.
alter table public.candidates add column if not exists refs jsonb;

-- Foreign keys only when the core tables already exist.
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'churches'
  ) and not exists (
    select 1 from pg_constraint
    where conname = 'candidates_matched_church_id_fkey'
  ) then
    alter table public.candidates
      add constraint candidates_matched_church_id_fkey
      foreign key (matched_church_id) references public.churches(id)
      on delete set null;
  end if;

  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'incidents'
  ) and not exists (
    select 1 from pg_constraint
    where conname = 'candidates_matched_incident_id_fkey'
  ) then
    alter table public.candidates
      add constraint candidates_matched_incident_id_fkey
      foreign key (matched_incident_id) references public.incidents(id)
      on delete set null;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- pipeline_runs: job logs
-- ---------------------------------------------------------------------------
create table if not exists public.pipeline_runs (
  id uuid primary key default gen_random_uuid(),
  job text not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running',
  items_seen integer not null default 0,
  items_written integer not null default 0,
  message text,
  details jsonb not null default '{}'::jsonb,
  github_run_id text,
  constraint pipeline_runs_job_check check (
    job in ('ingest', 'wikidata', 'archive', 'linkcheck', 'export')
  ),
  constraint pipeline_runs_status_check check (
    status in ('running', 'success', 'skipped', 'error')
  )
);

comment on table public.pipeline_runs is
  'One row per pipeline job invocation. Service role only.';

create index if not exists pipeline_runs_job_started_at_idx
  on public.pipeline_runs (job, started_at desc);

-- ---------------------------------------------------------------------------
-- geocode_cache: Nominatim results, keyed by normalized query
-- ---------------------------------------------------------------------------
create table if not exists public.geocode_cache (
  query_key text primary key,
  query text not null,
  lat double precision,
  lon double precision,
  location extensions.geography(Point, 4326),
  display_name text,
  raw jsonb,
  cached_at timestamptz not null default now(),
  constraint geocode_cache_query_key_check check (btrim(query_key) <> '')
);

comment on table public.geocode_cache is
  'Nominatim lookup cache. Service role only. Negative results are stored with null coordinates.';

create index if not exists geocode_cache_cached_at_idx
  on public.geocode_cache (cached_at);

-- ---------------------------------------------------------------------------
-- sources: nullable health columns for archive + linkcheck
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'sources'
  ) then
    alter table public.sources add column if not exists last_checked_at timestamptz;
    alter table public.sources add column if not exists last_http_status integer;
    alter table public.sources add column if not exists link_status text;

    if not exists (
      select 1 from pg_constraint
      where conname = 'sources_link_status_check'
    ) then
      alter table public.sources
        add constraint sources_link_status_check check (
          link_status is null
          or link_status in ('ok', 'broken', 'redirected', 'archived_only')
        );
    end if;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- RLS: enabled, no public policies. service_role bypasses RLS.
-- ---------------------------------------------------------------------------
alter table public.candidates enable row level security;
alter table public.pipeline_runs enable row level security;
alter table public.geocode_cache enable row level security;

revoke all on table public.candidates from public, anon, authenticated;
revoke all on table public.pipeline_runs from public, anon, authenticated;
revoke all on table public.geocode_cache from public, anon, authenticated;

grant select, insert, update, delete on table public.candidates to service_role;
grant select, insert, update, delete on table public.pipeline_runs to service_role;
grant select, insert, update, delete on table public.geocode_cache to service_role;
