import type { ReactElement } from 'react';

/* Look of the social cards: every opportunity gets its own colour and motif (picked from its id,
   so the same link always looks the same) while staying inside the Khawarizm palette.
   Satori only: flex layout, inline styles, every multi-child div is `display: flex`. */

export const OG_INK = '#0B1F44';
export const OG_PAPER = '#FBF6EA';

export interface OgTheme {
  /** Strong colour of chips and motifs. */
  accent: string;
  /** Pale colour of the frame around the card. */
  soft: string;
  /** Text colour that reads on `accent`. */
  onAccent: string;
  /** 0 rings · 1 starburst · 2 dots · 3 stripes */
  motif: number;
}

const PALETTES: Array<Pick<OgTheme, 'accent' | 'soft' | 'onAccent'>> = [
  { accent: '#F0B323', soft: '#FCEBB8', onAccent: OG_INK },
  { accent: '#1971C2', soft: '#CFE4F7', onAccent: '#FFFFFF' },
  { accent: '#2F9E44', soft: '#D3F0DA', onAccent: '#FFFFFF' },
  { accent: '#E8590C', soft: '#FDDCC8', onAccent: '#FFFFFF' },
  { accent: '#7048E8', soft: '#E1D9FA', onAccent: '#FFFFFF' },
  { accent: '#0C8599', soft: '#CDEEF3', onAccent: '#FFFFFF' },
  { accent: '#D6336C', soft: '#F9D6E3', onAccent: '#FFFFFF' },
];

/** Small stable hash (FNV-1a) of any string. */
function hash(seed: string): number {
  let value = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    value ^= seed.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

export function ogTheme(seed: string): OgTheme {
  const value = hash(seed || 'khawarizm');
  return { ...PALETTES[value % PALETTES.length], motif: (value >>> 8) % 4 };
}

export const SITE_THEME: OgTheme = { ...PALETTES[0], motif: 1 };

/** A big decorative shape, drawn with plain SVG primitives. */
export function OgMotif({
  motif,
  color,
  size,
  style,
}: {
  motif: number;
  color: string;
  size: number;
  style: Record<string, string | number>;
}) {
  const c = size / 2;
  let shapes: ReactElement[] = [];
  if (motif === 0) {
    shapes = [1, 0.74, 0.48, 0.22].map((ratio, index) => (
      <circle
        key={index}
        cx={c}
        cy={c}
        r={(c - 6) * ratio}
        fill={index % 2 === 0 ? color : 'none'}
        stroke={color}
        strokeWidth={10}
      />
    ));
  } else if (motif === 1) {
    const points = Array.from({ length: 24 }, (_, index) => {
      const angle = (Math.PI * 2 * index) / 24;
      const radius = index % 2 === 0 ? c - 4 : c * 0.68;
      return `${(c + Math.cos(angle) * radius).toFixed(1)},${(c + Math.sin(angle) * radius).toFixed(1)}`;
    }).join(' ');
    shapes = [<polygon key="burst" points={points} fill={color} />];
  } else if (motif === 2) {
    const step = size / 7;
    for (let row = 0; row < 7; row += 1) {
      for (let col = 0; col < 7; col += 1) {
        shapes.push(<circle key={row * 7 + col} cx={step / 2 + col * step} cy={step / 2 + row * step} r={step * 0.28} fill={color} />);
      }
    }
  } else {
    for (let index = 0; index < 9; index += 1) {
      shapes.push(
        <line key={index} x1={-20} y1={index * (size / 8)} x2={size + 20} y2={index * (size / 8) - size * 0.4} stroke={color} strokeWidth={16} />,
      );
    }
  }
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ position: 'absolute', ...style }}>
      {shapes}
    </svg>
  );
}
