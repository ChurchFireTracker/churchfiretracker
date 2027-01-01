-- Publish initial seed incidents whose linked sources support description, cause, and severity.
-- Any seed incident lacking that support remains in_review.
with published as (
  update public.incidents i
  set status = 'published'
  where i.id in ('inc_001', 'inc_002', 'inc_003', 'inc_004', 'inc_005', 'inc_006', 'inc_007', 'inc_008', 'inc_009', 'inc_010', 'inc_011', 'inc_012', 'inc_013', 'inc_014', 'inc_015')
  and i.status = 'in_review'
  and cardinality(private.missing_publication_support(i.id)) = 0
  returning i.id
)
insert into public.change_log (table_name, record_id, field, old_value, new_value, reason)
select 'incidents', p.id, 'status', 'in_review', 'published',
       'Initial seed publication: linked sources support description, cause, and severity.'
from published p
order by p.id;
