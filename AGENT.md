# AGENT.md — Khawarizm Hub (مجتمع خوارزم)

Read this file first. It is the project's memory: what we are building, why, the rules, and how to continue without re-asking the owner.

## 1. What this is
**Khawarizm Hub** is a new, separate website from the official Khawarizm site (the formal one that presents the team/services to investors and clients).
The Hub is the community front door of Khawarizm (Arabic, RTL, Egyptian-dialect copy):
- Shows every opportunity (mostly free grants, competitions, free courses, workshops) published on the YouTube channel **Khawarizm Opportunity Family**.
- Presents Khawarizm's services (programming content, making courses) and all social accounts, plus the latest YouTube video.
- Community: groups (workshops, German-language scholarship groups, more), activities, improvement-suggestion form.
- Courses + exams are a **later phase** (page exists as "coming soon").

### Hard scope rules (from the owner)
- **No login/accounts now.** Login comes much later and only to let users *save* opportunities. Do not design or build auth.
- **No applying through the Hub.** Each opportunity has a details page and a button to the official source link. Applying happens elsewhere.
- Opportunity details are filled manually now. Later an AI pipeline (MCP-connected API) writes opportunities itself — keep the data shape stable (section 6).
- The official site is linked out (About + Services pages live there, see `/about`).
- **Never invent facts**: no fake numbers, names, prices, dates. Unknown values stay `[bracketed]` placeholders (e.g. `[اسم الفرصة]`). Components render `[...]` values with a dashed placeholder style automatically.

## 2. Owner and working style
- Owner: Ahmed ("Thunder"/"Bahrawy"), self-taught full-stack developer, founder of Khwarizm Academy. Always respond in **English**, short and direct (UI copy stays Arabic/RTL).
- He wants lean, smart work: don't burn resources, don't over-think, but deliver high quality. Ask at most one question, and only when truly blocked.
- He prefers seeing real output over discussion. Say plainly what is verified and what is not.

