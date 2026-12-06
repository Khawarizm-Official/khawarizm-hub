import { ImageResponse } from 'next/og';
import { loadCairoFont } from '@/server/og/cairo-font';
import { ogImage } from '@/shared/config/site';
import { nbsp, ogLines } from '@/shared/lib/og-text';

const TITLE_MAX_CHARS = 22;
const SUBTITLE_MAX_CHARS = 52;
const MAX_LINES = 2;

/** The default social card used by every page that does not define its own. */
export async function SiteOgImage() {
  const title = ogLines('كل منحة ومسابقة مجانية، في مكان واحد.', TITLE_MAX_CHARS, MAX_LINES);
  const subtitle = ogLines(
    'منح ومسابقات وفرص مجانية بتفاصيلها، ومحتوى برمجة وكورسات بالعربي.',
    SUBTITLE_MAX_CHARS,
    MAX_LINES,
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
          {title.map((line, index) => (
            <div
              key={index}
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
          {subtitle.map((line, index) => (
            <div
              key={index}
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
      width: ogImage.width,
      height: ogImage.height,
      fonts: [{ name: 'Cairo', data: await loadCairoFont(), weight: 800, style: 'normal' }],
    },
  );
}
