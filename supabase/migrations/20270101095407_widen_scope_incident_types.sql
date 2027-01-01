-- ChurchFireTracker: widen scope to all criminal damage while retaining every church fire.
lock table public.incidents in access exclusive mode;

create type public.incident_type as enum ('fire', 'explosion', 'vandalism', 'break_in_theft');

alter table public.incidents
  add column incident_type public.incident_type not null default 'fire';

update public.incidents
set incident_type = 'fire';

alter table public.incidents
  alter column incident_type drop default;

create index incidents_incident_type_idx on public.incidents (incident_type);

-- Capture previous cause labels before renaming them. Historical log entries remain unchanged.
insert into public.change_log (table_name, record_id, field, old_value, new_value, reason)
select 'incidents', i.id, 'incident_type', null, i.incident_type::text,
       'Schema: scope widened to all criminal damage; cause values renamed (arson to criminal); incident_type=fire backfilled'
from public.incidents i
order by i.id;

insert into public.change_log (table_name, record_id, field, old_value, new_value, reason)
select 'incidents', i.id, 'cause', i.cause::text,
       case i.cause::text
         when 'confirmed_arson' then 'confirmed_criminal'
         when 'suspected_arson' then 'suspected_criminal'
       end,
       'Schema: scope widened to all criminal damage; cause values renamed (arson to criminal); incident_type=fire backfilled'
from public.incidents i
where i.cause::text in ('confirmed_arson', 'suspected_arson')
order by i.id;

alter type public.cause rename value 'confirmed_arson' to 'confirmed_criminal';
alter type public.cause rename value 'suspected_arson' to 'suspected_criminal';

-- Keep public classification notes consistent with the renamed values.
insert into public.change_log (table_name, record_id, field, old_value, new_value, reason)
select 'incidents', i.id, 'data_notes', i.data_notes,
       replace(replace(i.data_notes, 'confirmed_arson', 'confirmed_criminal'), 'suspected_arson', 'suspected_criminal'),
       'Schema: scope widened to all criminal damage; cause values renamed (arson to criminal); incident_type=fire backfilled'
from public.incidents i
where i.data_notes ~ 'confirmed_arson|suspected_arson'
order by i.id;

update public.incidents
set data_notes = replace(replace(data_notes, 'confirmed_arson', 'confirmed_criminal'), 'suspected_arson', 'suspected_criminal')
where data_notes ~ 'confirmed_arson|suspected_arson';

alter table public.incidents
  add constraint incidents_accidental_cause_incident_type_check
  check (cause <> 'accidental' or incident_type in ('fire', 'explosion'));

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
