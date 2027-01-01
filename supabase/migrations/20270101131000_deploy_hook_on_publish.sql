-- ChurchFireTracker: rebuild Cloudflare Pages when published data changes.
-- Do not apply this from CI; the lead applies it.
-- The deploy hook URL lives in Vault as cf_pages_deploy_hook. If the secret is
-- missing, the flush job skips silently.

create extension if not exists pg_cron;
create extension if not exists pg_net;

create table if not exists public.pages_deploy_state (
  id smallint primary key default 1 check (id = 1),
  deploy_pending boolean not null default false,
  last_deploy_at timestamptz,
  last_marked_at timestamptz
);

insert into public.pages_deploy_state (id, deploy_pending)
values (1, false)
on conflict (id) do nothing;

alter table public.pages_deploy_state enable row level security;

revoke all on table public.pages_deploy_state from public, anon, authenticated;

create or replace function public.mark_pages_deploy_pending()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.pages_deploy_state
     set deploy_pending = true,
         last_marked_at = now()
   where id = 1;
  return null;
end;
$$;

create or replace function public.mark_pages_deploy_pending_incidents()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  published_changed boolean := false;
begin
  if tg_op = 'INSERT' then
    select exists(select 1 from new_rows where status = 'published') into published_changed;
  elsif tg_op = 'DELETE' then
    select exists(select 1 from old_rows where status = 'published') into published_changed;
  else
    select exists(
      select 1
      from new_rows n
      join old_rows o on o.id = n.id
      where (o.status = 'published' or n.status = 'published')
        and (
          o.status is distinct from n.status
          or o.church_id is distinct from n.church_id
          or o.incident_date is distinct from n.incident_date
          or o.date_precision is distinct from n.date_precision
          or o.incident_type is distinct from n.incident_type
          or o.description is distinct from n.description
          or o.cause is distinct from n.cause
          or o.severity is distinct from n.severity
          or o.outcome is distinct from n.outcome
          or o.outcome_as_of is distinct from n.outcome_as_of
          or o.data_notes is distinct from n.data_notes
        )
    ) or exists(
      select 1 from new_rows n
      where n.status = 'published'
        and not exists (select 1 from old_rows o where o.id = n.id)
    ) or exists(
      select 1 from old_rows o
      where o.status = 'published'
        and not exists (select 1 from new_rows n where n.id = o.id)
    )
    into published_changed;
  end if;

  if published_changed then
    update public.pages_deploy_state
       set deploy_pending = true,
           last_marked_at = now()
     where id = 1;
  end if;
  return null;
end;
$$;

create or replace function public.mark_pages_deploy_pending_sources()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  published_changed boolean := false;
begin
  if tg_op = 'INSERT' then
    select exists(
      select 1
      from new_rows s
      join public.incident_sources link on link.source_id = s.id
      join public.incidents i on i.id = link.incident_id
      where i.status = 'published'
    ) into published_changed;
  elsif tg_op = 'DELETE' then
    select exists(
      select 1
      from old_rows s
      join public.incident_sources link on link.source_id = s.id
      join public.incidents i on i.id = link.incident_id
      where i.status = 'published'
    ) into published_changed;
  else
    select exists(
      select 1
      from new_rows s
      join public.incident_sources link on link.source_id = s.id
      join public.incidents i on i.id = link.incident_id
      where i.status = 'published'
    ) into published_changed;
  end if;

  if published_changed then
    update public.pages_deploy_state
       set deploy_pending = true,
           last_marked_at = now()
     where id = 1;
  end if;
  return null;
end;
$$;

create or replace function public.mark_pages_deploy_pending_incident_sources()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  published_changed boolean := false;
begin
  if tg_op = 'INSERT' then
    select exists(
      select 1
      from new_rows link
      join public.incidents i on i.id = link.incident_id
      where i.status = 'published'
    ) into published_changed;
  elsif tg_op = 'DELETE' then
    select exists(
      select 1
      from old_rows link
      join public.incidents i on i.id = link.incident_id
      where i.status = 'published'
    ) into published_changed;
  else
    select exists(
      select 1
      from new_rows link
      join public.incidents i on i.id = link.incident_id
      where i.status = 'published'
    ) or exists(
      select 1
      from old_rows link
      join public.incidents i on i.id = link.incident_id
      where i.status = 'published'
    )
    into published_changed;
  end if;

  if published_changed then
    update public.pages_deploy_state
       set deploy_pending = true,
           last_marked_at = now()
     where id = 1;
  end if;
  return null;
