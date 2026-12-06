import { cache } from 'react';
import { messageOf } from '@/server/api/http';
import { db } from '@/server/db';
import { today } from '@/shared/lib/dates';
import type { PublicSiteData } from '@/shared/types/domain';
import { fallbackData } from './fallback-data';
import { buildSiteData } from './public-bundle';

/** One public data read per request. Server components and generateMetadata share the result. */
export const getPublicData = cache(async (): Promise<PublicSiteData> => {
  try {
    return buildSiteData(await db.publicBundle(), today());
  } catch (error) {
    console.error('public data unavailable, using placeholders:', messageOf(error));
    return { ...buildSiteData(fallbackData, today()), live: false };
  }
});
