-- Khawarizm Hub: database schema for Supabase (Postgres).
-- Run once: Supabase dashboard -> SQL Editor -> paste -> Run   (or: supabase db push). Safe to re-run.
-- Access model: ONLY the server (service_role key, bypasses RLS) touches these tables.
-- RLS is ON and there are NO policies, so the anon / authenticated keys can read and write nothing.

create table if not exists public.hub_items (
  collection text not null,                       -- opportunities | courses | groups | activities | suggestions
  id         text not null,
  published  boolean not null default false,      -- mirrors data.published (indexed)
  sort_order integer not null default 0,          -- mirrors data.order
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  data       jsonb not null,                      -- the full item, exactly the shape in shared/schema.js
  primary key (collection, id)
);
create index if not exists hub_items_public_idx on public.hub_items (collection, published, updated_at desc);

create table if not exists public.hub_settings (
  key text primary key,                           -- single row: 'main' = { links, announcement, youtube, ai }
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.hub_ai_tokens (
  id text primary key,
  hash text not null unique,                      -- SHA-256 of the token; the token itself is never stored
  created_at timestamptz not null default now(),
  data jsonb not null
);

create table if not exists public.hub_ai_proposals (
  id text primary key,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  data jsonb not null
);
create index if not exists hub_ai_proposals_status_idx on public.hub_ai_proposals (status);

create table if not exists public.hub_ai_audit (
  id bigint generated always as identity primary key,
  t timestamptz not null default now(),
  data jsonb not null
);

create table if not exists public.hub_rate_limits (
  key text primary key,
  hits integer not null,
  reset_at timestamptz not null
);

alter table public.hub_items        enable row level security;
alter table public.hub_settings     enable row level security;
alter table public.hub_ai_tokens    enable row level security;
alter table public.hub_ai_proposals enable row level security;
alter table public.hub_ai_audit     enable row level security;
alter table public.hub_rate_limits  enable row level security;
revoke all on public.hub_items, public.hub_settings, public.hub_ai_tokens, public.hub_ai_proposals, public.hub_ai_audit, public.hub_rate_limits from anon, authenticated;

-- One round trip for the whole public site (published content + settings). Called by /api/public on a cache miss.
create or replace function public.hub_public_bundle()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'settings',      coalesce((select value from public.hub_settings where key = 'main'), '{}'::jsonb),
    'opportunities', coalesce((select jsonb_agg(data) from public.hub_items where collection = 'opportunities' and published), '[]'::jsonb),
    'courses',       coalesce((select jsonb_agg(data) from public.hub_items where collection = 'courses' and published), '[]'::jsonb),
    'groups',        coalesce((select jsonb_agg(data) from public.hub_items where collection = 'groups' and published), '[]'::jsonb),
    'activities',    coalesce((select jsonb_agg(data) from public.hub_items where collection = 'activities' and published), '[]'::jsonb)
  );
$$;

-- Atomic fixed-window rate limiter (login, suggestions form, MCP). Returns true while under the limit.
create or replace function public.hub_rate_limit(p_key text, p_max integer, p_sec integer)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_hits integer;
begin
  insert into public.hub_rate_limits as r (key, hits, reset_at)
  values (p_key, 1, now() + make_interval(secs => p_sec))
  on conflict (key) do update set
    hits     = case when r.reset_at <= now() then 1 else r.hits + 1 end,
    reset_at = case when r.reset_at <= now() then now() + make_interval(secs => p_sec) else r.reset_at end
  returning hits into v_hits;
  if random() < 0.02 then delete from public.hub_rate_limits where reset_at < now() - interval '1 day'; end if;
  return v_hits <= p_max;
end $$;

revoke all on function public.hub_public_bundle() from public, anon, authenticated;
revoke all on function public.hub_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.hub_public_bundle() to service_role;
grant execute on function public.hub_rate_limit(text, integer, integer) to service_role;

notify pgrst, 'reload schema';