end;
$$;

create or replace function public.flush_pages_deploy_hook()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  pending boolean;
  last_deploy timestamptz;
  hook_url text;
begin
  select s.deploy_pending, s.last_deploy_at
    into pending, last_deploy
  from public.pages_deploy_state s
  where s.id = 1
  for update;

  if pending is not true then
    return;
  end if;

  if last_deploy is not null and last_deploy > now() - interval '10 minutes' then
    return;
  end if;

  begin
    select ds.decrypted_secret
      into hook_url
    from vault.decrypted_secrets ds
    where ds.name = 'cf_pages_deploy_hook'
    limit 1;
  exception
    when others then
      hook_url := null;
  end;

  if hook_url is null or btrim(hook_url) = '' then
    return;
  end if;

  perform net.http_post(
    url := hook_url,
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := '{}'::jsonb
  );

  update public.pages_deploy_state
     set deploy_pending = false,
         last_deploy_at = now()
   where id = 1;
end;
$$;

revoke all on function public.mark_pages_deploy_pending() from public, anon, authenticated;
revoke all on function public.mark_pages_deploy_pending_incidents() from public, anon, authenticated;
revoke all on function public.mark_pages_deploy_pending_sources() from public, anon, authenticated;
revoke all on function public.mark_pages_deploy_pending_incident_sources() from public, anon, authenticated;
revoke all on function public.flush_pages_deploy_hook() from public, anon, authenticated;

drop trigger if exists incidents_pages_deploy_ins on public.incidents;
drop trigger if exists incidents_pages_deploy_upd on public.incidents;
drop trigger if exists incidents_pages_deploy_del on public.incidents;
drop trigger if exists sources_pages_deploy_ins on public.sources;
drop trigger if exists sources_pages_deploy_upd on public.sources;
drop trigger if exists sources_pages_deploy_del on public.sources;
drop trigger if exists incident_sources_pages_deploy_ins on public.incident_sources;
drop trigger if exists incident_sources_pages_deploy_upd on public.incident_sources;
drop trigger if exists incident_sources_pages_deploy_del on public.incident_sources;

create trigger incidents_pages_deploy_ins
after insert on public.incidents
referencing new table as new_rows
for each statement
execute function public.mark_pages_deploy_pending_incidents();

create trigger incidents_pages_deploy_upd
after update on public.incidents
referencing old table as old_rows new table as new_rows
for each statement
execute function public.mark_pages_deploy_pending_incidents();

create trigger incidents_pages_deploy_del
after delete on public.incidents
referencing old table as old_rows
for each statement
execute function public.mark_pages_deploy_pending_incidents();

create trigger sources_pages_deploy_ins
after insert on public.sources
referencing new table as new_rows
for each statement
execute function public.mark_pages_deploy_pending_sources();

create trigger sources_pages_deploy_upd
after update on public.sources
referencing old table as old_rows new table as new_rows
for each statement
execute function public.mark_pages_deploy_pending_sources();

create trigger sources_pages_deploy_del
after delete on public.sources
referencing old table as old_rows
for each statement
execute function public.mark_pages_deploy_pending_sources();

create trigger incident_sources_pages_deploy_ins
after insert on public.incident_sources
referencing new table as new_rows
for each statement
execute function public.mark_pages_deploy_pending_incident_sources();

create trigger incident_sources_pages_deploy_upd
after update on public.incident_sources
referencing old table as old_rows new table as new_rows
for each statement
execute function public.mark_pages_deploy_pending_incident_sources();

create trigger incident_sources_pages_deploy_del
after delete on public.incident_sources
referencing old table as old_rows
for each statement
execute function public.mark_pages_deploy_pending_incident_sources();

do $$
declare
  job record;
begin
  for job in
    select jobid from cron.job
    where jobname = 'pages-deploy-hook'
  loop
    perform cron.unschedule(job.jobid);
  end loop;
end $$;

select cron.schedule(
  'pages-deploy-hook',
  '*/5 * * * *',
  $$ select public.flush_pages_deploy_hook(); $$
);
