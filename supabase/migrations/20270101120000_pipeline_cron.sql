-- ChurchFireTracker: schedule Edge Function write jobs with pg_cron + pg_net.
-- The cron token lives in Vault. Edge Functions verify it through
-- pipeline_cron_token_ok(). Do not apply this from CI; the lead applies it.

create extension if not exists pg_cron;
create extension if not exists pg_net;
create extension if not exists pgcrypto with schema extensions;

alter table if exists public.pipeline_runs
  add column if not exists cursor jsonb not null default '{}'::jsonb;

do $$
begin
  if not exists (
    select 1 from vault.secrets where name = 'pipeline_cron_token'
  ) then
    perform vault.create_secret(
      encode(extensions.gen_random_bytes(32), 'hex'),
      'pipeline_cron_token',
      'Shared secret for ChurchFireTracker pipeline Edge Functions'
    );
  end if;
end $$;

create or replace function public.pipeline_cron_token_ok(token text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  expected text;
begin
  if token is null or btrim(token) = '' then
    return false;
  end if;
  select ds.decrypted_secret
    into expected
  from vault.decrypted_secrets ds
  where ds.name = 'pipeline_cron_token'
  limit 1;
  return expected is not null and expected = token;
end;
$$;

revoke all on function public.pipeline_cron_token_ok(text) from public, anon, authenticated;
grant execute on function public.pipeline_cron_token_ok(text) to service_role;

do $$
declare
  job record;
begin
  for job in
    select jobid from cron.job
    where jobname in (
      'pipeline-ingest',
      'pipeline-wikidata',
      'pipeline-archive',
      'pipeline-linkcheck'
    )
  loop
    perform cron.unschedule(job.jobid);
  end loop;
end $$;

select cron.schedule(
  'pipeline-ingest',
  '17 */4 * * *',
  $$
  select net.http_post(
    url := 'https://yyoptxivcpouyjoqcsyg.supabase.co/functions/v1/ingest',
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

select cron.schedule(
  'pipeline-wikidata',
  '23 6 * * 1',
  $$
  select net.http_post(
    url := 'https://yyoptxivcpouyjoqcsyg.supabase.co/functions/v1/wikidata',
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

select cron.schedule(
  'pipeline-archive',
  '41 4 * * *',
  $$
  select net.http_post(
    url := 'https://yyoptxivcpouyjoqcsyg.supabase.co/functions/v1/archive',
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

select cron.schedule(
  'pipeline-linkcheck',
  '17 5 * * 1',
  $$
  select net.http_post(
    url := 'https://yyoptxivcpouyjoqcsyg.supabase.co/functions/v1/linkcheck',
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
