# server

Code that only runs on the server. Never imported by `*.client.tsx` files.

- `config/env.ts` — the ONLY place that reads `process.env`.
- `api/` — `router.ts` (one route table), `routes/` (one handler file per endpoint), `http.ts`.
- `db/` — storage drivers (Supabase REST, local JSON file) and the high-level `db` object.
- `content/` — validation, the one write path (`content-service.ts`), the public bundle merge, fallback data.
- `auth/`, `cache/`, `ai/` (tokens, permissions, proposals, audit), `mcp/`, `youtube/`, `og/`.
