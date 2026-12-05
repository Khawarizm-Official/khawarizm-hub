import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { nbsp, ogLines } from '@/lib/og-text';

export const alt = 'مجتمع خوارزم — كل منحة ومسابقة مجانية في مكان واحد';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

let cachedFont;
async function font() {
  if (!cachedFont)
    cachedFont = await readFile(new URL('./fonts/cairo-arabic-800.woff', import.meta.url));
  return cachedFont;
}

export default async function Image() {
  const title = ogLines('كل منحة ومسابقة مجانية، في مكان واحد.', 22, 2);
  const subtitle = ogLines(
    'منح ومسابقات وفرص مجانية بتفاصيلها، ومحتوى برمجة وكورسات بالعربي.',
    52,
    2,
  );

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        background: '#FBF6EA',
        color: '#0B1F44',
        padding: 64,
        fontFamily: 'Cairo',
        border: '14px solid #0B1F44',
        textAlign: 'right',
        direction: 'rtl',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div
          style={{
            display: 'flex',
            background: '#F0B323',
            border: '4px solid #0B1F44',
            borderRadius: 16,
            padding: '8px 22px',
            fontSize: 30,
          }}
        >
          {nbsp('Khawarizm Hub · مجتمع خوارزم')}
        </div>
        <div style={{ display: 'flex', fontSize: 30, color: '#1971C2' }}>
          khawarizmhub.vercel.app
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {title.map((line, i) => (
            <div
              key={i}
              style={{
                display: 'flex',
                fontSize: 76,
                lineHeight: 1.3,
                fontWeight: 800,
                whiteSpace: 'nowrap',
              }}
            >
              {line}
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {subtitle.map((line, i) => (
            <div
              key={i}
              style={{ display: 'flex', fontSize: 32, color: '#3B4A63', whiteSpace: 'nowrap' }}
            >
              {line}
            </div>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', fontSize: 30, color: '#3B4A63' }}>
          {nbsp('مجتمع خوارزم')}
        </div>
        <div
          style={{
            display: 'flex',
            background: '#1971C2',
            color: '#fff',
            borderRadius: 16,
            padding: '10px 26px',
            fontSize: 28,
          }}
        >
          {nbsp('الفرص والكورسات والمجتمع')}
        </div>
      </div>
    </div>,
    {
      ...size,
      fonts: [{ name: 'Cairo', data: await font(), weight: 800, style: 'normal' }],
    },
  );
}
