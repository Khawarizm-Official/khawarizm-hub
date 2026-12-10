# Supabase + cache (how data and caching work now)

## Data
`src/server/db/` is the only file that knows where data lives. Supabase Postgres through its REST API (PostgREST), plain `fetch`, no SDK, no dependencies.
Schema, RLS and two SQL functions: `supabase/migrations/20261204000000_init.sql`, the OAuth code table in `supabase/migrations/20261207000000_oauth.sql`, the deadline-status backfill in `supabase/migrations/20261208000000_deadline_status.sql`, and the volunteering-category guard in `supabase/migrations/20261210000000_volunteering_category.sql` (run all four once in the Supabase SQL editor).

| Table | Holds |
|---|---|
| `hub_items` | opportunities, courses, groups, activities, suggestions: ONE ROW PER ITEM (`collection`, `id`, mirrored `published`/`sort_order`, full item in `data` jsonb = the shape in `src/shared/schema/`). New schema fields need no migration |
| `hub_settings` | single row `main` (links, announcement, youtube, ai) |
| `hub_ai_tokens` / `hub_ai_proposals` / `hub_ai_audit` | MCP tokens (SHA-256 only), approval queue, audit log |
| `hub_oauth_codes` | one-time OAuth authorization codes for MCP (SHA-256 + expiry, `20261207000000_oauth.sql`) |
| `hub_rate_limits` + `hub_rate_limit()` | atomic rate limiting (login, suggestions, MCP) |
| `hub_public_bundle()` | the whole public site in ONE round trip |

Security: the browser never talks to Supabase. Only the server uses `SUPABASE_SERVICE_ROLE_KEY` (or a new `sb_secret_...` key). RLS is on with no policies and the functions are revoked from `anon`/`authenticated`, so even the public anon key can read nothing.
Env: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (the Vercel Marketplace integration sets both). Without them: local `.data/db.json` in dev; ephemeral `/tmp` on Vercel (admin shows a red warning).
Old Upstash data: `node scripts/migrate-to-supabase.ts` (idempotent; `--dry` first; `--file old-store.json` for a local file).
Region: pick the Vercel function region closest to the Supabase region (e.g. Supabase eu-central-1 -> add `"regions": ["fra1"]` to `vercel.json`).

## Cache (`src/server/cache/purge.ts`)
1. Vercel CDN: `/api/public` 5 min + stale-while-revalidate 1 day; `/api/youtube/latest` 15 min.
2. Every write (admin, AI/MCP, approval queue; all pass through `content.js`) purges the CDN tag `hub-public` -> visitors see it immediately. The TTL is only the safety net.
3. Browser: `max-age=0, must-revalidate` + weak ETag (304, no body).
4. Next.js ISR (`revalidate = 300`) + `revalidatePath('/', 'layout')` after admin writes. The API keeps its CDN cache headers and ETag.
5. If the database is unreachable/paused, the function serves its last good bundle (and the browser its saved copy).
6. Static assets: images 7 days, css/js 1 h + swr (filenames are not hashed; hashed names come with the Next.js migration).
`GET /api/health` pings the database; `vercel.json` runs it daily as a cron so a free Supabase project is not paused for inactivity.

## Verify after deploy (2 minutes)
1. `/api/health` -> `{"ok":true,"storage":"supabase"}`.
2. `/admin` -> the red "storage is temporary" note is gone.
3. Publish an item, then reload `/opportunities`: it must show right away (if it only shows after ~5 min, the purge is not working: check the function logs for "cache purge failed").
4. `curl -sI https://<site>/api/public` twice: second response `x-vercel-cache: HIT` (or STALE).
