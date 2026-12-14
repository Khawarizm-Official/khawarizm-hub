-- Khawarizm Hub: the visitor's place in today's line + monthly and yearly unique visitors.
-- Run once in the Supabase SQL Editor AFTER 20261213000000_pulse.sql. Safe to re-run.

alter table public.hub_seen add column if not exists n bigint;

create or replace function public.hub_visit(p_vid text, p_day text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_num bigint; v_fresh boolean := false; v_rank bigint;
  v_month text := left(p_day, 7); v_year text := left(p_day, 4);
begin
  insert into public.hub_visitors (vid) values (p_vid) on conflict (vid) do nothing;
  if found then
    v_fresh := true;
    v_num := public.hub_bump('visitors');
    update public.hub_visitors set num = v_num where vid = p_vid;
  else
    select num into v_num from public.hub_visitors where vid = p_vid;
  end if;

  insert into public.hub_seen (kind, subject, actor) values ('day', p_day, p_vid) on conflict do nothing;
  if found then
    v_rank := public.hub_bump('day:' || p_day);
    update public.hub_seen set n = v_rank where kind = 'day' and subject = p_day and actor = p_vid;
  else
    select n into v_rank from public.hub_seen where kind = 'day' and subject = p_day and actor = p_vid;
  end if;

  insert into public.hub_seen (kind, subject, actor) values ('month', v_month, p_vid) on conflict do nothing;
  if found then perform public.hub_bump('month:' || v_month); end if;
  insert into public.hub_seen (kind, subject, actor) values ('year', v_year, p_vid) on conflict do nothing;
  if found then perform public.hub_bump('year:' || v_year); end if;

  if random() < 0.01 then
    delete from public.hub_seen where
      (kind = 'day' and created_at < now() - interval '40 days') or
      (kind = 'month' and created_at < now() - interval '62 days') or
      (kind = 'year' and created_at < now() - interval '400 days');
  end if;

  return jsonb_build_object('number', v_num, 'fresh', v_fresh, 'rank', v_rank,
    'today', coalesce((select n from public.hub_counters where key = 'day:' || p_day), 0));
end $$;

revoke all on function public.hub_visit(text, text) from public, anon, authenticated;
grant execute on function public.hub_visit(text, text) to service_role;
notify pgrst, 'reload schema';
