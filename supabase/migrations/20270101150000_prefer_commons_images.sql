-- ChurchFireTracker: prefer free Commons photos, and remember failed image lookups.
-- Additive except for replacing public_incidents_geojson().
-- Do not apply from CI; the lead applies it.
-- Deploy the images Edge Function only after this migration is live.

create table if not exists public.image_attempts (
  church_id text primary key,
  last_attempt_at timestamptz not null default now(),
  outcome text not null,
  constraint image_attempts_outcome_check check (outcome in ('found', 'none'))
);

comment on table public.image_attempts is
  'Last image lookup for a church. Churches with no image are retried at most once every 7 days.';

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'churches'
  ) and not exists (
    select 1 from pg_constraint where conname = 'image_attempts_church_id_fkey'
  ) then
    alter table public.image_attempts
      add constraint image_attempts_church_id_fkey
      foreign key (church_id) references public.churches(id)
      on delete cascade;
  end if;
end $$;

create index if not exists image_attempts_last_attempt_at_idx
  on public.image_attempts (last_attempt_at);

alter table public.image_attempts enable row level security;
revoke all on table public.image_attempts from public, anon, authenticated;
grant select, insert, update, delete on table public.image_attempts to service_role;

create or replace function public.public_incidents_geojson()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'type', 'FeatureCollection',
    'features', coalesce(
      jsonb_agg(
        jsonb_build_object(
          'type', 'Feature',
          'id', i.id,
          'geometry', extensions.st_asgeojson(c.location)::jsonb,
          'properties', jsonb_build_object(
            'id', i.id,
            'church_id', c.id,
            'church_name', c.name,
            'denomination', c.denomination,
            'country_iso2', c.country_iso2,
            'region', c.region,
            'city', c.city,
            'location_precision', c.location_precision,
            'incident_date', i.incident_date,
            'date_precision', i.date_precision,
            'incident_type', i.incident_type,
            'description', i.description,
            'cause', i.cause,
            'severity', i.severity,
            'outcome', i.outcome,
            'outcome_as_of', i.outcome_as_of,
            'data_notes', i.data_notes,
            'last_verified_at', i.last_verified_at,
            'year_built', c.year_built,
            'year_built_note', c.year_built_note,
            'history_note', c.history_note,
            'history_source_id', c.history_source_id,
            'image', (
              select jsonb_build_object(
                'kind', img.kind,
                'image_url', img.image_url,
                'source_page_url', img.source_page_url,
                'credit', img.credit,
                'license', img.license,
                'license_url', img.license_url,
                'width', img.width,
                'height', img.height
              )
              from public.public_church_images img
              where img.church_id = c.id
                and (img.incident_id is null or img.incident_id = i.id)
              order by
                case when img.kind = 'commons' then 0 else 1 end,
                case when img.incident_id = i.id then 0 else 1 end,
                img.created_at
              limit 1
            ),
            'sources', coalesce((
              select jsonb_agg(
                jsonb_build_object(
                  'id', src.id,
                  'url', src.url,
                  'archive_url', src.archive_url,
                  'publisher', src.publisher,
                  'title', src.title,
                  'published_at', src.published_at,
                  'source_type', src.source_type,
                  'language', src.language,
                  'supports', link.supports
                ) order by src.id
              )
              from public.incident_sources link
              join public.sources src on src.id = link.source_id
              where link.incident_id = i.id
            ), '[]'::jsonb)
          )
        ) order by i.incident_date, i.id
      ),
      '[]'::jsonb
    )
  )
  from public.incidents i
  join public.public_churches c on c.id = i.church_id
  where i.status = 'published';
$$;

revoke all on function public.public_incidents_geojson() from public, anon, authenticated;
grant execute on function public.public_incidents_geojson() to anon, authenticated, service_role;

notify pgrst, 'reload schema';
