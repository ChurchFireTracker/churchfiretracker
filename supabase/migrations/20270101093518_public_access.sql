-- ChurchFireTracker: read-only public access and publication visibility.
alter table public.sources enable row level security;
alter table public.churches enable row level security;
alter table public.incidents enable row level security;
alter table public.incident_sources enable row level security;
alter table public.change_log enable row level security;

revoke all on table
  public.sources, public.churches, public.incidents,
  public.incident_sources, public.change_log
from public, anon, authenticated;

revoke all on sequence public.change_log_id_seq from public, anon, authenticated;

grant select, insert, update, delete on table
  public.sources, public.churches, public.incidents,
  public.incident_sources, public.change_log
to service_role;
grant usage, select on sequence public.change_log_id_seq to service_role;

grant select on table
  public.sources, public.incidents, public.incident_sources, public.change_log
to anon, authenticated;

-- Raw history columns are deliberately excluded.
grant select (
  id, name, denomination, country_iso2, region, city, location,
  location_precision, year_built, history_source_id, created_at, updated_at,
  sourced_year_built_note, sourced_history_note
) on public.churches to anon, authenticated;

create policy incidents_read_published on public.incidents
for select to anon, authenticated
using (status = 'published');

create policy churches_read_published on public.churches
for select to anon, authenticated
using (
  exists (
    select 1 from public.incidents i
    where i.church_id = churches.id and i.status = 'published'
  )
);

create policy incident_sources_read_published on public.incident_sources
for select to anon, authenticated
using (
  exists (
    select 1 from public.incidents i
    where i.id = incident_sources.incident_id and i.status = 'published'
  )
);

-- Preserve attribution for a history source attached to a publicly visible church.
create policy sources_read_published on public.sources
for select to anon, authenticated
using (
  exists (
    select 1
    from public.incident_sources s
    join public.incidents i on i.id = s.incident_id
    where s.source_id = sources.id and i.status = 'published'
  )
  or exists (
    select 1 from public.churches c
    where c.history_source_id = sources.id
  )
);

create policy change_log_read_published on public.change_log
for select to anon, authenticated
using (
  table_name = 'incidents'
  and exists (
    select 1 from public.incidents i
    where i.id = change_log.record_id and i.status = 'published'
  )
);

create view public.public_churches
with (security_invoker = true, security_barrier = true)
as
select
  c.id,
  c.name,
  c.denomination,
  c.country_iso2,
  c.region,
  c.city,
  c.location,
  c.location_precision,
  c.year_built,
  c.sourced_year_built_note as year_built_note,
  c.sourced_history_note as history_note,
  c.history_source_id,
  c.created_at,
  c.updated_at
from public.churches c
where exists (
  select 1 from public.incidents i
  where i.church_id = c.id and i.status = 'published'
);

create function public.public_incidents_geojson()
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

revoke all on table public.public_churches from public, anon, authenticated;
grant select on table public.public_churches to anon, authenticated, service_role;

revoke all on function public.public_incidents_geojson() from public, anon, authenticated;
grant execute on function public.public_incidents_geojson() to anon, authenticated, service_role;
