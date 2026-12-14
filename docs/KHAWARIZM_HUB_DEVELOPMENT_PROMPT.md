# Task: Khawarizm Hub upgrade (images from ChatGPT, sharing, visitor pulse, UX fixes)

You are implementing a finished design. **All product, design and architecture decisions are already made below.** Your job is precise execution.

## 0. Rules (read first, apply to every phase)

### 0.1 Before writing code
1. Read `AGENT.md`, `AGENTS.md`, `docs/MCP.md`, `src/styles/README.md`.
2. `bun install`, then read the relevant guides in `node_modules/next/dist/docs/`. This Next.js version has breaking changes; do not rely on memory.
3. Run `bun run check` and record the baseline. Fix nothing unrelated to this task.
4. Create branch `feat/share-pulse-images`.

### 0.2 Hard constraints
- Scope is **Khawarizm Hub only** (this repo). Never touch, mention or design for the official Khawarizm platform.
- No accounts, no login for visitors, no applying through the Hub.
- **No fake or seeded numbers.** Every number on screen is counted from real data. Never start a counter above zero.
- No new npm dependencies.
- Keep the existing visual identity: light theme only, hand-drawn `sketch` surfaces, tokens from `src/styles/tokens.css`, existing fonts. No new colours, no gradients except ones already in the code.
- Icons only from `src/shared/icons/paths.ts`. **No emoji** anywhere in the UI or in share messages.
- UI text is Egyptian Arabic, RTL, logical CSS properties. **Copy the Arabic strings in this file exactly.** Numbers on screen go through `arabicNumber()`.
- All motion respects `prefers-reduced-motion`. Focus is always visible. Contrast at least 4.5:1. Touch targets at least 40px on screens up to 820px.
- Layering (enforced by ESLint): `app → features → shared/server`; `*.client.tsx` never imports `@/server`; a feature is imported only through its `index.ts`.
- Public pages stay static (ISR, `revalidate = 300`). Anything per-visitor is read on the client after mount. Never read `localStorage` during render.
- Do not add a `loading.tsx` under `opportunities/[id]` (a missing opportunity must keep returning a real 404).

### 0.3 How to work
- Do the phases in order. After each phase: add the listed tests, run `bun run format && bun run check`, commit.
- If something here contradicts the code or cannot be done as written, **stop that item, leave it, and report it** at the end. Do not invent a replacement design.
- Do not push to `main`, do not deploy, do not run SQL on any real database.

---

## Phase 1 — Real bugs found in the current code

### 1.1 The search box cannot type a space
`src/features/opportunities/components/OpportunityList.client.tsx` stores `event.target.value.trim()` in a controlled input, so a trailing space disappears while typing and multi-word search is impossible.
Store the raw value. `normalizeSearchText` already trims when filtering.
Test: `filterOpportunities` with `q: "منحة تركيا "` matches "منحة تركيا".

### 1.2 Filters are lost on Back and cannot be shared
`src/features/opportunities/lib/use-query-filters.ts` reads the query string but never writes it.
- Add a `sync` argument (true only when `filters` is true; the home page list must not touch the URL).
- After the initial read has happened (track with a `hydrated` state so the first write never erases incoming params), write `status`, `country`, `q`, `new` to the URL with `window.history.replaceState`, debounced 300ms. Omit values equal to `all` or empty. Keep unrelated params. Never write `type`.

### 1.3 Two category selectors on `/opportunities`
`CategoryNav` and the "النوع" filter chips do the same thing.
- Remove the `type` group from `FILTER_GROUPS`.
- On `/opportunities` (not category pages), if the URL has a valid `?type=x`, `router.replace` to `opportunityCategoryPath(x)` and keep the other params.

### 1.4 The mobile menu stays open after navigating
`Header.client.tsx` uses an uncontrolled checkbox inside a persistent layout.
Add a ref to the checkbox and set `checked = false`: on every `pathname` change, on click of any link inside `.mmenu`, and on the Escape key. Keep the CSS-checkbox approach so it works without JS.

