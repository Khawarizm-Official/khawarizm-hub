-- Volunteering / تطوع: a new opportunity category.
--
-- Opportunity categories live in hub_items.data->>'type' (jsonb) and are validated by the
-- application taxonomy (src/shared/schema/taxonomy.ts). There is no Postgres enum, CHECK
-- constraint or column to change, so this migration performs no DDL and no row is reclassified:
-- every existing opportunity keeps its current type (backward compatible, safe to re-run).
--
-- It only records the category in the migration ledger and reports stored values that are
-- outside the known list, so a bad/legacy value is visible instead of silently ignored.
-- Review candidates by hand with: npm run report:volunteering
--
-- Rollback: nothing to undo in the database (no DDL, no row touched) — simply do not apply this file to a
-- fresh environment, or delete its entry from the migration ledger. To revert one opportunity, change its
-- `type` back in /admin; existing rows were never modified.

do $$
declare
  known_types text[] := array[
    'grant', 'competition', 'course', 'workshop', 'internship', 'job', 'volunteering'
  ];
  unknown_types text[];
  volunteering_rows integer;
begin
  select coalesce(array_agg(distinct data->>'type'), array[]::text[])
    into unknown_types
    from public.hub_items
   where collection = 'opportunities'
     and not (coalesce(data->>'type', '') = any (known_types));

  select count(*)
    into volunteering_rows
    from public.hub_items
   where collection = 'opportunities'
     and data->>'type' = 'volunteering';

  raise notice 'volunteering category ready; existing volunteering rows: %', volunteering_rows;
  if cardinality(unknown_types) > 0 then
    raise notice 'opportunities with an unknown type (kept unchanged): %', unknown_types;
  end if;
end $$;
