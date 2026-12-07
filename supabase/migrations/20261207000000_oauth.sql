-- OAuth authorization codes for the MCP server.
-- Only a SHA-256 of each code is stored; the exchange deletes the row, so a code is one-time.
-- Run once in the Supabase SQL editor (safe to re-run).

create table if not exists public.hub_oauth_codes (
  hash       text primary key,
  expires_at bigint not null,                    -- epoch milliseconds
  created_at timestamptz not null default now()
);
create index if not exists hub_oauth_codes_expires_idx on public.hub_oauth_codes (expires_at);

alter table public.hub_oauth_codes enable row level security;
revoke all on public.hub_oauth_codes from anon, authenticated;

notify pgrst, 'reload schema';
