# Khawarizm Hub — مجتمع خوارزم

Arabic (RTL) community site for Khawarizm: free opportunities, courses, groups and a
suggestion form, backed by Supabase and managed from `/admin`.

The app is a **Next.js 16 App Router** project (React 19) with server-rendered pages,
ISR, dynamic SEO metadata, sitemap/robots and OG images. Design, copy, tokens and the API
contract are unchanged from the original HTML version.

## Run it

```bash
bun install
cp .env.example .env      # fill ADMIN_USERNAME, ADMIN_PASSWORD, SESSION_SECRET
bun run dev               # http://localhost:3000  ·  /admin
```

Without Supabase env vars the API uses a local JSON file (`.data/db.json`) and the site
falls back to the built-in placeholder content when that file is empty. Production data
lives in Supabase — see `docs/SUPABASE.md`.

```bash
bun run build             # generates the admin bundle, then next build
bun run start             # production server
bun run test:api          # 27 integration tests, local-file mode + mock backend
bun run migrate           # copy old Upstash data into Supabase
```

Environment variables (`.env.example`): `ADMIN_USERNAME`, `ADMIN_PASSWORD`,
`SESSION_SECRET`, `YOUTUBE_CHANNEL_ID` (optional), `SUPABASE_URL`,
`SUPABASE_SERVICE_ROLE_KEY` (server only).

## Routes

| Route | Page |
|---|---|
| `/` | Hero, latest video, how it works, latest opportunities, services, community CTA |
| `/opportunities` | Search + filters (type, status, country, query) |
| `/opportunities/[id]` | Opportunity details, related opportunities, official apply link |
| `/community` | Groups, activities, suggestion form (`#groups`, `#suggest`) |
| `/courses` | "Coming soon" + how to follow a course |
| `/about` | Links to the official site's About and Services pages |
| `/suggestion-sent` | Success page after the form |
| `/admin` | Single-admin dashboard (noindex) |
| `/api/*` | Existing API contract: public bundle, auth, admin CRUD, suggestions, YouTube, MCP, health |

Legacy URLs are preserved: `*.html` permanent-redirects to the clean route, and
`/opportunity.html?id=opp-1` forwards to `/opportunities/opp-1`.

## Project layout

```
app/
  layout.js                 fonts, global CSS, root metadata
  (site)/                   public pages + site header/footer
  (site)/opportunities/[id] detail page, metadata, JSON-LD, dynamic OG image
  (admin)/                  noindex admin shell (vanilla admin app in public/legacy)
  api/[...slug]/route.js    adapter around the single Node API handler
  sitemap.js robots.js      generated SEO endpoints
  opengraph-image.js        default 1200×630 OG image
  styles/                   tokens → base → layout → components → pages → motion → responsive
components/                 Header, Footer, OpportunityCard, OppList, forms, icons…
lib/
  schema.js                 content model (validation, admin forms, public rendering)
  db.js cache.js            Supabase REST / local file + cache purge
  content.js                the ONE write path (admin, AI, approval queue)
  api-handler.js            the API contract, unchanged
  data.js                   public bundle read + fallback + cache
  ai.js mcp.js auth.js …    MCP permissions, admin auth, YouTube, validation
public/
  assets/img/logo.jpg
  legacy/admin-bundle.js    generated admin app (do not edit by hand)
scripts/
  build-admin-bundle.js     schema + icons + admin → public/legacy/admin-bundle.js
  test-api.js               integration tests
  api-server.js             standalone server used by the tests
supabase/migrations/        schema, RLS and SQL functions
docs/                       content model, MCP, Supabase, migration brief
```

## Content and admin

- Edit everything (opportunities, courses, groups, activities, links, announcement,
  YouTube) in **`/admin`**.
- Content shape and field labels: `lib/schema.js`; labels and links: `lib/site.js`.
- Colors/type/spacing: `app/styles/tokens.css`.
- Shared components: `components/` + `app/styles/components.css`.
- New editable field: change `lib/schema.js` first, then render it and extend
  `scripts/test-api.js` — validation, the admin form and MCP tools follow automatically.
- AI access through MCP (permissions, approval queue, audit log): `docs/MCP.md`.

## Caching and SEO

- Public pages are server components with `revalidate = 300`. Admin writes call
  `revalidatePath('/', 'layout')`, so changes appear immediately; ISR is the safety net.
- API responses keep the original CDN cache headers, weak ETag/304 and `hub-public`
  cache tag, purged on every write.
- Per-page canonical/OpenGraph/Twitter metadata, Organization + WebSite + Breadcrumb +
  Article/Course JSON-LD, generated `sitemap.xml` and `robots.txt`, and dynamic OG images
  for the site and each opportunity.
- Lighthouse (production build, mobile and desktop): Performance 100, Accessibility 100,
  Best Practices 100, SEO 100 on `/`, `/opportunities` and `/opportunities/[id]`.

## Deploy

Vercel detects Next.js automatically (Bun lockfile is committed). Add the env vars above,
run `supabase/migrations/*.sql`, and deploy. `vercel.json` only keeps the daily
`/api/health` cron; redirects, rewrites and security headers live in `next.config.mjs`.

Production: https://khawarizmhub.vercel.app

## Docs

- `AGENT.md` — project memory, rules and status (read first)
- `docs/CONTENT-MODEL.md` — what is editable and where it appears
- `docs/SUPABASE.md` — database schema, RLS, env vars and post-deploy checks
- `docs/MCP.md` — AI/MCP access, permissions and approval flow
- `docs/NEXT-AGENT-REACT-SEO.md` — the migration brief this project follows
