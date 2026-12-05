import { cache } from 'react';
import db from './db';
import content from './content';
import fallback from './fallback-data';
import { effectiveStatus, rank, byDate, byOrder } from './format';

function build(raw) {
  const s = content.withDefaults((raw && raw.settings) || {});
  const links = {};
  Object.keys(s.links).forEach((k) => {
    if (s.links[k]) links[k] = s.links[k];
  });
  const a = s.announcement;
  return {
    settings: { links, announcement: a.enabled && a.text ? a : null, youtube: s.youtube },
    opportunities: ((raw && raw.opportunities) || [])
      .filter((x) => x.published)
      .map(effectiveStatus)
      .sort(rank),
    courses: ((raw && raw.courses) || []).filter((x) => x.published).sort(byOrder),
    groups: ((raw && raw.groups) || []).filter((x) => x.published).sort(byOrder),
    activities: ((raw && raw.activities) || []).filter((x) => x.published).sort(byDate),
    live: true,
  };
}

/* One public data read per request. Server components and generateMetadata share the result. */
export const getPublicData = cache(async () => {
  try {
    const raw = await db.publicBundle();
    return build(raw);
  } catch (e) {
    console.error('public data unavailable, using placeholders:', e && e.message);
    return Object.assign(build(fallback), { live: false });
  }
});

export function findOpportunity(data, id) {
  return ((data && data.opportunities) || []).find((o) => o.id === id) || null;
}
