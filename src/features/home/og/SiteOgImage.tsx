import { ImageResponse } from 'next/og';
import { loadCairoFont } from '@/server/og/cairo-font';
import { OG_INK, OG_PAPER, OgMotif, SITE_THEME } from '@/server/og/og-theme';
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

  const chips = ['منح', 'مسابقات', 'كورسات برمجة', 'مجتمع'];

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        position: 'relative',
        background: SITE_THEME.soft,
        padding: 34,
        fontFamily: 'Cairo',
        direction: 'rtl',
      }}
    >
      <div
        style={{
          display: 'flex',
          flex: 1,
          position: 'relative',
          overflow: 'hidden',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: OG_PAPER,
          color: OG_INK,
          border: `6px solid ${OG_INK}`,
          borderRadius: 30,
          boxShadow: `-14px 14px 0 ${OG_INK}`,
          padding: '40px 50px',
          textAlign: 'right',
        }}
      >
        <OgMotif motif={1} color={SITE_THEME.accent} size={400} style={{ left: -120, top: -120 }} />
        <OgMotif motif={2} color="#1971C2" size={260} style={{ left: 30, bottom: -90, opacity: 0.5 }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div
            style={{
              display: 'flex',
              background: OG_INK,
              color: '#F0B323',
              borderRadius: 16,
              padding: '6px 24px',
              fontSize: 30,
            }}
          >
            {nbsp('Khawarizm Hub')}
          </div>
          <div style={{ display: 'flex', fontSize: 30, color: '#1971C2' }}>
            {nbsp('مجتمع خوارزم')}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {title.map((line, index) => (
              <div
                key={index}
                style={{
                  display: 'flex',
                  fontSize: 78,
                  lineHeight: 1.28,
                  fontWeight: 800,
                  whiteSpace: 'nowrap',
                }}
              >
                {line}
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {subtitle.map((line, index) => (
              <div
                key={index}
                style={{ display: 'flex', fontSize: 30, color: '#3B4A63', whiteSpace: 'nowrap' }}
              >
                {line}
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          {chips.map((chip, index) => (
            <div
              key={chip}
              style={{
                display: 'flex',
                fontSize: 28,
                border: `4px solid ${OG_INK}`,
                borderRadius: 16,
                padding: '4px 22px',
                background: index === 0 ? '#F0B323' : '#FFFFFF',
              }}
            >
              {nbsp(chip)}
            </div>
          ))}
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
