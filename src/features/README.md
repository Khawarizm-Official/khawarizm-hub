# features

One folder per product feature (`home`, `opportunities`, `community`, `courses`, `about`,
`suggestions`, `youtube`, `admin`). Each has an `index.ts`: other code imports a feature only through it
(`@/features/courses`), never from inside (ESLint enforces this).

Inside a feature: `pages/` or `XxxPage.tsx` (server components), `components/`, `lib/`, `og/`.
Components that run in the browser are named `*.client.tsx` and never import `@/server`.
