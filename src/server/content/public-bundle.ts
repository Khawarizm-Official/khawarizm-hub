import type { RawPublicBundle, StoredItem } from '@/server/db/types';
import { daysLeft as daysUntilDeadline, effectiveStatus, today } from '@/shared/lib/dates';
import { byDate, byOrder, rank } from '@/shared/lib/sort';
import { isThumbnailKey } from '@/shared/lib/thumbnails';
import type {
  Activity,
  Course,
  Group,
  LinkSettings,
  Opportunity,
  PublicApiBundle,
  PublicSiteData,
  YoutubeSettings,
} from '@/shared/types/domain';
import { withDefaults } from './defaults';

/* The ONE place that turns raw stored content into what the public sees: published items only,
   expired opportunities shown as "ended", links without empty values.
   The API and the pages differ in three explicit ways, expressed as `BundleOptions`. */

interface BundleOptions {
  /** `featured` puts featured opportunities first; `newest` only sorts by update time. */
  opportunityOrder: 'featured' | 'newest';
  /** "Today" used to decide which opportunities have ended (`YYYY-MM-DD`). */
  today: string;
}

const publishedItems = <T extends StoredItem>(items: StoredItem[] | undefined): T[] =>
  (items || []).filter((item) => item.published) as T[];

function buildCore(raw: RawPublicBundle | null | undefined, options: BundleOptions) {
  const settings = withDefaults(raw?.settings);
  const links: Partial<LinkSettings> = {};
  for (const [key, url] of Object.entries(settings.links)) {
    if (url) links[key as keyof LinkSettings] = url;
  }
  const { announcement } = settings;
  const compare: (a: Opportunity, b: Opportunity) => number =
    options.opportunityOrder === 'featured'
      ? (a, b) =>
          Number(a.status === 'ended') - Number(b.status === 'ended') || rank(a, b)
      : byDate;
  return {
    links,
    announcement: announcement.enabled && announcement.text ? announcement : null,
    youtube: settings.youtube as YoutubeSettings,
    opportunities: publishedItems<Opportunity>(raw?.opportunities)
      .map((opportunity) => {
        const current = effectiveStatus(opportunity, options.today);
        const remaining =
          current.status === 'ended' ? undefined : daysUntilDeadline(current, options.today);
        const gallery = Array.isArray(opportunity.gallery)
          ? opportunity.gallery.filter((key) => isThumbnailKey(String(key)))
          : [];
        return { ...current, daysLeft: remaining, gallery: [...new Set(gallery)].slice(0, 6) };
      })
      .sort(compare),
    courses: publishedItems<Course>(raw?.courses).sort(byOrder),
    groups: publishedItems<Group>(raw?.groups).sort(byOrder),
    activities: publishedItems<Activity>(raw?.activities).sort(byDate),
  };
}

/** Bundle for `GET /api/public`. "Today" is the current date in Cairo. */
export function buildApiBundle(raw: RawPublicBundle | null | undefined): PublicApiBundle {
  const core = buildCore(raw, {
    opportunityOrder: 'newest',
    today: today(),
  });
  return {
    settings: { links: core.links, announcement: core.announcement },
    opportunities: core.opportunities,
    courses: core.courses,
    groups: core.groups,
    activities: core.activities,
  };
}

/** Data for the public pages. "Today" is the server's local date, as the pages always used. */
export function buildSiteData(
  raw: RawPublicBundle | null | undefined,
  today: string,
): PublicSiteData {
  const core = buildCore(raw, { opportunityOrder: 'featured', today });
  return {
    settings: { links: core.links, announcement: core.announcement, youtube: core.youtube },
    opportunities: core.opportunities,
    courses: core.courses,
    groups: core.groups,
    activities: core.activities,
    live: true,
  };
}
