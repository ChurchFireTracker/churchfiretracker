-- ChurchFireTracker: exclusive leases for pipeline Edge Function runs.
-- Additive. Apply this before deploying the matching Edge Function code.
-- Do not apply from CI; the lead applies it.
--
-- After the title normalizer change that strips combining marks, stored
-- candidates.refs.normalized_title values need a recompute. That recompute is
-- not applied here. Run supabase/scripts/recompute-normalized-titles.mjs.

alter table if exists public.pipeline_runs
  add column if not exists lease_owner uuid;

alter table if exists public.pipeline_runs
  add column if not exists lease_expires_at timestamptz;

comment on column public.pipeline_runs.lease_owner is
  'Invocation that currently holds the run lease. Null when the run is unclaimed.';
comment on column public.pipeline_runs.lease_expires_at is
  'Lease expiry. An external trigger skips the job while another owner holds an unexpired lease.';

create index if not exists pipeline_runs_job_status_lease_idx
  on public.pipeline_runs (job, status, lease_expires_at);

create unique index if not exists pipeline_runs_one_running_job_idx
  on public.pipeline_runs (job)
  where status = 'running';

create or replace function public.claim_pipeline_run(
  p_job text,
  p_owner uuid,
  p_ttl_seconds integer,
  p_takeover boolean default false
)
returns public.pipeline_runs
language plpgsql
security definer
set search_path = ''
as $$
declare
  claimed public.pipeline_runs;
  ttl integer;
begin
  if p_job is null or btrim(p_job) = '' or p_owner is null then
    return null;
  end if;

  ttl := greatest(coalesce(p_ttl_seconds, 90), 15);

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('pipeline_run:' || p_job)
  );

  select *
    into claimed
  from public.pipeline_runs
  where job = p_job
    and status = 'running'
  order by started_at desc
  limit 1
  for update;

  if claimed.id is null then
    insert into public.pipeline_runs (
      job,
      status,
      cursor,
      items_seen,
      items_written,
      lease_owner,
      lease_expires_at
    ) values (
      p_job,
      'running',
      '{}'::jsonb,
      0,
      0,
      p_owner,
      pg_catalog.now() + pg_catalog.make_interval(secs => ttl)
    )
    returning * into claimed;
    return claimed;
  end if;

  if claimed.lease_owner is not null
     and claimed.lease_expires_at is not null
     and claimed.lease_expires_at > pg_catalog.now()
     and claimed.lease_owner <> p_owner
     and not coalesce(p_takeover, false) then
    return null;
  end if;

  update public.pipeline_runs
     set lease_owner = p_owner,
         lease_expires_at = pg_catalog.now() + pg_catalog.make_interval(secs => ttl)
   where id = claimed.id
   returning * into claimed;

  return claimed;
end;
$$;

revoke all on function public.claim_pipeline_run(text, uuid, integer, boolean)
  from public, anon, authenticated;
grant execute on function public.claim_pipeline_run(text, uuid, integer, boolean)
  to service_role;
