# Supabase + cache (how data and caching work now)

## Data
`src/server/db/` is the only file that knows where data lives. Supabase Postgres through its REST API (PostgREST), plain `fetch`, no SDK, no dependencies.
Schema, RLS and two SQL functions: `supabase/migrations/20261204000000_init.sql`, the OAuth code table in `supabase/migrations/20261207000000_oauth.sql`, the deadline-status backfill in `supabase/migrations/20261208000000_deadline_status.sql`, the volunteering-category guard in `supabase/migrations/20261210000000_volunteering_category.sql`, and the private thumbnail bucket in `supabase/migrations/20261211000000_opportunity_thumbnails.sql` (run all five once in the Supabase SQL editor).

| Table | Holds |
|---|---|
| `hub_items` | opportunities, courses, groups, activities, suggestions: ONE ROW PER ITEM (`collection`, `id`, mirrored `published`/`sort_order`, full item in `data` jsonb = the shape in `src/shared/schema/`). New schema fields need no migration |
| `hub_settings` | single row `main` (links, announcement, youtube, ai) |
| `hub_ai_tokens` / `hub_ai_proposals` / `hub_ai_audit` | MCP tokens (SHA-256 only), approval queue, audit log |
| `hub_oauth_codes` | one-time OAuth authorization codes for MCP (SHA-256 + expiry, `20261207000000_oauth.sql`) |
| `hub_rate_limits` + `hub_rate_limit()` | atomic rate limiting (login, suggestions, MCP) |
| `hub_public_bundle()` | the whole public site in ONE round trip |
| Storage bucket `opportunity-thumbnails` | private 16:9 WebP card images; uploaded/read only by the server and exposed publicly through `/api/media/opportunity-thumbnails/*` |

### Opportunity thumbnails
- Run `supabase/migrations/20261211000000_opportunity_thumbnails.sql`. It creates a **private** bucket (8 MB limit; JPG/PNG/WebP/GIF accepted on input). There are deliberately no `anon`/`authenticated` storage policies.
- `SUPABASE_SERVICE_ROLE_KEY` (or `SUPABASE_SECRET_KEY`) is server-only. The admin upload endpoint stores the image, and the public media route proxies it with a 7-day cache header.
- The frontend crops, resizes and compresses to 1200×675 WebP before upload; the server validates the real image bytes and repeats the safe resize/compression step.
- The opportunity record keeps only the storage key in `hub_items.data.thumbnail`. Existing records without the field continue to use the category fallback.
- Without Supabase, local development stores the same keys under `.data/thumbnails` (override with `HUB_THUMBNAIL_DIR`). On Vercel, thumbnails always require Supabase Storage; the local override is ignored so images cannot disappear into an ephemeral filesystem.

Security: the browser never talks to Supabase. Only the server uses `SUPABASE_SERVICE_ROLE_KEY` (or a new `sb_secret_...` key). New `sb_secret_...` keys are sent in the `apikey` header only; legacy JWT service-role keys also use `Authorization: Bearer`. RLS is on with no policies and the functions are revoked from `anon`/`authenticated`, so even the public anon key can read nothing.
Env: `SUPABASE_URL`, plus `SUPABASE_SECRET_KEY` or `SUPABASE_SERVICE_ROLE_KEY` (the Vercel Marketplace integration sets both). Without them: local `.data/db.json` in dev; ephemeral `/tmp` on Vercel (admin shows a red warning).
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
2. `/admin` -> the red "storage is temporary" note is gone, and the thumbnail storage note says Supabase Storage.
3. Edit an opportunity, choose an image, click **قص وتحسين**, then **حفظ**. The drawer shows upload progress and a short upload-session ID; the response must report `storage: "supabase"`.
4. Publish an item, then reload `/opportunities`: it must show right away (if it only shows after ~5 min, the purge is not working: check the function logs for "cache purge failed").
5. `curl -sI https://<site>/api/public` twice: second response `x-vercel-cache: HIT` (or STALE).

## Migrations

Run the files in `supabase/migrations/` in name order in the Supabase SQL Editor. All are safe to re-run.
`20261214000000_pulse_periods.sql` adds the visitor's place in today's line and the monthly/yearly
totals (they start counting from the day it runs).
