-- Backfill deadlineStatus for opportunities saved before the deadline-status field existed.
-- The item itself stays in hub_items.data (jsonb), so no column change is needed.
-- Mapping: an ISO date -> 'date'; empty -> 'none'; other legacy text -> 'unknown'.
-- Safe to re-run: rows that already have a deadlineStatus are left untouched.

update public.hub_items
set data = data || jsonb_build_object(
  'deadlineStatus',
  case
    when coalesce(data->>'deadline','') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then 'date'
    when coalesce(data->>'deadline','') = '' then 'none'
    else 'unknown'
  end
)
where collection = 'opportunities'
  and coalesce(data->>'deadlineStatus','') = '';

notify pgrst, 'reload schema';
