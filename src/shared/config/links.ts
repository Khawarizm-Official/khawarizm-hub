import type { LinkSettings } from '@/shared/types/domain';

/** Default outbound links. Replace every '#' with a real URL; /admin settings override these at runtime. */
export const defaultLinks: LinkSettings = {
  youtube: '#',
  official: '#',
  officialAbout: '#',
  officialServices: '#',
  whatsapp: '#',
  telegram: '#',
  facebook: '#',
  linkedin: '#',
  instagram: '#',
  tiktok: '#',
  x: '#',
  email: '#',
};