### 1.5 Keyboard focus is invisible in the search box
`.search input { outline: 0 }` removes it. Add `.search:focus-within { outline: 3px solid var(--blue); outline-offset: 8px; border-radius: 14px; }`.

### 1.6 Dead `#` links
`src/shared/config/links.ts` defaults every link to `#`.
Add `hasLink(url) = !!url && url !== '#'` in `src/shared/lib/format.ts`. Do not render, when the link is missing: each footer social button (hide the whole "تابعنا" social block when none exist), footer link items that use a `linkKey`, the header and mobile "الموقع الرسمي ↗" buttons, the hero "تابع القناة ↗" button, the YouTube card channel link, the courses-page "افتح القناة ↗" button.

### 1.7 Ended opportunities still say "قدّم الآن"
In `OpportunityAside.tsx`:
- `status === 'ended'`: title "التقديم خلص", text "الفرصة دي اتقفلت. شوف فرص مفتوحة زيها.", primary button "شوف فرص مفتوحة" → `opportunityCategoryPath(type) + '?status=open'`, and (if `applyUrl` exists) a light button "صفحة الجهة الرسمية ↗".
- `status === 'soon'`: button label "صفحة التقديم الرسمية ↗", note under it "التقديم لسه مفتحش".
- `open`: unchanged.

### 1.8 Posters are cut in the detail hero
On desktop the hero media column is nearly square and `object-fit: cover` crops the text out of 16:9 posters.
In `src/styles/components/opp-card.css`: `.opp-hero__media img { object-fit: contain; }`. The `--cat-surface` background already fills the rest.

### 1.9 Dates use the server's UTC clock
Make `today()` in `src/shared/lib/dates.ts` return the date in `Africa/Cairo` (use `Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' })`). Use `today()` in `buildApiBundle` too.

---

## Phase 2 — ChatGPT uploads images by itself (MCP), plus 1:1 gallery images

