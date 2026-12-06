# app

Routes only. A route file defines `metadata`, `revalidate` and re-exports a page from `features/`.
No markup, no data logic. The API is one catch-all file: `api/[...slug]/route.ts` → `server/api/router.ts`.
