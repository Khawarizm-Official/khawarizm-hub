'use strict';
/* YouTube integration with NO API key: channel RSS feed (latest uploads) + oEmbed (title of any video, and Short detection).
   Modes: "latest" = newest upload of the channel (optionally skipping Shorts), "pinned" = a specific video chosen in the admin. */
const { fail } = require('./http');
const UA = {
  'User-Agent': 'Mozilla/5.0 (compatible; KhawarizmHub/1.0)',
  'Accept-Language': 'ar,en;q=0.8',
};
const ID_RE = /^[\w-]{11}$/;
function parseVideoId(input) {
  if (!input) return null;
  input = String(input).trim();
  if (ID_RE.test(input)) return input;
  const m = input.match(/(?:[?&]v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/);
  return m ? m[1] : null;
}
const decode = (s) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&');
function parseFeed(xml) {
  const out = [],
    re = /<entry>([\s\S]*?)<\/entry>/g;
  let m;
  while ((m = re.exec(xml))) {
    const e = m[1],
      id = (e.match(/<yt:videoId>([\w-]{11})<\/yt:videoId>/) || [])[1];
    if (!id) continue;
    out.push({
      id,
      title: decode((e.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '').trim(),
      publishedAt: (e.match(/<published>(.*?)<\/published>/) || [])[1] || null,
      channelTitle: decode((e.match(/<author>\s*<name>([\s\S]*?)<\/name>/) || [])[1] || ''),
    });
  }
  return out;
}
async function get(url, ms) {
  const c = new AbortController(),
    t = setTimeout(() => c.abort(), ms || 6000);
  try {
    return await fetch(url, { headers: UA, signal: c.signal, redirect: 'follow' });
  } finally {
    clearTimeout(t);
  }
}
const chanCache = new Map();
async function resolveChannelId(input) {
  input = String(input || '').trim();
  if (!input) return null;
  if (/^UC[\w-]{22}$/.test(input)) return input;
  const direct = input.match(/channel\/(UC[\w-]{22})/);
  if (direct) return direct[1];
  if (chanCache.has(input)) return chanCache.get(input);
  let page = input;
  if (!/^https?:\/\//.test(page))
    page = 'https://www.youtube.com/' + (page.startsWith('@') ? page : '@' + page);
  if (!/^https:\/\/(www\.|m\.)?youtube\.com\//.test(page))
    throw fail(400, 'bad_channel', 'Channel must be a YouTube URL, @handle or channel ID');
  const r = await get(page, 8000);
  if (!r.ok) throw fail(502, 'channel_lookup_failed', 'Could not open the channel page');
  const html = await r.text();
  const m =
    html.match(/"(?:channelId|externalId)":"(UC[\w-]{22})"/) ||
    html.match(/channel\/(UC[\w-]{22})/);
  if (!m)
    throw fail(
      502,
      'channel_lookup_failed',
      'Could not find the channel ID. Paste the channel ID (UC...) instead',
    );
  chanCache.set(input, m[1]);
  return m[1];
}
async function oembed(id) {
  const r = await get(
    'https://www.youtube.com/oembed?format=json&url=' +
      encodeURIComponent('https://www.youtube.com/watch?v=' + id),
  );
  if (!r.ok) return null;
  const j = await r.json();
  return {
    title: j.title,
    channelTitle: j.author_name,
    isShort: Number(j.height) > Number(j.width),
  };
}
const shape = (v, mode) => ({
  id: v.id,
  title: v.title,
  url: 'https://www.youtube.com/watch?v=' + v.id,
  thumbnail: 'https://i.ytimg.com/vi/' + v.id + '/hqdefault.jpg',
  publishedAt: v.publishedAt || null,
  channelTitle: v.channelTitle || '',
  isShort: v.isShort == null ? null : v.isShort,
  mode,
});
async function latest(cfg) {
  cfg = cfg || {};
  if (cfg.mode === 'pinned') {
    const id = parseVideoId(cfg.pinned);
    if (!id) throw fail(400, 'no_pinned_video', 'Paste a video URL or ID for the pinned video');
    const o = await oembed(id);
    if (!o) throw fail(404, 'video_not_found', 'Video not found or not embeddable');
    return shape(
      { id, title: o.title, channelTitle: o.channelTitle, isShort: o.isShort },
      'pinned',
    );
  }
  const channel = await resolveChannelId(cfg.channel || process.env.YOUTUBE_CHANNEL_ID);
  if (!channel)
    throw fail(
      400,
      'no_channel',
      'No channel configured (set it in the admin or YOUTUBE_CHANNEL_ID)',
    );
  const r = await get('https://www.youtube.com/feeds/videos.xml?channel_id=' + channel);
  if (!r.ok) throw fail(502, 'feed_failed', 'YouTube feed unavailable');
  const list = parseFeed(await r.text());
  if (!list.length) throw fail(404, 'no_videos', 'The channel has no public videos');
  let pick = list[0],
    isShort = null;
  if (cfg.hideShorts)
    for (const v of list.slice(0, 8)) {
      const o = await oembed(v.id);
      if (o && o.isShort) continue;
      pick = v;
      isShort = o ? false : null;
      break;
    }
  return shape(Object.assign({}, pick, { isShort }), 'latest');
}
const cache = new Map();
async function latestCached(cfg) {
  const key = JSON.stringify([
      cfg.mode,
      cfg.channel,
      cfg.pinned,
      cfg.hideShorts,
      process.env.YOUTUBE_CHANNEL_ID || '',
    ]),
    hit = cache.get(key);
  if (hit && Date.now() - hit.t < 5 * 60 * 1000) return hit.v;
  try {
    const v = await latest(cfg);
    cache.set(key, { t: Date.now(), v });
    return v;
  } catch (e) {
    if (hit) return hit.v;
    throw e;
  }
}
module.exports = { latest, latestCached, parseFeed, parseVideoId, resolveChannelId };
