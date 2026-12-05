# Khawarizm Hub — مجتمع خوارزم (HTML project)

Static, build-free HTML/CSS/JS with a small component system. Start with **AGENT.md**.

Quick look (placeholder data, no API): double-click `index.html`. /admin opens in preview mode.
Full run (API + admin): `cp .env.example .env`, fill `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `SESSION_SECRET`, then `node dev-server.js` -> http://localhost:3000 and http://localhost:3000/admin.
Tests: `npm run test:api`.
Deploy: Vercel (https://khawarizmhub.vercel.app): env vars + Supabase, see `docs/SUPABASE.md` and AGENT.md §6b.

- Let an AI add content (MCP, permissions, approval queue): `docs/MCP.md`
- Edit content (opportunities, courses, groups, links, announcement, YouTube): **/admin**
- Content structure and field labels: `shared/schema.js`
- Navigation and footer: `assets/js/data/site.js`
- Edit colors/type: `assets/css/tokens.css`
- Components: `assets/js/components.js` + `assets/css/components.css`
- Next step (React/Next.js + SEO + caching): `docs/NEXT-AGENT-REACT-SEO.md`
