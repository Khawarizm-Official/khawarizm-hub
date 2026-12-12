# Content model: everything that can be updated or added

Single source: `src/shared/schema/` (drives validation, the admin forms and labels). Edit content in **/admin**.
Status: **Live** = editable in /admin today. **Phase 2** = defined, not built yet.

| Area | What you can change | Where it shows | Status |
|---|---|---|---|
| **Opportunities** | add / edit / duplicate / hide / delete. Title, type (منحة/مسابقة/كورس مجاني/ورشة/تدريب/وظيفة/تطوع), status, country, funding, org, deadline + deadline status, concise summary, notes, eligibility[], benefits[], steps[], optional cover thumbnail and up to 6 gallery images (upload / clipboard paste / crop / replace / remove), official apply link, source YouTube video link, featured, published/draft | home (latest 3, featured first), `/opportunities` (search + filters + category links), `/opportunities/type/<category>` (one page per category), details page, related list | **Live** |
| **Deadline status** | separate from the date: موعد محدد / غير معلن / غير معروف / تقديم مستمر / بدون موعد. Missing or unknown deadlines are never shown as expired | cards, details, admin | **Live** |
| Opportunity auto-status | an "open" opportunity whose **confirmed** deadline passed is shown as "انتهت" automatically | all lists | **Live** |
| **Courses** | title, status (قريبًا/متاح), level, duration, description, link, order, published | `/courses` | **Live** |
| **Groups** | name, description, WhatsApp link, Telegram link, members text, order, published | `/community#groups` | **Live** |
| **Activities** | title, status (شغال/قريبًا/خلص), date text, link, published | `/community` | **Live** |
| **Suggestions inbox** | read what visitors send, mark new/read/done, delete (visitors cannot edit) | admin only | **Live** |
| **Links & social accounts** | YouTube channel, official site, official About page, official Services page, WhatsApp, Telegram, Facebook, LinkedIn, Instagram, TikTok, X, email | header/footer/hero buttons everywhere (`data-link`) | **Live** |
| **Announcement bar** | on/off, text, button label + link, tone (عادي/خبر حلو/تنبيه) | top of every page (e.g. "courses launched") | **Live** |
| **Home video card** | mode: always the latest upload, or a pinned video; channel (URL/@handle/ID); hide Shorts | home hero | **Live** |
| Hero copy (title, subtitle, buttons) | text fields | home | Phase 2 |
| Services cards (home) | title, description, icon, status | home | Phase 2 |
| About / official-site cards text | text + links | `/about` | Phase 2 |
| Taxonomy (types, statuses, countries, funding) | add/rename categories | filters, chips | Phase 2 (today: edit `src/shared/schema/`) |
| Per-opportunity SEO (title/description/OG image) | text + image | meta tags | Phase 2 (with the Next.js step) |
| Opportunity images | optional 16:9 cover thumbnail plus up to 6 private gallery images (file, clipboard paste, crop, compression, replace/remove) | cards, detail hero, detail gallery | **Live** (Supabase Storage) |
| Courses -> lessons, exams, progress | full LMS | course player | Later |
| User accounts (save opportunities) | login, favorites | whole site | Much later (not now) |
| Multi-admin / roles / audit log | accounts, history | admin | Later (today: one admin from env) |
| **AI/MCP access** | tokens with per-content-type permissions, approval queue, audit log, kill switch (`docs/MCP.md`) | /admin → الذكاء الاصطناعي | **Live** |

Rules for any new editable thing: add it to `src/shared/schema/` (field, label, type, limits), add the public rendering (component), and extend `scripts/test-api.ts`.

## Opportunity details and images

Opportunity content uses the canonical fields `summary`, `eligibility[]`, `benefits[]`, `steps[]` and `notes`; there is no generic `description` or `details` field. `summary` is the short factual overview (maximum 600 characters). Eligibility, benefits and steps hold distinct, source-backed items. `notes` is reserved for information that is missing or unclear and must not repeat the other fields.

`thumbnail` is the optional cover image. `gallery[]` is an optional ordered list of up to six extra images. Both store private Supabase Storage keys, never public URLs. The cover is shown beside the title on the detail page; extra images appear in a dedicated gallery. Because records are stored as JSONB, adding `gallery[]` does not require a database-column migration. Removing an image deletes its storage object only when no other opportunity still references that key in either image field.

## Volunteering (تطوع)

`volunteering` is one of the opportunity categories in `src/shared/schema/taxonomy.ts` (label `تطوع`, English `Volunteering`,
icon `heart`, coral chip, search synonyms such as `فرص تطوع` / `volunteer opportunities`). It has no extra database table:
it is stored in the same `opportunities` collection and validated by the same schema.

There are **no volunteering-only fields**, because one schema drives every category (admin form, validation and the AI
tools). Map the announcement to the shared fields instead:

| Announcement detail | Field |
|---|---|
| Volunteer organization / team | `org` |
| Volunteer role | `title` |
| Location / remote / on-site / hybrid | `country` (+ `summary` for hybrid/remote details) |
| Time commitment, duration, start date, certificate | `summary` and/or `notes` |
| Eligibility requirements, required skills | `eligibility[]` |
| Benefits and recognition | `benefits[]` |
| Application method | `steps[]` |
| Application deadline | `deadline` + `deadlineStatus` |
| Official application URL | `applyUrl` |

Never force a volunteering announcement into `job`, `internship`, `workshop` or `course`. To find records that were
classified before this category existed, run `npm run report:volunteering` (read-only); it reports candidates and
changes nothing. Reclassify by hand in /admin only when the source is clearly volunteering.

