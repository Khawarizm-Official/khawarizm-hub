'use strict';
/* Cache policy for the public API on Vercel (no extra server). Four layers:
   1. Vercel CDN keeps the answer 5 min and serves it stale for a day while it refreshes in the background (Vercel-CDN-Cache-Control).
   2. EVERY write (admin, AI/MCP, approval queue; all go through content.js) purges the CDN by tag -> visitors see changes right away.
      The 5 min TTL is only the safety net if a purge ever fails.
   3. Browsers always revalidate with an ETag (304 = no body); the tag header is stripped by Vercel before it reaches the browser.
   4. assets/js/api.js keeps a short localStorage copy so page-to-page navigation needs no network at all. */
const TAG = 'hub-public';
const base = (cdn) => ({
  'Cache-Control': 'public, max-age=0, must-revalidate',
  'Vercel-CDN-Cache-Control': cdn,
  'Vercel-Cache-Tag': TAG,
});
const publicData = () => base('public, s-maxage=300, stale-while-revalidate=86400');
const publicStale = () =>
  base(
    'public, s-maxage=30',
  ); /* answered from the last good copy because the database failed: look again soon */
const video = () => base('public, s-maxage=900, stale-while-revalidate=86400');
async function purge() {
  if (!process.env.VERCEL) return;
  try {
    const f = require('@vercel/functions');
    if (f.dangerouslyDeleteByTag) await f.dangerouslyDeleteByTag(TAG);
    else await f.invalidateByTag(TAG);
  } catch (e) {
    console.error(
      'cache purge failed (content is saved; the CDN refreshes within 5 min):',
      e && e.message,
    );
  }
}
module.exports = { TAG, publicData, publicStale, video, purge };
