# shared

Code used by both server and browser. It imports nothing from `features/`, `server/` or `app/`.

- `schema/` — content structure (fields, labels, validation limits). `collections/` has one file per collection.
- `types/` — domain types (`domain.ts`) and AI-token types (`ai.ts`).
- `config/` — site identity, page registry (`pages.ts`; nav and sitemap derive from it), links, social, footer.
- `icons/`, `lib/` (formatting, dates, sorting), `seo/` (metadata + JSON-LD helpers), `ui/` (Icon, layout components).
