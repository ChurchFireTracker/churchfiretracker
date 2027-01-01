-- Rebuild the static site when public photos or church details change.
-- Reuses the existing batched deploy flag (pages_deploy_state), so the
-- 5-minute pages-deploy-hook cron and its 10-minute debounce still apply.
-- Bookkeeping-only updates (checked_at on photos, updated_at on churches)
-- and churches with no published incident do not trigger a rebuild.

create or replace function public.mark_pages_deploy_pending_church_images()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare
  published_changed boolean := false;
begin
  if tg_op = 'INSERT' then
    select exists(
      select 1 from new_rows r
      join public.incidents i on i.church_id = r.church_id
      where i.status = 'published'
    ) into published_changed;
  elsif tg_op = 'DELETE' then
    select exists(
      select 1 from old_rows r
      join public.incidents i on i.church_id = r.church_id
      where i.status = 'published'
    ) into published_changed;
  else
    select exists(
      select 1
      from new_rows n
      join old_rows o on o.id = n.id
      join public.incidents i on i.church_id in (n.church_id, o.church_id)
      where i.status = 'published'
        and (n.church_id, n.incident_id, n.kind, n.image_url, n.source_page_url,
             n.credit, n.license, n.license_url, n.width, n.height, n.status)
            is distinct from
            (o.church_id, o.incident_id, o.kind, o.image_url, o.source_page_url,
             o.credit, o.license, o.license_url, o.width, o.height, o.status)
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

create or replace function public.mark_pages_deploy_pending_churches()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare
  published_changed boolean := false;
begin
  if tg_op = 'DELETE' then
    select exists(
      select 1 from old_rows r
      join public.incidents i on i.church_id = r.id
      where i.status = 'published'
    ) into published_changed;
  elsif tg_op = 'UPDATE' then
    select exists(
      select 1
      from new_rows n
      join old_rows o on o.id = n.id
      join public.incidents i on i.church_id = n.id
      where i.status = 'published'
        and (to_jsonb(n) - 'updated_at') is distinct from (to_jsonb(o) - 'updated_at')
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

revoke all on function public.mark_pages_deploy_pending_church_images() from public, anon, authenticated;
revoke all on function public.mark_pages_deploy_pending_churches() from public, anon, authenticated;

drop trigger if exists church_images_pages_deploy_ins on public.church_images;
drop trigger if exists church_images_pages_deploy_upd on public.church_images;
drop trigger if exists church_images_pages_deploy_del on public.church_images;
drop trigger if exists churches_pages_deploy_upd on public.churches;
drop trigger if exists churches_pages_deploy_del on public.churches;

create trigger church_images_pages_deploy_ins
  after insert on public.church_images
  referencing new table as new_rows
  for each statement execute function public.mark_pages_deploy_pending_church_images();

create trigger church_images_pages_deploy_upd
  after update on public.church_images
  referencing old table as old_rows new table as new_rows
  for each statement execute function public.mark_pages_deploy_pending_church_images();

create trigger church_images_pages_deploy_del
  after delete on public.church_images
  referencing old table as old_rows
  for each statement execute function public.mark_pages_deploy_pending_church_images();

create trigger churches_pages_deploy_upd
  after update on public.churches
  referencing old table as old_rows new table as new_rows
  for each statement execute function public.mark_pages_deploy_pending_churches();

create trigger churches_pages_deploy_del
  after delete on public.churches
  referencing old table as old_rows
  for each statement execute function public.mark_pages_deploy_pending_churches();

-- Catch up on photos added since the last rebuild.
update public.pages_deploy_state
   set deploy_pending = true,
       last_marked_at = now()
 where id = 1;
