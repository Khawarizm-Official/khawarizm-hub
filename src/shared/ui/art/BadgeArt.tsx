/* Khawarizm badge illustrations: one hand-drawn family (ink outline, hard offset shadow,
   flat platform colours). Each badge has its own silhouette so it reads even when locked. */

export type BadgeId =
  'welcome' | 'returning' | 'early' | 'sharer' | 'door' | 'guide' | 'ambassador';

const INK = '#0B1F44';
const GOLD = '#F0B323';
const PAPER = '#FBF6EA';

const HEXAGON = 'M50 7 87 28 87 72 50 93 13 72 13 28Z';
const SHIELD = 'M50 7 86 19 82 62C77 77 65 87 50 93 35 87 23 77 18 62L14 19Z';
const CIRCLE = 'M50 8a42 42 0 1 1-0.1 0Z';
const SQUIRCLE = 'M30 10h40c14 0 20 7 20 20v40c0 13-6 20-20 20H30c-13 0-20-7-20-20V30c0-13 7-20 20-20Z';
const BURST =
  'M50 5 60 17 76 13 79 29 94 36 86 50 94 64 79 71 76 87 60 83 50 95 40 83 24 87 21 71 6 64 14 50 6 36 21 29 24 13 40 17Z';

const ART: Record<BadgeId, { shape: string; fill: string; symbol: React.ReactNode }> = {
  welcome: {
    shape: CIRCLE,
    fill: '#DBEAFE',
    symbol: (
      <>
        <path d="M50 27c3 14 8 19 22 23-14 4-19 9-22 23-3-14-8-19-22-23 14-4 19-9 22-23Z" fill={GOLD} />
        <path d="M72 27v10M67 32h10M29 64v8M25 68h8" />
      </>
    ),
  },
  returning: {
    shape: SQUIRCLE,
    fill: '#FFEDD5',
    symbol: (
      <>
        <path d="M52 24c3 13 19 19 19 35a21 21 0 0 1-42 0c0-10 6-16 10-19 0 7 3 11 7 11 7 0 3-15 6-27Z" fill="#F97316" />
        <path d="M50 57c6 6 10 9 10 15a10 10 0 0 1-20 0c0-6 6-9 10-15Z" fill="#FFE08A" />
      </>
    ),
  },
  early: {
    shape: HEXAGON,
    fill: '#FFF3BF',
    symbol: (
      <>
        <path d="M31 63a19 19 0 0 1 38 0Z" fill={GOLD} />
        <path d="M24 63h52M33 73h34M50 27v9M28 38l7 7M72 38l-7 7M22 54h6M72 54h6" />
      </>
    ),
  },
  sharer: {
    shape: CIRCLE,
    fill: '#CCFBF1',
    symbol: (
      <>
        <path d="M75 30 24 48l18 8 6 19 10-13 14 8Z" fill="#fff" />
        <path d="M42 56 75 30 48 75" />
        <path d="M22 66l9-4M28 76l8-7" />
      </>
    ),
  },
  door: {
    shape: SHIELD,
    fill: '#DCFCE7',
    symbol: (
      <>
        <path d="M32 74V28h30v46" fill="#fff" />
        <path d="M32 28l20 9v45l-20-8Z" fill="#16A34A" />
        <circle cx="46" cy="57" r="2.5" fill={PAPER} />
        <path d="M68 38l8-5M69 50h10M68 62l8 5M26 74h42" />
      </>
    ),
  },
  guide: {
    shape: HEXAGON,
    fill: '#EDE9FE',
    symbol: (
      <>
        <circle cx="50" cy="50" r="24" fill="#fff" />
        <path d="M61 39 54 54 39 61 46 46Z" fill="#8B5CF6" />
        <circle cx="50" cy="50" r="2.5" fill={INK} />
        <path d="M50 20v6M50 74v6M20 50h6M74 50h6" />
      </>
    ),
  },
  ambassador: {
    shape: BURST,
    fill: GOLD,
    symbol: (
      <>
        <circle cx="50" cy="50" r="25" fill="#FFF3BF" />
        <path d="m50 33 5 11 12 1.5-9 8 2.500 12L50 59l-10.500 6.500 2.500-12-9-8 12-1.500Z" fill="#fff" />
      </>
    ),
  },
};

export function BadgeArt({ id, size = 72 }: { id: BadgeId; size?: number }) {
  const { shape, fill, symbol } = ART[id];
  return (
    <svg width={size} height={size} viewBox="0 0 104 104" aria-hidden="true" focusable="false">
      <path d={shape} fill={INK} transform="translate(-1 6)" />
      <g stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" transform="translate(3 1)">
        <path d={shape} fill={fill} />
        {symbol}
      </g>
    </svg>
  );
}