## 3. Design language (decided — do not change without being asked)
- **Light theme only** for now (cream paper + dotted grid). A dark theme was explored and rejected for v1.
- **Hand-drawn "Excalidraw / whiteboard" style**, inspired by codinggopher.com: wobbly borders (SVG turbulence filter), hard offset shadows, hatched fills, highlighter marks, squiggle underlines that draw in, small handwritten annotations with arrows. Secondary reference: mosalah-team.com (Arabic, warm, chunky gold buttons, friendly tone).
- Colors come from the Khawarizm logo (gold + blue on navy). Gold = primary action, blue = links/accents, navy ink = text/borders/footer. All tokens: `src/styles/tokens.css`.
- Fonts (from the owner's Figma type scale): **Cairo ExtraBold** headings, **Readex Pro** (H4, eyebrow, labels, buttons, nav), **Almarai** body, **IBM Plex Mono** code, plus **Playpen Sans Arabic** only for tiny hand notes.
  Scale: H2 56/72, H3 40/56, H4 24/36, eyebrow 16/28, label 13/20, body-lg 20/36, body 16/30, small 14/26, button 15/24, code 13/20. Mobile: H2→44/60, H3→36/50, H4→20/32 (Figma Mobile H1/H2/H4).
- Icons: hand-drawn stroke icons only, registry in `src/shared/icons/paths.ts` (social: YouTube, WhatsApp, Telegram, Facebook, LinkedIn, Instagram, TikTok, X, mail; category: cap, trophy, book, pencil; misc). No emoji, no icon fonts, no brand-logo images.
- Motion: button press (moves into its shadow), card lift, section rise, squiggle/arrow/check "draw-in", skeleton shimmer, filtered cards pop in. **Always** respect `prefers-reduced-motion` (already in `src/styles/motion.css`). The section `rise` keyframe starts at `opacity:.001` (not `0`) so LCP can record the first paint without changing the visible fade.
- Accessibility: real `<a>/<button>/<label>/<input>`, visible focus ring, skip link, text contrast ≥ 4.5:1, `aria-label` on icon-only controls, decorative SVG `aria-hidden`.
- Logo: `public/assets/img/logo.jpg` (gold/blue scholar head inside an arch). It is white-backed, so it always sits in a white tile.

## 4. Pages (all pre-login, Next.js App Router)
| Route | File | Purpose |
|---|---|---|
| `/` | `src/features/home/` (route `src/app/(site)/page.tsx`) | Hero + latest video, how it works (3 steps), latest 3 opportunities, services, community CTA |
| `/opportunities` | `src/features/opportunities/pages/OpportunitiesPage.tsx` | Search + filters (type, status, country, query) + category links + grid + empty state |
| `/opportunities/type/[type]` | `src/features/opportunities/pages/OpportunityCategoryPage.tsx` | One indexable page per category (e.g. `/opportunities/type/volunteering`): intro, breadcrumb, CategoryNav, filtered list |
| `/opportunities/[id]` | `src/features/opportunities/pages/OpportunityDetailPage.tsx` | Details: summary, eligibility, benefits, how to apply, quick facts, official-link button, related |
| `/community` | `src/features/community/` | Groups, activities, suggestion form (`#groups`, `#suggest`) |
| `/courses` | `src/features/courses/` | "Coming soon" + how to learn a course dropped without signing up |
| `/about` | `src/features/about/` | Links to the official site's About and Services pages + why Hub ≠ official site |
| `/suggestion-sent` | `src/features/suggestions/SuggestionSentPage.tsx` | Success after the suggestion form |
| `/admin` | `src/features/admin/` (route `src/app/(admin)/admin/page.tsx`) | Login + dashboard (noindex) |
| 404 | `src/app/not-found.tsx` + `src/app/(site)/not-found.tsx` | Not found |

Legacy URLs: `*.html` permanent-redirects in `next.config.ts`; `/opportunity.html?id=` is
rewritten to `src/app/(site)/opportunity/page.tsx`, which redirects to `/opportunities/[id]`.
Mobile: every page is responsive (breakpoint 820px); the header collapses to a burger menu.
Design source of truth for visuals: the Claude design canvas https://claude.ai/artifact/H74kr9NUgn9H77yo9RrNT7 (desktop pages, 390px mobile boards, states sheet).

## 5. Project structure and conventions
TypeScript (strict), Next.js App Router, `@/*` → `src/*`. Each layer only imports from the layers below it
(enforced by ESLint `no-restricted-imports`):

```
src/app/        routes only: thin page/layout/route files that import from features/
src/features/   one folder per product feature; each exposes an index.ts (its public API)
                home · opportunities · community · courses · about · suggestions · youtube · admin
src/server/     everything that runs only on the server: api/ (router + routes/) · db/ · content/ ·
                auth/ · cache/ · ai/ · mcp/ · youtube/ · og/ · config/env.ts (the only process.env reader)
src/shared/     used by server and browser: schema/ (content structure) · types/ · config/ ·
                icons/ · lib/ · seo/ · ui/ (Icon, layout/Header, Footer, Announcement…)
src/styles/     tokens → base → layout → components/ → pages/ → motion → responsive (import order = cascade)
src/assets/fonts/  fonts used by next/font and the OG images
scripts/        test-api.ts (integration tests), api-server.ts, mock-postgrest.ts, migrate-to-supabase.ts
docs/           CONTENT-MODEL · MCP · SUPABASE · migration brief
```
Each folder under `src/` has a short README.md. File naming: `PascalCase.tsx` components, `PascalCase.client.tsx`
for components that run in the browser (never import `@/server`), `kebab-case.ts` for everything else.

Rules:
1. **One source per thing.** Colors/type/spacing only in `src/styles/tokens.css`. Links/nav/social/footer only in `src/shared/config/`. Content shape only in `src/shared/schema/` (+ the domain types in `src/shared/types/domain.ts`). Icons only in `src/shared/icons/paths.ts`.
2. **Reusable look = component + a file in `src/styles/components/`**, never a copy-pasted inline style. Page-only layout goes in `src/styles/pages/`. Avoid `!important`.
3. Naming: BEM-lite (`.card`, `.card__title`, `.chip--sm`), utilities for tokens (`.t-h3`, `.fill-yellow`, `.bg-green`, `.mt-2`).
4. Hand-drawn surface: add class `sketch` (+ `fill-*`) to any box. Rounded variant `sketch--round`. Don't put `filter` on text.
5. External destinations come from the `links` settings (defaults in `src/shared/config/links.ts`, edited in /admin).
6. RTL first: use logical properties (`inset-inline`, `margin-inline`, `padding-block`). Arabic numerals in UI copy.
7. Public pages are server components with `export const revalidate = 300`; read data through `getPublicData()` (`src/server/content/public-data.ts`), never fetch the site's own API. Client components only where interaction is required (`OpportunityList`, `SuggestForm`, `YouTubeCard`, `Header`, the admin).
8. Add a page: add `{ path, nav?, sitemap? }` to `src/shared/config/pages.ts` (navigation and sitemap follow), create `src/features/<name>/` with an `index.ts`, and a thin `src/app/(site)/<route>/page.tsx` that calls `createPageMetadata(...)` and re-exports the feature page.
9. Add an opportunity: use `/admin` (or POST `/api/admin/opportunities`). `src/server/content/fallback-data.ts` is only a fallback.
10. New editable field/collection: add it to the domain type in `src/shared/types/domain.ts` and to `src/shared/schema/collections/` first (a field key that is not a property of the type is a compile error); validation, the admin form and MCP tools follow automatically; then render it publicly and extend `scripts/test-api.ts`.
11. New API endpoint: add a handler in `src/server/api/routes/` and one line in the route table in `src/server/api/router.ts`.
12. Before finishing: `bun run check` (typecheck + lint + API tests). Format with `bun run format`.

## 6. Data model
```
Opportunity {
  id: string            // 'opp-1' → URL param today, slug later
  type: 'grant'|'competition'|'course'|'workshop'|'internship'|'job'|'volunteering'
  status: 'open'|'soon'|'ended'
  country: 'egypt'|'arab'|'europe'|'online'
  funding: 'free'|...   // 'free' shows the green "مجانية" chip
  title, org, summary, notes: string
  deadline: string      // 'YYYY-MM-DD' only when deadlineStatus = 'date'
  deadlineStatus: 'date'|'not_announced'|'unknown'|'rolling'|'none'
  eligibility[], benefits[], steps[]: string[]
  applyUrl: string      // official source link (button "قدّم من الرابط الرسمي")
  sourceVideoUrl: string
  updatedAt: 'YYYY-MM-DD'
}
```
Taxonomy (labels) is in `src/shared/schema/taxonomy.ts`. Future AI/MCP writer must emit exactly this shape.

**Categories** (`type`) are `grant`, `competition`, `course`, `workshop`, `internship`, `job`, `volunteering` (تطوع).
They are a closed list validated by the schema; there is no category table. Adding a category means one entry in
`taxonomy.ts` (label, `labelEn`, icon, chip colour, search synonyms) — the admin form, validation, MCP enum,
filters, SEO keywords and category page/sitemap/footer links follow from it. Category pages live at
`/opportunities/type/<key>` (`build-category-metadata.ts`, copy in `features/opportunities/lib/categories.ts`).
Never guess a category for an announcement; `scripts/report-volunteering.ts` (read-only) lists likely
mislabelled volunteering records for manual review.

## 6b. Admin, API, storage and YouTube (added Dec 2026)
- **Production URL:** https://khawarizmhub.vercel.app (spelled exactly as the owner gave it; confirm it is not a typo for "hub").
- **/admin**: one admin, username + password from env (`ADMIN_USERNAME`, `ADMIN_PASSWORD`), session = HMAC-signed HttpOnly SameSite=Strict cookie (`SESSION_SECRET`, 12h), constant-time compare, login rate limit (8 / 15 min / IP), CSRF header `X-Hub-Admin: 1` + origin check on mutations. No email login, no accounts. If the API is unreachable, `/admin` offers an in-memory **preview mode** for design review.
- **API contract** (stable): `GET /api/public`, `GET /api/youtube/latest`, `POST /api/suggestions`, `POST /api/auth/login|logout`, `GET /api/auth/session`, `GET /api/admin/overview`, `GET|POST /api/admin/:collection`, `PUT|DELETE /api/admin/:collection/:id`, `GET|PUT /api/admin/settings`, `POST /api/admin/youtube/preview`, `POST /api/admin/media/opportunity-thumbnails`, `GET /api/media/opportunity-thumbnails/*`, MCP at `/api/mcp`, and the OAuth endpoints (`/api/oauth/register|authorize|token`, metadata under `/.well-known/oauth-*`). Collections: opportunities, courses, groups, activities, suggestions. Everything editable is listed in `docs/CONTENT-MODEL.md`.
- **Storage:** Supabase Postgres via its REST API (`src/server/db/`, no SDK). Env `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` (server only; the Vercel Marketplace integration sets them). Schema, RLS and 2 SQL functions in `supabase/migrations/` (plus the OAuth one-time code table and private `opportunity-thumbnails` Storage bucket). One row per item (`hub_items`), settings row, AI tables, OAuth codes, atomic rate limiter. Opportunity thumbnails are optional 16:9 WebP objects; records keep only their storage key. Without Supabase: local `.data/db.json` + `.data/thumbnails` in dev and **ephemeral /tmp on Vercel (data is lost; the admin shows a red warning)**. Old Upstash data: `scripts/migrate-to-supabase.ts`. Details: `docs/SUPABASE.md`.
- **Public caching:** Vercel CDN (`Vercel-CDN-Cache-Control` 5 min + swr 1 day, cache tag `hub-public`), purged on EVERY write through `src/server/content/content-service.ts` (`src/server/cache/purge.ts`), weak ETag/304, last-good fallback if the DB is down. Pages use Next ISR (`revalidate = 300`) and the API route calls `revalidatePath('/', 'layout')` after writes, so changes appear immediately; the TTL is the safety net.
- **YouTube (no API key):** channel RSS feed for the latest upload + oEmbed for any video. Modes in /admin → اليوتيوب: **latest** (always newest upload; optional "hide Shorts" = skips vertical videos, detected through oEmbed height>width, checks up to 8) or **pinned** (a specific video URL/ID). The channel can be a UC… ID, a channel URL or an @handle (handle is resolved by reading the channel page: best-effort; the UC ID is the reliable form) and can come from `YOUTUBE_CHANNEL_ID`. The home card is a click-to-play facade (thumbnail first, `youtube-nocookie` iframe on click). Feed limits: latest 15 uploads, includes Shorts/live. **Not verified against live YouTube from the build sandbox** (no outbound access there): parsers are unit-tested, the live fetch must be checked after deploy.
- **Deploy (Vercel):** import the repo; Vercel detects Next.js (Bun lockfile is committed, build `bun run build`, output `.next`). Run `supabase/migrations/*.sql` in Supabase, add the Supabase integration (or `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`), `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `SESSION_SECRET`, optional `YOUTUBE_CHANNEL_ID`, redeploy, open `/admin`. `next.config.ts` sets legacy redirects, security headers and noindex on /admin and /api; `vercel.json` only keeps the daily cron on `/api/health` (keeps a free Supabase project awake).
- **AI access (MCP) — added Dec 2026.** `POST /api/mcp` (stateless Streamable HTTP) + /admin → الذكاء الاصطناعي. Per-token permission matrix (read none/published/all; create/update/delete/publish deny/approval/allow; denied fields; settings groups none/read/approval/write; YouTube preview), quotas, expiry, kill switch (`settings.ai.enabled`, off by default), approval queue, audit log. **OAuth 2.1** (authorization code + PKCE S256, dynamic client registration, admin-only consent at `/oauth/authorize`, one-time codes in `hub_oauth_codes`) issues the same normal `hubmcp_` tokens, so they stay visible and revocable in /admin. Code: `src/server/ai/` (tokens, permissions, proposals, audit), `src/server/oauth/`, `src/server/mcp/` (tools generated from `src/shared/schema/`), `src/server/content/content-service.ts` (the ONE write path used by admin, AI and the queue). Full design, rules and client setup: `docs/MCP.md`. Never bypass `content.js` and never add a write path that skips `ai.js` permission checks.
- Security notes: the admin password is read from env as plain text (owner's choice): use a long one. Public suggestion endpoint is rate-limited (5/hour/IP) with a honeypot field. All URLs are validated (https/mailto/relative only) on the server and again before rendering.

## 7. Status and known gaps
Done: the TypeScript + structure refactor (branch `refactor/typescript-structure`): all JS → strict TS, layered `src/`
(app → features → shared/server), schema-typed collections, one route table for the API, the admin rewritten as React
(no more generated bundle). Behavior unchanged: same HTML, CSS, headers, API responses and OG images.
Done: the Next.js migration (branch `refactor/nextjs`): server-rendered public pages, ISR,
per-page metadata/canonical/OG/Twitter, JSON-LD, dynamic OG images, sitemap/robots, legacy
redirects, the unchanged API adapter and MCP, and the vanilla admin mounted at `/admin`.
Visual parity was checked at 1440px and 390px against the old build; Lighthouse on the
production build is 100/100/100/100 (mobile + desktop) on `/`, `/opportunities` and a
detail page. `bun run test:api` passes 40 tests per backend (local-file + mock backend), including the thumbnail upload/media and MCP image workflows.
Also done (Dec 2026): /admin, the whole API, YouTube integration, suggestions inbox,
announcement bar, real data loading, canonical URLs on khawarizmhub.vercel.app.
Open:
- Real values in the admin: links/accounts, first opportunities, groups (everything shows empty states until then).
- Supabase must be connected (SQL run + env vars) before real use, otherwise data is ephemeral on Vercel. Purge and live Supabase calls were not run from the build sandbox: do the 4 checks at the end of `docs/SUPABASE.md` after deploy.
- Live YouTube fetch not verified in the sandbox (see 6b); check /admin → اليوتيوب → معاينة after deploy.
- MCP not yet tried with a real AI client / hosted connector; OAuth 2.1 is implemented and covered by the API suite but the browser consent flow still needs a manual run with a real connector (see docs/MCP.md).
- Phase 2 editable areas (hero copy, services, about text, taxonomy): see `docs/CONTENT-MODEL.md`. Opportunity thumbnails are now live.

## 8. Next step
The React/Next.js + SEO + caching migration is done (brief: `docs/NEXT-AGENT-REACT-SEO.md`).
Keep the design, tokens, copy, data shape and URLs unchanged. Remaining work is operational:
connect Supabase, fill real content, verify live YouTube/MCP after deploy, and do the
post-deploy checks in `docs/SUPABASE.md`.

## 9. Performance + admin v2 pass (Dec 2026)
- **Why the site was heavy:** every `.sketch` surface AND every `<Icon>` ran an SVG `feTurbulence` filter (CPU raster per element). Removed: the irregular `border-radius` keeps the hand-drawn look. Opt back in on ONE big surface with `.sketch--rough` / `<Icon rough>` only. `.section` got `content-visibility: auto`.
- **Cache rules:** `revalidatePath` + CDN purge now run ONLY from `purgePublicCache()` (called by `content-service` after a public write). The API route no longer revalidates on every POST (logins, suggestions and MCP reads used to throw the whole site cache away). The CDN purge runs after the response (`waitUntil`).
- **YouTube:** server-render fetches use the shared Next data cache (15 min), not just the per-instance memory map. Admin/MCP previews stay uncached.
- **Admin API:** `/api/admin/overview` is one parallel, light query (`db.collectionCounts()`); the admin client caches lists/overview (stale-while-revalidate) and badges no longer reload on every navigation.
- **Admin UI:** schema fields have `group`/`width`/`placeholder` and collections have `sections` (admin form blocks). New controls: chips for short selects, list editor for `lines`, URL field with open link, date shortcuts, counters, switches. The add/edit form slides in as a floating hand-drawn card (margins, rounded sketch border, hard shadow, blurred scrim); the suggestion inbox opens a **read-only viewer** (nothing the visitor wrote is editable, only the status). Drawer has live preview (opportunities), unsaved-changes guard, Ctrl+S, focus trap. Lists have counts, sort, bulk actions, optimistic switch, keyboard `/` and `n`. `ConfirmDialog` replaces `window.confirm`. Skeletons (`components/Skeleton.client.tsx`, `(site)/loading.tsx`) replace "جاري التحميل".
- **MCP hardening:** JSON-RPC errors for bad body / internal errors (never an HTML 500), per-message isolation, CORS preflight for allowed origins only, malformed `Origin` -> 403, failed-auth rate limit (20/min/IP), tool annotations (read-only / destructive hints), audit + quota are best effort (a logging failure can no longer make the AI retry and duplicate a write). OAuth adds same-origin checks on the consent POST, rate-limited registration/token endpoints, signed client ids, hashed one-time codes, PKCE and admin-credential consent.

## 10. Sharing, visitor pulse and opportunity images (Dec 2026)
- **Sharing links:** opportunity links use `shareUrl(id, sid)` and may include `?s=<12-char sid>`. The `sid` is public and identifies the sender's shared link; keep the separate 24-character `vid` private. Preserve all other query parameters when removing `?s=`. Sharing tools use the existing icons and Arabic text only; never add emoji.
- **Pulse privacy:** pulse storage records only anonymous random identifiers, opportunity/event keys, dates and aggregate counters. Never store or expose names, email addresses, IPs, user agents, raw URLs or any other personal data. `vid` and `sid` are browser-generated and access to `localStorage`/`sessionStorage` must always fail safely; blocked storage or missing pulse SQL must degrade to `{disabled:true}` without breaking the public site.
- **No fake numbers:** visitor, today, view, share and open counts must come from the pulse API/database only. Never seed, estimate or display placeholder pulse/impact numbers as if they were real. Before the pulse migration is applied, hide or disable pulse data rather than inventing a fallback count.
- **Image aspects:** the opportunity cover (`thumbnail`) is 16:9 WebP at 1200×675. Additional gallery images may be 16:9 or 1:1; 1:1 WebP is 1080×1080 and its storage key ends in `-sq`. A square key is valid in `gallery[]` but invalid as the cover thumbnail. Chat/MCP uploads pass the image file directly (never base64), choose `aspect: "16:9"` for the cover and `aspect: "1:1"` for square gallery images.
