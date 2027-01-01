-- Publish second seed batch incidents whose linked sources support description, cause, and severity.
-- Each incident is published separately; if the publication trigger rejects one, it remains in_review.
do $$
declare
  target text;
begin
  foreach target in array array['inc_016', 'inc_017', 'inc_018', 'inc_019', 'inc_020', 'inc_021', 'inc_022', 'inc_023', 'inc_024', 'inc_025', 'inc_026', 'inc_027', 'inc_028']::text[]
  loop
    begin
      with published as (
        update public.incidents i
        set status = 'published'
        where i.id = target
          and i.status = 'in_review'
        returning i.id
      )
      insert into public.change_log (table_name, record_id, field, old_value, new_value, reason)
      select 'incidents', p.id, 'status', 'in_review', 'published',
             'Second seed batch publication: linked sources support description, cause, and severity.'
      from published p;
    exception when check_violation then
      raise warning 'Incident % remains in_review: %', target, sqlerrm;
      insert into public.change_log (table_name, record_id, field, old_value, new_value, reason)
      values ('incidents', target, 'status', 'in_review', 'in_review',
              'Second seed batch publication rejected: ' || sqlerrm);
    end;
  end loop;
end;
$$;
