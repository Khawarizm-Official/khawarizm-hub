# Brief: migrate Khawarizm Hub to React/Next.js (cache + preload + perfect SEO)

> **Status: completed** on branch `refactor/nextjs`. The app lives in `app/` with shared
> code in `components/` and `lib/`; the old `assets/`, `api/`, `shared/` and root HTML
> files no longer exist. Paths in the mapping table below describe the pre-migration
> project, not the current tree — use `../AGENT.md` §5 for the live structure.

Read `../AGENT.md` first. This HTML project is the finished design/behavior reference. Do **not** redesign.

## Goal
Same site, same look, same URLs, as a Next.js (App Router, TypeScript) app that is statically generated, fast, cacheable and fully indexable in Arabic.

## Mapping
| Now | Next.js |
|---|---|
| `assets/css/tokens.css` … `responsive.css` | Keep as global CSS (import in `app/layout.tsx`) or CSS Modules; keep token names. Tailwind optional but must map to tokens |
| `<hub-header>`, `<hub-footer>` | `components/Header.tsx`, `Footer.tsx` (server components; mobile menu = same CSS-only checkbox or a small client component) |
| `<hub-icon>` + `icons.js` | `components/Icon.tsx` with the same paths |
| `<hub-opp-list>` | `OppList` (server renders cards; filters/search = small client component, URL search params `?type=&status=&country=&q=`) |
| `data/site.js` | `data/site.ts` |
| `api/[...slug].js` + `api/_lib/*` | Next route handlers under `app/api/**` keeping the **same contract** (AGENT.md §6b); reuse `db.js`, `cache.js`, `auth.js`, `validate.js`, `youtube.js` as-is; `middleware.ts` protects `/admin` |
| `shared/schema.js` | keep as the shared source (convert to TS types if wanted) |
| `admin.html` + `admin.js` | `app/admin/**` (client components); same schema-driven forms; `noindex` |
| `HUB.ready` / `api.js` | server components read the store directly (no client fetch); revalidate on admin writes (`revalidateTag`) |
| `opportunity.html?id=` | `/opportunities/[slug]` with `generateStaticParams` |
| SVG filters from `main.js` | One `<svg>` defs component rendered in the layout |

## SEO checklist (all required)
- Server-rendered HTML for every page, `lang="ar" dir="rtl"`, one `<h1>` per page, semantic landmarks.
- `generateMetadata` per page: title, description, canonical, Open Graph + Twitter cards, a real OG image (generate per opportunity with `next/og`).
- `sitemap.xml` (include every opportunity with `lastmod = updatedAt`), `robots.txt`, `404` + `not-found.tsx` with correct 404 status.
- JSON-LD: `Organization` + `WebSite` (site-wide), `BreadcrumbList` (details), and a suitable schema for each opportunity type (e.g. `Event`/`Course` where fields exist; otherwise `Article`). Only emit fields that really exist — never fake dates/prices.
- Clean URLs, no duplicate content (`?type=` filter pages canonical to the base list unless indexable by design).
- Core Web Vitals: `next/font` for Cairo, Readex Pro, Almarai (subset arabic+latin, `display: swap`, preloaded), `next/image` for the logo, no layout shift (the sketch filter must not change box sizes), avoid shipping JS where a server component works.

## Caching and preloading
- Static assets: `Cache-Control: public, max-age=31536000, immutable` (hashed filenames).
- Opportunity pages: SSG + ISR (`revalidate` ≈ 10–15 min, or on-demand revalidation webhook when the AI/MCP pipeline publishes). List/API responses: `stale-while-revalidate`.
- Preload: critical fonts, hero LCP elements; `prefetch` on links (Next default) for `/opportunities` and detail cards.
- Optional PWA/offline shell later (not required).

## Admin and data
Keep the MCP endpoint (`/api/mcp`, contract and permission rules in `docs/MCP.md`) exactly as is; reuse `api/_lib/{ai,mcp,content}.js`. Keep /admin behavior, env-based single admin (no email login), the data layer (`api/_src/server/db/`, Supabase, cache purge in `cache.js`) and `docs/CONTENT-MODEL.md`. After an admin write, call on-demand revalidation so pages update immediately instead of waiting for ISR.

## Must keep
Tokens, hand-drawn style, Egyptian-Arabic copy, no-login rule, placeholder policy (`[brackets]`), accessibility rules, reduced-motion support, mobile breakpoint behavior (820px).

## Definition of done
`next build` clean; Lighthouse ≥ 95 (Performance/Accessibility/Best Practices/SEO) on `/`, `/opportunities`, one detail page, mobile and desktop; sitemap/robots valid; Rich Results test passes for the JSON-LD used; visual parity with this HTML project checked at 1360px and 390px.
