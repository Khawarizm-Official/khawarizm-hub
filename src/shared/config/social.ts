import type { IconName } from '@/shared/icons';
import type { LinkKey } from '@/shared/types/domain';

export interface SocialAccount {
  key: LinkKey;
  label: string;
  icon: IconName;
  /** Suffix of the `fill-*` class of the footer button. */
  fill: 'pink' | 'green' | 'blue' | 'purple' | 'yellow' | 'white';
}

/** Social accounts shown in the footer; the URLs come from the `links` settings. */
export const socialAccounts: SocialAccount[] = [
  { key: 'youtube', label: 'يوتيوب', icon: 'yt', fill: 'pink' },
  { key: 'whatsapp', label: 'واتساب', icon: 'wa', fill: 'green' },
  { key: 'telegram', label: 'تيليجرام', icon: 'tg', fill: 'blue' },
  { key: 'facebook', label: 'فيسبوك', icon: 'fb', fill: 'purple' },
  { key: 'linkedin', label: 'لينكدإن', icon: 'li', fill: 'blue' },
  { key: 'instagram', label: 'إنستجرام', icon: 'ig', fill: 'pink' },
  { key: 'tiktok', label: 'تيك توك', icon: 'tk', fill: 'yellow' },
  { key: 'x', label: 'إكس', icon: 'x', fill: 'white' },
  { key: 'email', label: 'البريد', icon: 'mail', fill: 'yellow' },
];
