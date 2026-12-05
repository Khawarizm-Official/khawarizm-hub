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
- The official site is linked out (About + Services pages live there, see `about.html`).
- **Never invent facts**: no fake numbers, names, prices, dates. Unknown values stay `[bracketed]` placeholders (e.g. `[اسم الفرصة]`). Components render `[...]` values with a dashed placeholder style automatically.

## 2. Owner and working style
- Owner: Ahmed ("Thunder"/"Bahrawy"), self-taught full-stack developer, founder of Khwarizm Academy. Talk to him in **Egyptian Arabic**, short and direct.
- He wants lean, smart work: don't burn resources, don't over-think, but deliver high quality. Ask at most one question, and only when truly blocked.
- He prefers seeing real output over discussion. Say plainly what is verified and what is not.

## 3. Design language (decided — do not change without being asked)
- **Light theme only** for now (cream paper + dotted grid). A dark theme was explored and rejected for v1.
- **Hand-drawn "Excalidraw / whiteboard" style**, inspired by codinggopher.com: wobbly borders (SVG turbulence filter), hard offset shadows, hatched fills, highlighter marks, squiggle underlines that draw in, small handwritten annotations with arrows. Secondary reference: mosalah-team.com (Arabic, warm, chunky gold buttons, friendly tone).
- Colors come from the Khawarizm logo (gold + blue on navy). Gold = primary action, blue = links/accents, navy ink = text/borders/footer. All tokens: `assets/css/tokens.css`.
- Fonts (from the owner's Figma type scale): **Cairo ExtraBold** headings, **Readex Pro** (H4, eyebrow, labels, buttons, nav), **Almarai** body, **IBM Plex Mono** code, plus **Playpen Sans Arabic** only for tiny hand notes.
  Scale: H2 56/72, H3 40/56, H4 24/36, eyebrow 16/28, label 13/20, body-lg 20/36, body 16/30, small 14/26, button 15/24, code 13/20. Mobile: H2→44/60, H3→36/50, H4→20/32 (Figma Mobile H1/H2/H4).
- Icons: hand-drawn stroke icons only, registry in `assets/js/icons.js` (social: YouTube, WhatsApp, Telegram, Facebook, LinkedIn, Instagram, TikTok, X, mail; category: cap, trophy, book, pencil; misc). No emoji, no icon fonts, no brand-logo images.
- Motion: button press (moves into its shadow), card lift, section rise, squiggle/arrow/check "draw-in", skeleton shimmer, filtered cards pop in. **Always** respect `prefers-reduced-motion` (already in `motion.css`).
- Accessibility: real `<a>/<button>/<label>/<input>`, visible focus ring, skip link, text contrast ≥ 4.5:1, `aria-label` on icon-only controls, decorative SVG `aria-hidden`.
- Logo: `assets/img/logo.jpg` (gold/blue scholar head inside an arch). It is white-backed, so it always sits in a white tile.

## 4. Pages (all pre-login)
| File | Purpose |
|---|---|
| `index.html` | Hero + latest video, how it works (3 steps), latest 3 opportunities, services, community CTA |
| `opportunities.html` | Search + filters (type, status, country) + grid + loading/empty states |
| `opportunity.html?id=opp-1` | Details: summary, eligibility, benefits, how to apply, quick facts, official-link button, related |
| `community.html` | Groups, activities, suggestion form (`#groups`, `#suggest`) |
| `courses.html` | "Coming soon" + how to learn a course dropped without signing up (follow channel/groups/home banner) |
| `about.html` | Links to the official site's About and Services pages + why Hub ≠ official site |
| `suggestion-sent.html` | Success after the suggestion form |
| `404.html` | Not found |
Mobile: every page is responsive (breakpoint 820px); the header collapses to a burger menu (CSS-only checkbox).
Design source of truth for visuals: the Claude design canvas https://claude.ai/artifact/H74kr9NUgn9H77yo9RrNT7 (desktop pages, 390px mobile boards, states sheet).

## 5. Project structure and conventions
```
index.html … 404.html        real page content (headings, copy) lives in the HTML
admin.html                   /admin (login + dashboard), noindex
shared/schema.js             content structure: used by API validation, admin forms AND the public site
api/[...slug].js + api/_lib/ the whole API as ONE Vercel function (auth, CRUD, public bundle, YouTube, suggestions)
dev-server.js                local server = static files + the same API (node dev-server.js)
scripts/test-api.js          integration tests (npm run test:api)
assets/css/                  tokens → base → layout → components → pages → motion → responsive (bundled by main.css)
assets/js/icons.js           icon registry + HUB.icon()
assets/js/data/site.js       nav, default links, social, footer  (taxonomy comes from shared/schema.js)
assets/js/data/opportunities.js + fallback.js   PLACEHOLDER data shown only when the API is unreachable (file:// preview)
assets/js/api.js             loads /api/public once -> HUB.ready / HUB.live; settings override site links
assets/js/admin/admin.js     the admin app (forms generated from the schema); assets/css/admin.css
assets/js/components.js      custom elements: <hub-icon> <hub-header> <hub-footer> <hub-opp-list>
assets/js/pages/             page-only scripts (opportunity.js)
assets/js/main.js            injects SVG filters, wires data-link attributes
docs/NEXT-AGENT-REACT-SEO.md brief for the React/SEO migration
```
Rules:
1. **One source per thing.** Colors/type/spacing only in `tokens.css`. Links/nav/social only in `site.js`. Opportunity content only in `opportunities.js`. Icons only in `icons.js`.
2. **Reusable look = class in `components.js`/`components.css`**, never a copy-pasted inline style. Page-only layout goes in `pages.css`. Avoid `!important`.
3. Naming: BEM-lite (`.card`, `.card__title`, `.chip--sm`), utilities for tokens (`.t-h3`, `.fill-yellow`, `.bg-green`, `.mt-2`).
4. Hand-drawn surface: add class `sketch` (+ `fill-*`) to any box. Rounded variant `sketch--round`. Don't put `filter` on text.
5. Links to external destinations use `data-link="<key>"` (keys in `site.js` → `links`). Replace `#` values there once the real URLs exist.
6. RTL first: use logical properties (`inset-inline`, `margin-inline`, `padding-block`). Arabic numerals in UI copy.
7. No build step, no `fetch`, no ES modules → works by double-clicking `index.html` (file://). Use classic scripts with `defer`.
8. Add a page: copy a page, change `<body data-page>` (nav highlight) and head meta. Add a component: define a custom element in `components.js`, style in `components.css`.
9. Add an opportunity: use /admin (or POST /api/admin/opportunities). The placeholder files are only a fallback.
10. New editable field/collection: change `shared/schema.js` first; the admin form + validation follow automatically; then render it publicly and extend `scripts/test-api.js`.

## 6. Data model
```
Opportunity {
  id: string            // 'opp-1' → URL param today, slug later
  type: 'grant'|'competition'|'course'|'workshop'
  status: 'open'|'soon'|'ended'
  country: 'egypt'|'arab'|'europe'|'online'
  funding: 'free'|...   // 'free' shows the green "مجانية" chip
  title, org, deadline, summary: string
  eligibility[], benefits[], steps[]: string[]
  applyUrl: string      // official source link (button "قدّم من الرابط الرسمي")
  sourceVideoUrl: string
  updatedAt: 'YYYY-MM-DD'
}
```
Taxonomy (labels) is in `site.js → HUB.taxonomy`. Future AI/MCP writer must emit exactly this shape.

## 6b. Admin, API, storage and YouTube (added Dec 2026)
- **Production URL:** https://khawarizmhun.vercel.app (spelled exactly as the owner gave it; confirm it is not a typo for "hub").
- **/admin**: one admin, username + password from env (`ADMIN_USERNAME`, `ADMIN_PASSWORD`), session = HMAC-signed HttpOnly SameSite=Strict cookie (`SESSION_SECRET`, 12h), constant-time compare, login rate limit (8 / 15 min / IP), CSRF header `X-Hub-Admin: 1` + origin check on mutations. No email login, no accounts. If the server is unreachable (file://) /admin offers an in-memory **preview mode** for design review.
- **API contract** (stable; keep it in the Next.js migration): `GET /api/public`, `GET /api/youtube/latest`, `POST /api/suggestions`, `POST /api/auth/login|logout`, `GET /api/auth/session`, `GET /api/admin/overview`, `GET|POST /api/admin/:collection`, `PUT|DELETE /api/admin/:collection/:id`, `GET|PUT /api/admin/settings`, `POST /api/admin/youtube/preview`. Collections: opportunities, courses, groups, activities, suggestions. Everything editable is listed in `docs/CONTENT-MODEL.md`.
- **Storage:** Supabase Postgres via its REST API (`api/_lib/db.js`, no SDK). Env `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` (server only; the Vercel Marketplace integration sets them). Schema, RLS and 2 SQL functions in `supabase/migrations/`. One row per item (`hub_items`), settings row, AI tables, atomic rate limiter. Without Supabase: local `.data/db.json` in dev and **ephemeral /tmp on Vercel (data is lost; the admin shows a red warning)**. Old Upstash data: `scripts/migrate-to-supabase.js`. Details: `docs/SUPABASE.md`.
- **Public caching:** Vercel CDN (`Vercel-CDN-Cache-Control` 5 min + swr 1 day, cache tag `hub-public`), purged on EVERY write through `content.js` (`api/_lib/cache.js`), weak ETag/304, localStorage stale-while-revalidate in `assets/js/api.js`, last-good fallback if the DB is down. Changes appear immediately; the TTL is the safety net.
- **YouTube (no API key):** channel RSS feed for the latest upload + oEmbed for any video. Modes in /admin → اليوتيوب: **latest** (always newest upload; optional "hide Shorts" = skips vertical videos, detected through oEmbed height>width, checks up to 8) or **pinned** (a specific video URL/ID). The channel can be a UC… ID, a channel URL or an @handle (handle is resolved by reading the channel page: best-effort; the UC ID is the reliable form) and can come from `YOUTUBE_CHANNEL_ID`. The home card is a click-to-play facade (thumbnail first, `youtube-nocookie` iframe on click). Feed limits: latest 15 uploads, includes Shorts/live. **Not verified against live YouTube from the build sandbox** (no outbound access there): parsers are unit-tested, the live fetch must be checked after deploy.
- **Deploy (Vercel):** import the repo (no build command, output = root; `npm install` pulls only `@vercel/functions` for the cache purge). Run `supabase/migrations/*.sql` in Supabase, add the Supabase integration (or `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`), `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `SESSION_SECRET`, optional `YOUTUBE_CHANNEL_ID`, redeploy, open `/admin`. `vercel.json` sets clean URLs, security headers, noindex on /admin and /api, and a daily cron on `/api/health` (keeps a free Supabase project awake).
- **AI access (MCP) — added Dec 2026.** `POST /api/mcp` (stateless Streamable HTTP) + /admin → الذكاء الاصطناعي. Per-token permission matrix (read none/published/all; create/update/delete/publish deny/approval/allow; denied fields; settings groups none/read/approval/write; YouTube preview), quotas, expiry, kill switch (`settings.ai.enabled`, off by default), approval queue, audit log. Code: `api/_lib/ai.js` (tokens, permissions, proposals, audit), `api/_lib/mcp.js` (tools generated from `shared/schema.js`), `api/_lib/content.js` (the ONE write path used by admin, AI and the queue). Full design, rules and client setup: `docs/MCP.md`. Never bypass `content.js` and never add a write path that skips `ai.js` permission checks.
- Security notes: the admin password is read from env as plain text (owner's choice): use a long one. Public suggestion endpoint is rate-limited (5/hour/IP) with a honeypot field. All URLs are validated (https/mailto/relative only) on the server and again before rendering.

## 7. Status and known gaps
Done: all pages above, filters + search + empty/loading states, mobile header, motion layer, 9 social icons, footer, data layer, smoke-tested in headless Chromium (pages render, filters work, mobile burger shows, no horizontal overflow). **Not** visually reviewed pixel-by-pixel — do a visual pass.
Also done (Dec 2026): /admin, the whole API, YouTube integration, suggestions inbox, announcement bar, real data loading, canonical URLs on khawarizmhun.vercel.app, sitemap.xml + robots.txt, API tests (22 passing, incl. MCP) and a browser run of login → create → publish → public page → detail → suggestion.
Open:
- Real values in the admin: links/accounts, first opportunities, groups (everything shows empty states until then).
- Supabase must be connected (SQL run + env vars) before real use, otherwise data is ephemeral on Vercel. Purge and live Supabase calls were not run from the build sandbox: do the 4 checks at the end of `docs/SUPABASE.md` after deploy.
- Live YouTube fetch not verified in the sandbox (see 6b); check /admin → اليوتيوب → معاينة after deploy.
- MCP not yet tried with a real AI client / hosted connector; OAuth not implemented (see docs/MCP.md).
- Phase 2 editable areas (hero copy, services, about text, taxonomy, images): see `docs/CONTENT-MODEL.md`.
- Header/footer/cards/details are rendered by JS → crawlers get little. This is the reason for the migration below.

## 8. Next step (assigned to a different agent)
Convert to a **React/Next.js site with caching, preloading and perfect SEO**. Full brief: `docs/NEXT-AGENT-REACT-SEO.md`. Keep the design, tokens, copy, data shape and URLs unless the brief says otherwise.
