-- Khawarizm Hub: anonymous visitor pulse.
-- Run once in the Supabase SQL Editor. Safe to re-run.
-- Only pseudonymous visitor/share ids and aggregate counters are stored here — never names, IPs or user agents.

create table if not exists public.hub_visitors (
  vid text primary key, num bigint, created_at timestamptz not null default now());

create table if not exists public.hub_seen (
  kind text not null, subject text not null, actor text not null,
  created_at timestamptz not null default now(), primary key (kind, subject, actor));

create table if not exists public.hub_counters (key text primary key, n bigint not null default 0);

alter table public.hub_visitors enable row level security;
alter table public.hub_seen enable row level security;
alter table public.hub_counters enable row level security;
revoke all on public.hub_visitors, public.hub_seen, public.hub_counters from anon, authenticated;

create or replace function public.hub_bump(p_key text) returns bigint
language sql security definer set search_path = public as $$
  insert into public.hub_counters as c (key, n) values (p_key, 1)
  on conflict (key) do update set n = c.n + 1
  returning n;
$$;

create or replace function public.hub_visit(p_vid text, p_day text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_num bigint; v_fresh boolean := false;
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
  if found then perform public.hub_bump('day:' || p_day); end if;
  if random() < 0.01 then
    delete from public.hub_seen where kind = 'day' and created_at < now() - interval '40 days';
  end if;
  return jsonb_build_object('number', v_num, 'fresh', v_fresh,
    'today', coalesce((select n from public.hub_counters where key = 'day:' || p_day), 0));
end $$;

create or replace function public.hub_track(p_kind text, p_subject text, p_actor text, p_counter text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  insert into public.hub_seen (kind, subject, actor) values (p_kind, p_subject, p_actor) on conflict do nothing;
  if not found then return false; end if;
  perform public.hub_bump(p_counter);
  return true;
end $$;

create or replace function public.hub_counts(p_keys text[]) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(key, n), '{}'::jsonb) from public.hub_counters where key = any(p_keys);
$$;

revoke all on function public.hub_bump(text), public.hub_visit(text, text),
  public.hub_track(text, text, text, text), public.hub_counts(text[]) from public, anon, authenticated;
grant execute on function public.hub_bump(text), public.hub_visit(text, text),
  public.hub_track(text, text, text, text), public.hub_counts(text[]) to service_role;
notify pgrst, 'reload schema';
