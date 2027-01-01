-- ChurchFireTracker: church photographs from Wikimedia Commons or cited-article previews.
-- Additive. Do not apply from CI; the lead applies it.
-- Deploy the images Edge Function only after this migration is live.

do $$
begin
  if not exists (select 1 from pg_type where typname = 'church_image_kind') then
    create type public.church_image_kind as enum ('commons', 'article_preview');
  end if;
  if not exists (select 1 from pg_type where typname = 'church_image_status') then
    create type public.church_image_status as enum ('active', 'broken', 'hidden');
  end if;
end $$;

create table if not exists public.church_images (
  id uuid primary key default gen_random_uuid(),
  church_id text not null,
  incident_id text,
  kind public.church_image_kind not null,
  image_url text not null,
  source_page_url text not null,
  credit text not null,
  license text,
  license_url text,
  width integer,
  height integer,
  status public.church_image_status not null default 'active',
  checked_at timestamptz,
  created_at timestamptz not null default now(),
  constraint church_images_church_id_image_url_key unique (church_id, image_url),
  constraint church_images_image_url_check check (image_url ~* '^https://[^[:space:]]+$'),
  constraint church_images_source_page_url_check check (source_page_url ~* '^https?://[^[:space:]]+$'),
  constraint church_images_credit_check check (btrim(credit) <> '')
);

comment on table public.church_images is
  'Church photographs. Commons files must use a free license. Article previews are hotlinked and never rehosted.';

create index if not exists church_images_church_status_idx
  on public.church_images (church_id, status);
create index if not exists church_images_incident_id_idx
  on public.church_images (incident_id);
create index if not exists church_images_status_checked_at_idx
  on public.church_images (status, checked_at);

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'churches'
  ) and not exists (
    select 1 from pg_constraint where conname = 'church_images_church_id_fkey'
  ) then
    alter table public.church_images
      add constraint church_images_church_id_fkey
      foreign key (church_id) references public.churches(id)
      on delete cascade;
  end if;

  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'incidents'
  ) and not exists (
    select 1 from pg_constraint where conname = 'church_images_incident_id_fkey'
  ) then
    alter table public.church_images
      add constraint church_images_incident_id_fkey
      foreign key (incident_id) references public.incidents(id)
      on delete set null;
  end if;
end $$;

alter table public.church_images enable row level security;

revoke all on table public.church_images from public, anon, authenticated;
grant select, insert, update, delete on table public.church_images to service_role;
grant select on table public.church_images to anon, authenticated;

drop policy if exists church_images_read_published_active on public.church_images;
create policy church_images_read_published_active on public.church_images
for select to anon, authenticated
using (
  status = 'active'
  and exists (
    select 1
    from public.incidents i
    where i.church_id = church_images.church_id
      and i.status = 'published'
  )
);

create or replace view public.public_church_images
with (security_invoker = true, security_barrier = true)
as
select
  img.id,
  img.church_id,
  img.incident_id,
  img.kind,
  img.image_url,
  img.source_page_url,
  img.credit,
  img.license,
  img.license_url,
  img.width,
  img.height,
  img.status,
  img.checked_at,
  img.created_at
from public.church_images img
where img.status = 'active'
  and exists (
    select 1
    from public.incidents i
    where i.church_id = img.church_id
      and i.status = 'published'
  );

revoke all on table public.public_church_images from public, anon, authenticated;
grant select on table public.public_church_images to anon, authenticated, service_role;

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
                case when img.incident_id = i.id then 0 else 1 end,
                case when img.kind = 'commons' then 0 else 1 end,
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

alter table public.pipeline_runs drop constraint if exists pipeline_runs_job_check;
alter table public.pipeline_runs
  add constraint pipeline_runs_job_check check (
    job in ('ingest', 'wikidata', 'archive', 'linkcheck', 'export', 'images')
  );

do $$
declare
  existing_jobid bigint;
begin
  select jobid into existing_jobid from cron.job where jobname = 'pipeline-images';
  if existing_jobid is not null then
    perform cron.unschedule(existing_jobid);
  end if;
end $$;

select cron.schedule(
  'pipeline-images',
  '7 * * * *',
  $$
  select net.http_post(
    url := 'https://yyoptxivcpouyjoqcsyg.supabase.co/functions/v1/images',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-token', (
        select decrypted_secret
        from vault.decrypted_secrets
        where name = 'pipeline_cron_token'
      )
    ),
    body := '{}'::jsonb
  );
  $$
);

notify pgrst, 'reload schema';
