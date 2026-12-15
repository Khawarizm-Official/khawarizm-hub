# Hub MCP: letting an AI add and manage content, with permissions you control

**Endpoint:** `POST https://khawarizmhub.vercel.app/api/mcp` (MCP Streamable HTTP, stateless, JSON responses; protocol versions 2025-06-18 / 2025-03-26 / 2024-11-05).
**Auth:** `Authorization: Bearer hubmcp_...` (a token you create in **/admin → الذكاء الاصطناعي**, or one created by an OAuth connection — see below). Tokens are shown once and stored only as a SHA-256 hash.
**Kill switch:** /admin → الذكاء الاصطناعي → "تشغيل وصول الـ AI". Off by default. When off, every token is rejected (HTTP 503).

## How control works (the permission matrix, per token)
| Setting | Values | Meaning |
|---|---|---|
| Read (per content type) | none / published only / all | what the AI can see (it should read drafts too, to avoid duplicates) |
| Create, Update, Delete, Publish (per content type) | deny / **approval** / allow | `approval` = the change waits in the review queue and nothing happens until you approve |
| Denied fields (per content type) | any field | the AI can never set these (e.g. `applyUrl`, `featured`) |
| Settings groups: links, announcement, youtube | none / read / approval / write | site settings access (the `ai` group is never reachable) |
| YouTube preview | on / off | may preview which video the home card would show |
| Limits | requests/minute, writes/day | rate limit and daily write quota (proposals count as writes) |
| Expiry | date | token stops working after it |
| Active | on / off | pause or revoke instantly (delete = revoke) |

Ready-made presets in the UI: **drafts only** (recommended: the AI can add and edit but everything stays a draft), **everything needs my approval**, **read only**, **full control of opportunities**.

