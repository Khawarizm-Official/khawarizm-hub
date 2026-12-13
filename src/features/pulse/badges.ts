import type { BadgeId } from '@/shared/ui/art/BadgeArt';

export interface BadgeFacts {
  /** Today's visit has been counted. */
  visited: boolean;
  returning: boolean;
  /** Place in today's line. */
  rank?: number;
  shared: number;
  /** Unique opens of this device's shared links. */
  opens: number;
}

export interface Badge {
  id: BadgeId;
  title: string;
  /** How to earn it. */
  hint: string;
  earned: boolean;
}

export const EARLY_RANK = 10;

/** Every badge with its real earned state; nothing is granted without a matching fact. */
export function buildBadges({ visited, returning, rank, shared, opens }: BadgeFacts): Badge[] {
  return [
    { id: 'welcome', title: 'أهلًا بيك', hint: 'أول زيارة ليك', earned: visited },
    { id: 'returning', title: 'راجع تاني', hint: 'ارجع زور خوارزم', earned: returning },
    {
      id: 'early',
      title: 'من الأوائل',
      hint: 'كن من أول ١٠ زوار في اليوم',
      earned: !!rank && rank <= EARLY_RANK,
    },
    { id: 'sharer', title: 'أول مشاركة', hint: 'شارك أي فرصة', earned: shared > 0 },
    { id: 'door', title: 'فتحت أول باب', hint: 'حد يفتح رابطك', earned: opens >= 1 },
    { id: 'guide', title: 'دليل أصحابك', hint: 'رابطك يتفتح ٥ مرات', earned: opens >= 5 },
    { id: 'ambassador', title: 'سفير خوارزم', hint: 'رابطك يتفتح ٢٠ مرة', earned: opens >= 20 },
  ];
}
