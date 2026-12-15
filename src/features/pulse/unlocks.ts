import type { BadgeId } from '@/shared/ui/art/BadgeArt';
import type { Badge } from './badges';

/* Which badges deserve the full-screen moment. «Welcome» and «returning» come with just showing
   up, so they stay quiet on the shelf. */
const PRAISE: Partial<Record<BadgeId, string>> = {
  early: 'وصلت من أول ١٠ النهارده. صاحي بدري!',
  sharer: 'أول فرصة تبعتها. يمكن تفرق مع حد.',
  door: 'حد فتح رابطك. إنت فتحت له باب.',
  guide: 'رابطك اتفتح ٥ مرات. بقيت دليل أصحابك.',
  ambassador: 'رابطك اتفتح ٢٠ مرة. إنت سفير خوارزم!',
};

export const praiseFor = (id: BadgeId): string => PRAISE[id] || '';

/** The first earned badge this device has not celebrated yet. */
export function nextUnlock(badges: Badge[], seen: readonly string[]): Badge | null {
  return badges.find((badge) => badge.earned && PRAISE[badge.id] && !seen.includes(badge.id)) || null;
}

export function parseSeen(raw: string | null): string[] {
  try {
    const value: unknown = JSON.parse(raw || '[]');
    return Array.isArray(value) ? value.map(String) : [];
  } catch {
    return [];
  }
}