Rules enforced by the server (not by the AI's good behavior):
- `tools/list` only shows tools the token may use, and every `tools/call` re-checks permissions.
- Publishing: with `publish = deny`, a create/update that asks for `published: true` is saved as a **draft** and the AI is told so. With `approval`, the item is saved as a draft and a *publish proposal* is queued.
- Denied fields are rejected with a clear error. Unknown fields are ignored and reported.
- All input goes through the same validation as the admin (`src/shared/schema/`): enums, lengths, https-only URLs, and private image-storage keys. Opportunity types and deadline statuses come from the same taxonomy (`grant`, `competition`, `course`, `workshop`, `internship`, `job`, `volunteering`; deadline status `date`, `not_announced`, `unknown`, `rolling`, `none`). `get_schema` returns Arabic labels in `taxonomy.types` and English names in `taxonomy.typesEn`; `volunteering` means unpaid community-service roles and must not be forced into job/internship/workshop (see the classification rule in `SERVER_INSTRUCTIONS`).
- The AI is told never to guess a deadline: without a confirmed date it must set `deadlineStatus` and leave `deadline` empty. It is also told to write concise, factual, source-backed details without repeating facts or using generic filler. `notes` records only missing or unclear source information.
- Every write, denial and error is written to the audit log (token, tool, item, result). Reads are not logged.

## Tools (generated from `src/shared/schema/`)
`get_schema`, `get_my_permissions` (always) · course, lesson, section, YouTube, history, bulk and approval tools (below) · per content type (opportunities, courses, groups, activities, suggestions): `list_*` (q, limit, offset), `get_*`, `create_*`, `update_*`, `delete_*` · `get_settings`, `update_settings` · `preview_youtube` · opportunity images: `prepare_opportunity_thumbnail`, `upload_opportunity_thumbnail`, `get_opportunity_thumbnail`.
A new field or content type added to the schema appears in the tools automatically.

### Courses, lessons and sections (v2)
A course is `lessons` (YouTube videos keyed by their `videoId`, which no tool ever changes) plus optional `sections`. Lesson fields: `title`, `note` (short line), `description` (long Markdown), `sectionId`, `resources[]` (`{title,url,kind}` links; nothing is uploaded).
- Read: `list_course_lessons` (q, sectionId, brief), `get_course_lesson`, `list_course_sections`.
- Write (needs `courses.update`; approval mode queues it): `create_course_lesson`, `update_course_lesson` (only the fields you send change), `bulk_update_lessons` (per-item results, `atomic`), `delete_course_lesson`, `reorder_course_lessons`, `create/update/delete/reorder_course_section`. A whole-list `update_course` also keeps fields you omit for lessons that already exist (matched by `videoId`).
- YouTube: `get_youtube_playlist`, `preview_youtube_playlist` (what a sync would add), `sync_youtube_playlist` (appends new videos, never touches existing lesson text; `reorder: "follow_playlist"` optional), `get_youtube_video`. Without `YOUTUBE_API_KEY` only the newest 15 playlist videos are readable (`partial: true`). While a course follows its playlist (`autoSync` on) the public timeline can still use the playlist order and a deleted lesson returns on the next sync; the tools say so in `notes`.
- Description format: Markdown (headings, lists, tables, links, bold/italic, inline code, blockquotes, fenced code blocks with a language). Text is RTL, code blocks LTR; there is no token colouring.

### Safety, history and bulk
- Every item has a `version` (1 on creation, +1 per save). Pass `expectedVersion` on update/delete/lesson tools to get a `version_conflict` instead of overwriting a newer change.
- `dryRun: true` on create/update/delete/lesson/bulk/rollback tools saves nothing. `validate_content` and `preview_content_update` check fields and show a before/after diff.
- `get_content_history`, `get_content_version`, `rollback_content`: each save keeps a snapshot (newest 20 per item; stored in `hub_items` as `history:<id>`, no migration). Rollback creates a new version and does not restore `published`. Deleted items keep their last snapshot.
- `bulk_update_opportunities|courses|groups|activities` (up to 50, per-item results, `atomic`), `publish_<item>` / `unpublish_<item>` (`id` or `ids`) follow the separate publish permission.
- Approvals: `list_my_proposals`, `get_proposal`. A proposal made against a version fails (`failed`) if the item changed before approval.

### Response contract
Every tool returns `{ success, data, error, message }`. On failure `success=false`, `data=null`, `error={code,message,fields?}` (`forbidden`, `not_found`, `validation_failed`, `version_conflict`, `tool_error`, ...). Writes return the saved object/lesson and its `version`.

### Writing clear opportunity details

Opportunities have no generic `description` or `details` field. The server instructions map source material to the canonical fields:

| Source information | Field |
|---|---|
| Concise factual overview | `summary` (one paragraph, maximum 600 characters) |
| Requirements and eligibility | `eligibility[]` |
| Concrete advantages | `benefits[]` |
| Ordered application actions | `steps[]` |
| Missing or unclear context only | `notes` |

Each fact belongs in one field. The AI must not paste the announcement verbatim, repeat the summary in the lists, or use generic filler. Missing sections stay empty instead of receiving invented placeholders.

### Opportunity images and gallery

Images are optional. `thumbnail` is the 16:9 cover image and `gallery[]` holds up to six extra images in either 16:9 or 1:1.

1. For an image already attached to the chat, call `upload_opportunity_thumbnail` and pass the file object as `image`. The tool declares the OpenAI file-parameter hint (`_meta["openai/fileParams"] = ["image"]`), so compatible ChatGPT clients can upload a generated or attached image without converting it to base64. The server downloads it through a restricted HTTPS client and never exposes its signed URL.
2. `upload_opportunity_thumbnail` returns a private storage `key`. Use `aspect: "16:9"` for the cover, `aspect: "1:1"` for square gallery images, and `fit: "contain"` when the whole design must remain visible. Files default to `contain`; base64 input defaults to `cover`.
3. `prepare_opportunity_thumbnail` remains available for a base64 image or data URL. It returns a WebP `image_base64` payload for `upload_opportunity_thumbnail`. It is not needed when the image is already a chat file.
4. Pass the returned key as `thumbnail`, or as one item in `gallery[]`, in `create_opportunity` / `update_opportunity`. Pass `thumbnail: ""` or `gallery: []` to remove images. **Omit both fields when changing unrelated content**, so existing images are preserved.
5. `get_opportunity_thumbnail` retrieves the current cover and gallery keys plus same-origin media paths.

The image tools use the site's server-side Supabase credentials; the AI never receives a service key or direct storage URL. A token must be allowed to write at least one of `thumbnail` or `gallery` to see the upload tool; if both fields are denied it cannot upload. New uploads also require an immediate (`allow`) create or update permission, so approval-only tokens never store images outside the review queue. Image uploads count as writes.

Remote chat-file downloads accept HTTPS on port 443 only, reject private/special network destinations and unsafe redirects, enforce an 8 MB input limit and a 15-second timeout, and never include the signed URL in an error or audit entry. Set `MCP_FILE_HOSTS` to a comma-separated allowlist of host suffixes (for example `files.example.com`) to restrict downloads further; when it is unset, any public host is allowed.

## Review queue
/admin → الذكاء الاصطناعي → قايمة المراجعة: every pending proposal shows what the AI wants (create / update / delete / settings), with the exact data. Approve applies it through the normal content layer; reject discards it. The nav badge shows how many are waiting.

## Connect a client
- Claude Code: `claude mcp add --transport http khawarizm-hub https://khawarizmhub.vercel.app/api/mcp --header "Authorization: Bearer <token>"`
- Clients that read a JSON config (Claude Desktop, Cursor...) through `mcp-remote`: `{"mcpServers":{"khawarizm-hub":{"command":"npx","args":["-y","mcp-remote","https://khawarizmhub.vercel.app/api/mcp","--header","Authorization: Bearer <token>"]}}}` (check your client's docs for header syntax).
- Clients that only accept a URL (no headers): set the env var `MCP_ALLOW_URL_TOKEN=1` and use `.../api/mcp?token=<token>`. **Less safe** (URLs end up in logs): use a narrow, expiring token. Off by default.
- Hosted connectors that support OAuth: paste the MCP URL and approve the connection in the browser (next section).

## OAuth (for hosted connectors and apps that cannot send a header)
The MCP server is a standard **OAuth 2.1 protected resource** with authorization-code + **PKCE (S256)**. There is no client secret and no client database: **dynamic client registration** (RFC 7591) signs the `client_id` itself. The admin still owns every connection: the consent page asks for the **same `ADMIN_USERNAME` / `ADMIN_PASSWORD` as `/admin`** (unless that browser already has an admin session), then shows exactly which app is asking and lets the admin choose the presets and lifetime.

Flow, end to end:
1. `GET /.well-known/oauth-protected-resource` → the resource is `/api/mcp` and the authorization server is this site.
2. `GET /.well-known/oauth-authorization-server` → endpoints: `/oauth/authorize` (page), `/api/oauth/register`, `/api/oauth/token`; only `code` + `S256` are advertised.
3. `POST /api/oauth/register` with `{ redirect_uris, client_name }` → a signed `client_id`. Redirect URIs must be https, loopback http (`localhost`/`127.0.0.1`) or a safe custom app scheme; fragments are rejected. Rate limited (20/hour/IP).
4. The browser opens `/oauth/authorize?...&code_challenge=...`. Without an admin session it asks for the admin username/password first (login rate limit `8 / 15 min / IP`, 600 ms delay on failure). The consent screen offers **drafts only (recommended)**, **everything needs my approval**, or **read only** — never full control — and 7 / 30 / 90 days.
5. Approving redirects back with a one-time `code` (10 min, stored only as a SHA-256 hash, deleted on first exchange, also invalidated by a failed PKCE check).
6. `POST /api/oauth/token` with `grant_type=authorization_code`, `code`, `client_id`, `redirect_uri`, `code_verifier` → `{ access_token, token_type: "Bearer", expires_in, scope: "mcp" }`.
7. `access_token` **is a normal `hubmcp_...` token**: it appears in /admin → الذكاء الاصطناعي with the name `OAuth · <client>`, uses the same permission matrix, quota and audit log, and can be paused or deleted there at any moment. No refresh token is issued: after the chosen lifetime the client asks the admin again.

The authorization code table is `hub_oauth_codes` (`supabase/migrations/20261207000000_oauth.sql`, safe to re-run). Without Supabase it lives in the same local/ephemeral store as everything else. `SESSION_SECRET` signs client ids and codes, so rotating it invalidates pending OAuth codes and existing sessions (already-issued `hubmcp_` tokens keep working).

## Suggested workflow for "AI adds the opportunities"
1. Create a token with the **drafts only** preset, limit 20 writes/day, expiry in ~1 month.
2. The AI reads the announcement/video, calls `list_opportunities` (q) to avoid duplicates, then `create_opportunity` with a concise Arabic `summary`, distinct `eligibility`/`benefits`/`steps` items and the official `applyUrl`.
3. If a suitable cover is available, the AI can prepare and upload it, then attach the returned key to `thumbnail`. Extra source images can be attached to `gallery[]`; without them the site uses the category fallback.
4. You open the Opportunities list, review the drafts, and press نشر. When you trust it, switch the preset to *publish needs approval* and later to *publish allowed*.

## Limits and honest notes
- Permissions are per token and per content type/field/settings group. Not implemented: per-value rules (e.g. "only type = course"), IP allowlists, per-field approval, OAuth refresh tokens.
- Quotas and the audit log live in the same store as content (Supabase in production). Last-write-wins; fine for one owner, not for heavy concurrent writers.
- Tested here with a JSON-RPC integration suite (44 tests per backend, including approval flow, quotas, expiry, kill switch, OAuth PKCE exchange, revocation, thumbnail prepare/upload/attach/preserve/remove, gallery validation and shared-key cleanup, copy guidance, and the real `tools/list` schemas) and a browser run of the admin; not tested with a real AI client or a hosted connector.


## Production notes (Dec 2026)
- Errors are always JSON-RPC (`-32700` bad JSON, `-32603` internal); a failing message in a batch does not fail the others.
- Browser-based clients: set `MCP_ALLOWED_ORIGINS` (comma separated). Same-origin and server-to-server calls need nothing. A preflight from any other origin gets no CORS headers.
- Wrong tokens are limited to 20 per minute per IP (429 + `Retry-After`).
- Tools carry `annotations` (`readOnlyHint`, `destructiveHint`, `idempotentHint`) so clients can ask you before destructive calls.
- OAuth 2.1 is implemented (PKCE + dynamic registration + admin consent). The 401 response includes `WWW-Authenticate: Bearer ... resource_metadata="…/.well-known/oauth-protected-resource"` so OAuth-capable clients discover it automatically. Clients that cannot send an `Authorization: Bearer` header may still use the legacy `MCP_ALLOW_URL_TOKEN=1` + `?token=` path; treat that URL as a secret (it can end up in logs).