Today the upload tools only accept base64. ChatGPT cannot produce a large base64 string reliably from an image it generated. The fix is the ChatGPT Apps file-parameter convention (reference: https://developers.openai.com/apps-sdk/reference — read it before coding).

### 2.1 Sizes
In `src/shared/lib/thumbnails.ts`:
```ts
export type ImageAspect = '16:9' | '1:1';
export const SQUARE_SIZE = 1080;
export const isSquareKey = (key: string) => /-sq\.(webp|jpg|jpeg|png)$/.test(key);
```
16:9 stays 1200×675. 1:1 is 1080×1080. Both WebP, max 280KB stored, 8MB input. The key suffix `-sq` is how the site knows an image is square (no schema or database change).

### 2.2 `prepareThumbnail(input, { aspect = '16:9', fit = 'cover' })`
In `src/server/media/thumbnail-storage.ts`:
- `fit: 'contain'` keeps the whole design and pads with the image's own top-left pixel colour (flatten over `#FBF6EA` first, then read that pixel with `extract` + `raw`).
- If the source ratio is within 2% of the target ratio, use `cover` (no visible bars).
- `storeThumbnail` appends `-sq` before `.webp` when width equals height.

### 2.3 Safe download: new `src/server/media/remote-image.ts`
`downloadImage(url, transport = httpsTransport): Promise<Buffer>` (the transport is injectable for tests).
- `https:` only, no username/password, port empty or 443.
- Optional env `MCP_FILE_HOSTS` (comma-separated host suffixes, read in `src/server/config/env.ts`). When set, the host must match. When unset, any public host.
- Block private and special addresses with `net.BlockList`: `0.0.0.0/8, 10/8, 100.64/10, 127/8, 169.254/16, 172.16/12, 192.0.0/24, 192.0.2/24, 192.168/16, 198.18/15, 198.51.100/24, 203.0.113/24, 224/4, 240/4`; for IPv6 allow only `2000::/3` except `2001:db8::/32`; check IPv4-mapped addresses as IPv4. IP-literal hosts are checked directly.
- Use `https.get` with a custom `lookup` that resolves all addresses and fails if any is blocked, so the checked address is the one connected to. The `lookup` callback must support both `options.all === true` and false.
- Follow at most 3 redirects, re-validating each one. Require status 200. Reject `content-length` over 8MB, and abort the stream as soon as received bytes pass 8MB. 15s total timeout.
- Errors become `ToolError` with a short message. **Never put the URL in an error, a log or the audit entry** (it carries a signed token).

### 2.4 Tool definition
- `src/server/mcp/protocol.ts`: add `_meta?: Record<string, unknown>` to `McpTool`.
- In `tools-from-schema.ts`, `upload_opportunity_thumbnail` becomes:
```ts
const FILE_PARAM = {
  type: 'object',
  properties: {
    download_url: { type: 'string' },
    file_id: { type: 'string' },
    mime_type: { type: 'string' },
    file_name: { type: 'string' },
  },
  required: ['download_url', 'file_id'],
};
// inputSchema: objectSchema({ image: FILE_PARAM, image_base64: {...as today},
//   aspect: { type: 'string', enum: ['16:9','1:1'] }, fit: { type: 'string', enum: ['cover','contain'] } })   // nothing required
// _meta: { 'openai/fileParams': ['image'] }
```
Do not add `additionalProperties: false` inside `FILE_PARAM`.
- Description: `Upload an opportunity image and get a storage key. If the image is a file in this chat (attached or generated), pass it as "image"; never convert it to base64. Use aspect "16:9" for thumbnail and "1:1" for additional gallery images. fit "contain" (default for files) keeps the whole design; "cover" crops to fill.`
- Server rules: exactly one of `image` or `image_base64`, otherwise `ToolError`. Defaults: `aspect` 16:9; `fit` is `contain` for `image` and `cover` for `image_base64` (keeps current behaviour). Permission, quota and audit logic stay as they are.
- `prepare_opportunity_thumbnail` accepts `aspect` and `fit` too; add to its description "Not needed when you have the file: call upload_opportunity_thumbnail with it directly."
- Replace the "Images are optional…" line in `SERVER_INSTRUCTIONS` with: `Images are optional. To add one, call upload_opportunity_thumbnail (pass a chat file as "image"), then put the returned key in thumbnail (16:9 only) or gallery[] (16:9 or 1:1). Use "" or [] to remove images; omit these fields in unrelated updates.`

### 2.5 Validation, admin, public gallery
- `validate.ts`, `case 'image'`: a square key is rejected with "صورة الكارت لازم تكون 16:9".
- `media.ts` upload route: read form field `aspect` and pass it to `prepareThumbnail`.
- `ThumbnailEditor.client.tsx`, gallery variant only: two chips "١٦:٩" and "١:١" above the drop area. Default from `isSquareKey(savedKey)`, else 16:9. For 1:1 the preview canvas is 360×360, output 1080×1080, the drop area gets `aspect-ratio: 1; max-width: 360px`. Carry `aspect` through `thumbnail-pending.ts` into the upload form.
- `OpportunityGallery.tsx`: square items get `opp-gallery__item--square` and never `--wide`. Wrap each image in `<a href={src} target="_blank" rel="noopener">` with `aria-label="افتح الصورة {n} بالحجم الكامل"`.
```css
.opp-gallery__grid { align-items: start; }
.opp-gallery__item--square { aspect-ratio: 1; }
.opp-gallery__item--square:only-child { grid-column: 1 / -1; width: 100%; max-width: 560px; justify-self: center; }
.opp-gallery__item a { position: absolute; inset: 0; }
```

Tests: 1:1 upload gives 1080×1080 and a `-sq` key; square key refused as thumbnail and accepted in gallery; both or neither image input is an error; `http://`, `https://127.0.0.1`, `https://169.254.169.254`, `https://localhost` are rejected; `downloadImage` with a fake transport covers success, too large, and redirect to a private address; `tools/list` shows `_meta["openai/fileParams"]` equal to `["image"]`. Update `docs/MCP.md`.

---

## Phase 3 — Copy link and share from the opportunity page

### 3.1 Shared helpers
`src/shared/lib/share.ts`:
- `shareUrl(id, sid?)` → `${siteConfig.url}/opportunities/${encodeURIComponent(id)}` plus `?s=${sid}` when `sid` exists.
- `shareText(opportunity)` (no URL inside):
```
لقيت الفرصة دي وافتكرتك:
*{title}*
الجهة: {org}
{deadlineText(opportunity)}
التفاصيل وطريقة التقديم:
```
Drop the "الجهة" line when `org` is empty or a `[placeholder]`.
- WhatsApp: `https://wa.me/?text=` + encode(text + '\n' + url). Telegram: `https://t.me/share/url?url=…&text=…`.

`src/shared/lib/visitor.ts` (client only; every access in try/catch; works with storage disabled):
`kh.vid` (24 random chars `[a-z0-9]`, private), `kh.sid` (12 chars, public, goes in links), `kh.shared` (ids this device shared), `kh.nudged`, `kh.activeAt`, `kh.prevVisit`. Generate with `crypto.getRandomValues`.

### 3.2 Components: new feature `src/features/share/`
Add icon `share` to `paths.ts`:
`'<circle cx="17.5" cy="5.5" r="2.5"/><circle cx="6.5" cy="12" r="2.5"/><circle cx="17.5" cy="18.5" r="2.5"/><path d="M8.7 10.8l6.6-4M8.7 13.2l6.6 4"/>'`

**CopyLinkButton.client** — `navigator.clipboard.writeText`; fallback: hidden textarea + `execCommand('copy')`; if both fail show a readonly input with the link selected. Label "نسخ الرابط" (icon `link`); after success "اتنسخ" (icon `check`) for 2.5s and announce "الرابط اتنسخ" in an `aria-live="polite"` region. The button keeps the same width in both states.
Place it in `OpportunityHeader` in `.opp-hero__topline`, at the opposite end from the status chip (`justify-content: space-between`), styled `btn btn--light btn--sm sketch`. Always visible, also for ended opportunities.

**ShareBox.client** — a `card sketch fill-yellow` in the aside, directly under the apply card:
```
┌─────────────────────────────┐
│ شاركها                       │  t-eyebrow
│ تعرف حد محتاجها؟             │  t-h4
│ {line for the type}          │  t-small
│ {closing line, if ≤7 days}   │  bold
│ [ ابعتها على واتساب        ] │  btn--block, --fill: var(--c-green), icon wa
│ [نسخ الرابط] [تيليجرام] [مشاركة تانية] │  btn--light btn--sm
│ {social proof, Phase 5}      │  t-small muted
└─────────────────────────────┘
```
"مشاركة تانية" (icon `share`) renders only when `navigator.share` exists and calls it with `{ title, text, url }`; ignore `AbortError`.
Type lines:
- grant: "صاحبك اللي بيدوّر على منحة، ممكن تكون دي فرصته."
- competition: "عندك صاحب بيحب التحدي؟ ابعتهاله وادخلوا سوا."
- course: "تعرف حد عايز يتعلم؟ الكورس ده ممكن يفرق معاه."
- workshop: "صاحبك اللي عايز يطوّر نفسه هيحب يعرف عنها."
- internship: "حد من أصحابك بيدوّر على أول خبرة؟ ابعتهاله."
- job: "تعرف حد بيدوّر على شغل؟ رسالة منك ممكن تفرق."
- volunteering: "عندك صاحب بيحب يساعد؟ اتطوعوا سوا."

Closing line: "{days-left label} — لو حد محتاجها، دلوقتي وقتها."
When `status === 'ended'` the ShareBox is not rendered.

**ActionBar.client** — screens up to 980px only. Last child of the detail `<section>`, `position: sticky; bottom: 0; z-index: 20`, paper background, 2.5px ink top border, 12px padding:
`[ قدّم الآن ↗  (flex:1) ] [ ابعتها ] [ copy icon button 48×48, aria-label "نسخ الرابط" ]`
"ابعتها" uses `navigator.share`, else opens WhatsApp. Ended: first button is "شوف فرص مفتوحة". No apply URL: omit the first button and let "ابعتها" grow.
Also in the 980px media query remove `order: -1` from `.detail__aside`, so the reader sees the details first; the bar now holds the apply action.
Desktop: make the aside sticky only inside `@media (min-width: 981px) and (min-height: 860px)`.

**Toast.client** (`src/shared/ui/`) — `createPortal` to `document.body` (ancestors are animated with transforms). `card sketch fill-yellow`, fixed, bottom 16px (88px up to 980px on detail pages), `inset-inline: 16px`, max-width 420px, centred, z-index 40, `role="status"`, close button (icon `close`, aria-label "إغلاق"), Escape closes. One toast at a time. Never steals focus.

Tests: `shareUrl`, `shareText` (with and without org, dated and rolling deadline), WhatsApp encoding of Arabic and newlines.

---

## Phase 4 — The sharing loop (why a visitor wants to send it)

The model: **"you may open a door for a friend"** + one-tap action + real feedback on the effect. No prizes, no pressure, no fake urgency.

```
 reads an opportunity ──> ShareBox / ActionBar ──> one tap (WhatsApp / copy / share)
        ▲                                                   │
        │                                                   v
 "أثرك" on the home page <── unique open counted <── friend opens link with ?s=
                                                            │
                                   friend sees welcome toast, reads, and can share too
```

### 4.1 The sharer, right after sharing
Record the id in `kh.shared`, send the `share` event (Phase 5), and toast: "تمام! لما حد يفتح الرابط هتلاقي أثرك في الصفحة الرئيسية." (without the second half of the loop, i.e. pulse disabled: "تمام! اتبعتت.").

### 4.2 The receiver (`SharedArrival.client` on the detail page)
When the URL has `?s=` matching `^[a-z0-9]{12}$` and it is not this device's `sid`: send the `open` event, show a toast, then remove `s` with `history.replaceState`.
- Toast: "اللينك ده وصلك من حد؟ غالبًا شايف إن الفرصة دي تناسبك." button "تمام".
- If ended: "الفرصة دي التقديم عليها خلص، بس في زيها مفتوح." button "شوف المفتوح" → category page with `?status=open`.
If `s` is this device's own, only remove the param.

### 4.3 After pressing apply (`AfterApplyNudge.client`)
On click of an apply link remember `{id, at}` in memory. When the tab becomes visible again (`visibilitychange`) more than 8 seconds later, show once per opportunity (`kh.nudged`), only if this id is not already in `kh.shared`:
"فتحت صفحة التقديم — تعرف حد يقدّم معاك؟" buttons "ابعتها له" and "مش دلوقتي".

### 4.4 "أثرك" (your impact)
On the home page under the pulse strip (Phase 5), from the real number of unique opens of this device's links:
- 0 opens and nothing shared: render nothing.
- 0 opens, something shared: "بعت {opportunities-count} لحد دلوقتي. أول ما حد يفتح رابطك هتشوف هنا."
- 1 or more: title = level name, line = "{opens label}. في ناس وصلت لفرص عن طريقك.", and a progress bar to the next level with "فاضل {n} للقب «{next}»".

Levels: 1+ "فتحت أول باب", 5+ "دليل أصحابك", 20+ "سفير خوارزم" (no bar at the top level).

Plural forms use `new Intl.PluralRules('ar-EG')`; put a `pluralAr(n, forms)` helper in `src/shared/lib/format.ts` (`{n}` = `arabicNumber(n)`):

| | zero | one | two | few | many / other |
|---|---|---|---|---|---|
| days left | آخر يوم النهارده | باقي يوم واحد | باقي يومين | باقي {n} أيام | باقي {n} يوم |
| opens | — | روابطك اتفتحت مرة واحدة | روابطك اتفتحت مرتين | روابطك اتفتحت {n} مرات | روابطك اتفتحت {n} مرة |
| opportunities-count | ولا فرصة | فرصة واحدة | فرصتين | {n} فرص | {n} فرصة |

---

## Phase 5 — "نبض خوارزم": visitor counter that means something

### 5.1 What the visitor sees
A strip on the home page directly under the hero:
```
┌ نبض خوارزم ───────────────────────────────────────────────┐
│ [users] #١٬٢٤٣   │ [eye] ٨٧          │ [trophy] ٤٢   │ [bell] ٦            │
│ رقمك في خوارزم   │ زاروا النهارده    │ فرصة مفتوحة   │ جديدة من آخر زيارة  │
└───────────────────────────────────────────────────────────┘
  عدّ مجهول من غير حسابات ولا بيانات شخصية
```
- `card sketch`, grid `repeat(auto-fit, minmax(180px, 1fr))`, 2 columns up to 820px. Each cell: icon tile, number in `--font-display` 800 32px, label `t-small muted`.
- "رقمك" is the visitor's real sequential number, permanent for this device. On the first visit add a `hand-note`: "أهلًا! دي أول زيارة ليك".
- "زاروا النهارده" only when ≥ 10. "فرصة مفتوحة" comes from the server render and is always there (label follows the plural table without the number). "جديدة" only when there was a previous visit and the count is ≥ 1; it links to `/opportunities?new=1`.
- A cell that does not qualify is not rendered. No zeros, no spinners, no count-up animation. Reserve a min-height so the page does not jump. If the API fails or is disabled, only the server cell shows.

On the detail page, in the ShareBox: "{n} شافوها" when views ≥ 20 and "{n} بعتوها لأصحابهم" when sharers ≥ 5, joined by " · ". Below the thresholds show nothing.

Thresholds and the on/off switch live in `src/shared/config/pulse.ts`: `{ enabled: true, minToday: 10, minViews: 20, minSharers: 5 }`.

### 5.2 Database: `supabase/migrations/20261213000000_pulse.sql`
```sql
create table if not exists public.hub_visitors (
  vid text primary key, num bigint, created_at timestamptz not null default now());
create table if not exists public.hub_seen (
  kind text not null, subject text not null, actor text not null,
  created_at timestamptz not null default now(), primary key (kind, subject, actor));
create table if not exists public.hub_counters (key text primary key, n bigint not null default 0);

alter table public.hub_visitors enable row level security;
alter table public.hub_seen enable row level security;
alter table public.hub_counters enable row level security;
revoke all on public.hub_visitors, public.hub_seen, public.hub_counters from anon, authenticated;

create or replace function public.hub_bump(p_key text) returns bigint
language sql security definer set search_path = public as $$
  insert into public.hub_counters as c (key, n) values (p_key, 1)
  on conflict (key) do update set n = c.n + 1
  returning n;
$$;

create or replace function public.hub_visit(p_vid text, p_day text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_num bigint; v_fresh boolean := false;
begin
  insert into public.hub_visitors (vid) values (p_vid) on conflict (vid) do nothing;
  if found then
    v_fresh := true;
    v_num := public.hub_bump('visitors');
    update public.hub_visitors set num = v_num where vid = p_vid;
  else
    select num into v_num from public.hub_visitors where vid = p_vid;
  end if;
  insert into public.hub_seen (kind, subject, actor) values ('day', p_day, p_vid) on conflict do nothing;
  if found then perform public.hub_bump('day:' || p_day); end if;
  if random() < 0.01 then
    delete from public.hub_seen where kind = 'day' and created_at < now() - interval '40 days';
  end if;
  return jsonb_build_object('number', v_num, 'fresh', v_fresh,
    'today', coalesce((select n from public.hub_counters where key = 'day:' || p_day), 0));
end $$;

create or replace function public.hub_track(p_kind text, p_subject text, p_actor text, p_counter text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  insert into public.hub_seen (kind, subject, actor) values (p_kind, p_subject, p_actor) on conflict do nothing;
  if not found then return false; end if;
  perform public.hub_bump(p_counter);
  return true;
end $$;

create or replace function public.hub_counts(p_keys text[]) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(key, n), '{}'::jsonb) from public.hub_counters where key = any(p_keys);
$$;

revoke all on function public.hub_bump(text), public.hub_visit(text, text),
  public.hub_track(text, text, text, text), public.hub_counts(text[]) from public, anon, authenticated;
grant execute on function public.hub_bump(text), public.hub_visit(text, text),
  public.hub_track(text, text, text, text), public.hub_counts(text[]) to service_role;
notify pgrst, 'reload schema';
```

### 5.3 Data layer and API
- Add `db.pulse = { visit, track, counts }` in `src/server/db/index.ts`: RPCs when remote; in file mode the same behaviour implemented on the JSON file (tables with the same names). Add the four functions to `scripts/mock-postgrest.ts`.
- New `src/server/api/routes/pulse.ts`, registered in `router.ts`:

| Route | Body / query | Does | Response |
|---|---|---|---|
| POST `/api/pulse/visit` | `{vid}` | `visit(vid, today())` | `{number, fresh, today}` |
| POST `/api/pulse/event` | `{vid, type: 'view'\|'share', id}` | `track(type, id, vid, type+':'+id)` | `{ok}` |
| POST `/api/pulse/open` | `{vid, sid, id}` | `track('open', sid+'\|'+id, vid, 'open:'+sid)` | `{ok}` |
| GET `/api/pulse/opportunity/:id` | | `view:id`, `share:id` | `{views, sharers}`, CDN `s-maxage=60` |
| GET `/api/pulse/mine?sid=` | | `open:sid` | `{opens}`, no-store |

- POSTs: require same-origin `Origin`; rate limit `rl:pulse:<ip>` 600/hour (mobile carriers share IPs, keep it generous); validate `vid` (24) and `sid` (12) with `^[a-z0-9]+$`; `id` must be a published opportunity; user agents matching `/bot\b|crawler|spider|headlesschrome|lighthouse|facebookexternalhit/i` get `{ok:true}` and are not counted.
- If storage is `ephemeral`, the switch is off, or the database throws (for example the migration is not applied yet): answer 200 `{disabled:true}` and log once with `console.warn`. **The site must work fully without the migration.**
- Never store IPs, user agents or names in the pulse tables.

### 5.4 Client: new feature `src/features/pulse/`
`PulseBeacon.client` (site layout): after the page has been visible 2s, call `visit` once per tab session (cache the answer in `sessionStorage`). The detail page sends `view` once per tab session per id. `PulseStrip.client`, `ImpactPanel.client` (4.4), `OpportunityProof.client`.
Admin overview: `adminOverview` also returns `pulse: {visitors, today} | null`; show one `panel sketch` "النبض": "إجمالي الزوار" and "زوار النهارده".

Tests (both backends): same `vid` twice keeps the same number; two visitors get 1 and 2; a view/share/open counts once per actor; unpublished id refused; bad `vid` refused; bot UA not counted; disabled mode returns `{disabled:true}`.

---

## Phase 6 — Reasons to come back, and a clearer list

1. **`publishedAt`**: add `publishedAt?: string` to the `Opportunity` type. In `content-service.ts` set it in `create` and `update` when `published` is true and `publishedAt` is empty. Never overwrite it.
2. **New since last visit**: in `visitor.ts`, on app load, if `now - kh.activeAt > 30 min` set `kh.prevVisit = kh.activeAt`; then `kh.activeAt = now`. "New" = `(publishedAt || createdAt) > prevVisit`. A client `NewBadge` shows chip "جديدة" (`bg-yellow`) on the card. `?new=1` shows only new ones, with a chip "الجديد من آخر زيارة" and a close icon to remove it.
3. **Days left**: in `buildCore` add derived `daysLeft?: number`, only when the deadline status is `date` and the opportunity is not ended (whole days between Cairo today and the deadline). Cards show a `bg-coral` chip with the days-left label when ≤ 7. The hero shows it next to "آخر موعد" for any value. Never compute a date that was not entered.
4. **"بتقفل قريب"** section on the home page: open opportunities with `daysLeft ≤ 7`, soonest first, max 3. Heading `t-h3`: "بتقفل <mark>قريب</mark>". Not rendered when empty.
5. **Ended last**: in the site bundle only (`opportunityOrder: 'featured'`), sort `ended` after the rest, keeping the current order inside each group. The home "أحدث الفرص" excludes ended ones unless nothing else exists.
6. **Home order**: Hero → PulseStrip + ImpactPanel → بتقفل قريب → أحدث الفرص → إزاي بتشتغل → Services → CommunityBand.
7. **Result count** above the grid: "{opportunities-count}" with `aria-live="polite"`, and remove `aria-live` from the grid itself. When any filter is active show a text button "امسح الفلاتر" beside it.
8. **Mobile** (≤820px): `.filters__row .choice` and `.category-nav` become one horizontal scrolling row (`flex-wrap: nowrap; overflow-x: auto; padding-block: 8px; scroll-snap-type: x proximity`), chips `min-height: 40px; flex: none; scroll-snap-align: start`. On category pages scroll the active chip into view (`block: 'nearest', inline: 'center'`). The last breadcrumb truncates with ellipsis on one line.
9. **Suggestion form**: while sending, the button reads "بيتبعت..."; errors use a bordered note with icon `warn` instead of the handwritten blue style.
10. **Link previews**: in `build-metadata.ts` the description is `deadlineText(opportunity) + ' · ' + summary`, cut to 160 characters.

Tests: `daysLeft` (today, past, non-date status), sort order, `publishedAt` set once, `pluralAr` for 0, 1, 2, 3, 11, 100.

---

## Phase 7 — Expert feedback

> **PENDING. The owner will add the expert's notes here.** If this section still says PENDING, skip it and do not guess what the notes might be.

---

## Phase 8 — Verify and report

1. `bun run check`, `TEST_BACKEND=mock bun run test:api`, `bun run build`.
2. Run the app and check in a real browser at 360, 390, 768, 1280px wide: home, `/opportunities`, a category, an open / soon / ended opportunity, one with 16:9 and 1:1 gallery images, the admin image editor. Save screenshots.
3. Check: keyboard only; reduced motion; storage blocked (private mode); migration not applied; no console errors; no hydration warnings; no horizontal page scroll; Lighthouse on home and one detail page not lower than before.
4. Update `AGENT.md` with the new rules (pulse privacy and no fake numbers, share links, image aspects).
5. Report in English: what was done per phase, what was skipped and why, test results, screenshots, and these **owner steps**:
   - Run `supabase/migrations/20261213000000_pulse.sql` in the Supabase SQL Editor.
   - In ChatGPT, refresh the Khawarizm Hub app/connector so it re-reads the tools.
   - In one ChatGPT chat: generate an image, ask it to upload it as a thumbnail (16:9) and one as a gallery image (1:1), and confirm both appear. This cannot be verified without a real ChatGPT session.
