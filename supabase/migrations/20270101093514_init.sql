-- ChurchFireTracker: core schema and data integrity.
create extension if not exists postgis with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;

create type public.cause as enum ('confirmed_arson', 'suspected_arson', 'accidental', 'undetermined');
create type public.severity as enum ('total_loss', 'major_damage', 'minor_damage');
create type public.outcome as enum ('arrested', 'charged', 'convicted', 'acquitted', 'charges_dropped', 'no_charges', 'unknown');
create type public.record_status as enum ('draft', 'in_review', 'published', 'retracted');
create type public.source_type as enum ('news', 'official_statement', 'police_fire_record', 'court_document');
create type public.location_precision as enum ('exact', 'approximate', 'city');
create type public.date_precision as enum ('day', 'month', 'year');

create table public.sources (
  id text primary key check (btrim(id) <> ''),
  url text not null check (url ~* '^https?://[^[:space:]]+$'),
  archive_url text check (archive_url ~* '^https?://[^[:space:]]+$'),
  publisher text not null,
  title text not null,
  published_at date,
  source_type public.source_type not null,
  language text,
  created_at timestamptz not null default now()
);

create table public.churches (
  id text primary key check (btrim(id) <> ''),
  name text not null check (btrim(name) <> ''),
  denomination text,
  country_iso2 char(2) not null check (country_iso2 ~ '^[A-Z]{2}$'),
  region text,
  city text,
  location extensions.geography(Point, 4326) not null,
  location_precision public.location_precision not null,
  year_built integer,
  year_built_note text,
  history_note text,
  history_source_id text references public.sources(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Public readers can access only these masked copies. This keeps the public
  -- view security-invoker without granting access to unsourced history.
  sourced_year_built_note text generated always as (
    case when history_source_id is not null then year_built_note end
  ) stored,
  sourced_history_note text generated always as (
    case when history_source_id is not null then history_note end
  ) stored
);

create table public.incidents (
  id text primary key check (btrim(id) <> ''),
  church_id text not null references public.churches(id) on delete restrict,
  incident_date date not null check (incident_date >= date '2000-01-01'),
  date_precision public.date_precision not null default 'day',
  description text not null check (btrim(description) <> ''),
  cause public.cause not null default 'undetermined',
  severity public.severity not null,
  outcome public.outcome not null default 'unknown',
  outcome_as_of date,
  status public.record_status not null default 'draft',
  data_notes text,
  last_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.incident_sources (
  incident_id text not null references public.incidents(id) on delete cascade,
  source_id text not null references public.sources(id) on delete restrict,
  supports text[] not null default '{}',
  primary key (incident_id, source_id),
  constraint incident_sources_supports_valid check (
    supports <@ array['description', 'cause', 'severity', 'outcome', 'date', 'location', 'history']::text[]
    and cardinality(supports) = cardinality(array_remove(supports, null::text))
  )
);

create table public.change_log (
  id bigserial primary key,
  table_name text not null,
  record_id text not null,
  field text,
  old_value text,
  new_value text,
  reason text not null check (btrim(reason) <> ''),
  changed_at timestamptz not null default now()
);
comment on column public.change_log.table_name is
  'Use the unqualified table name, for example incidents. Public readers see only rows where table_name = incidents and the incident is published.';

create index churches_location_gist_idx on public.churches using gist (location);
create index churches_history_source_id_idx on public.churches (history_source_id);
create index incidents_church_id_idx on public.incidents (church_id);
create index incidents_incident_date_idx on public.incidents (incident_date);
create index incidents_cause_idx on public.incidents (cause);
create index incidents_severity_idx on public.incidents (severity);
create index incidents_outcome_idx on public.incidents (outcome);
create index incidents_status_idx on public.incidents (status);
create index incident_sources_source_id_idx on public.incident_sources (source_id);
create index change_log_table_record_idx on public.change_log (table_name, record_id);

create function private.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger churches_set_updated_at
before update on public.churches
for each row execute function private.set_updated_at();

create trigger incidents_set_updated_at
before update on public.incidents
for each row execute function private.set_updated_at();

create function private.missing_publication_support(p_incident_id text)
returns text[]
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(array_agg(required.field order by required.ord), '{}'::text[])
  from unnest(array['description', 'cause', 'severity']) with ordinality as required(field, ord)
  where not exists (
    select 1
    from public.incident_sources s
    where s.incident_id = p_incident_id
      and required.field = any (s.supports)
  );
$$;

create function private.enforce_incident_publication()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  missing text[];
begin
  if new.status = 'published' then
    missing := private.missing_publication_support(new.id);
    if cardinality(missing) > 0 then
      raise exception 'Cannot publish incident %: linked sources do not support %',
        new.id, array_to_string(missing, ', ')
        using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

create trigger incidents_enforce_publication
before insert or update on public.incidents
for each row execute function private.enforce_incident_publication();

-- Serialize evidence changes with publication of the same incident.
create function private.lock_incident_for_evidence_change()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  old_id text;
  new_id text;
begin
  if tg_op <> 'INSERT' then old_id := old.incident_id; end if;
  if tg_op <> 'DELETE' then new_id := new.incident_id; end if;

  perform 1
  from (
    select i.id
    from public.incidents i
    where i.id = old_id or i.id = new_id
    order by i.id
    for no key update
  ) locked;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create trigger incident_sources_lock_incident
before insert or update or delete on public.incident_sources
for each row execute function private.lock_incident_for_evidence_change();

-- Do not allow published incidents to lose required evidence.
create function private.protect_published_incident_evidence()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  missing text[];
begin
  if exists (
    select 1 from public.incidents i
    where i.id = old.incident_id and i.status = 'published'
  ) then
    missing := private.missing_publication_support(old.incident_id);
    if cardinality(missing) > 0 then
      raise exception 'Cannot change sources of published incident %: linked sources would not support %',
        old.incident_id, array_to_string(missing, ', ')
        using errcode = '23514';
    end if;
  end if;
  return null;
end;
$$;

create trigger incident_sources_protect_published
after update or delete on public.incident_sources
for each row execute function private.protect_published_incident_evidence();

create function private.protect_published_evidence_truncate()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if exists (select 1 from public.incidents where status = 'published') then
    raise exception 'Cannot truncate incident_sources while published incidents exist'
      using errcode = '23514';
  end if;
  return null;
end;
$$;

create trigger incident_sources_protect_truncate
before truncate on public.incident_sources
for each statement execute function private.protect_published_evidence_truncate();

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on all functions in schema private to service_role;
