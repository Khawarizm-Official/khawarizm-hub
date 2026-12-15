import { ImageResponse } from 'next/og';
import { loadCairoFont } from '@/server/og/cairo-font';
import { OG_INK, OG_PAPER, OgMotif, ogTheme } from '@/server/og/og-theme';
import { getPublicData } from '@/server/content/public-data';
import { ogImage } from '@/shared/config/site';
import { daysLeft, daysLeftLabel, deadlineText } from '@/shared/lib/dates';
import { nbsp, ogLines } from '@/shared/lib/og-text';
import { taxonomy } from '@/shared/schema';
import { findOpportunity } from '../lib/find-opportunity';

const TITLE_MAX_CHARS = 26;
const TITLE_MAX_LINES = 2;

/** Per-opportunity social card, generated from the same data as the page. */
export async function OpportunityOgImage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const opportunity = findOpportunity(await getPublicData(), id);
  const type = opportunity ? taxonomy.types[opportunity.type] || taxonomy.types.grant : null;
  const title = opportunity ? opportunity.title : 'الفرصة مش موجودة';
  const org = opportunity && opportunity.org ? opportunity.org : 'مجتمع خوارزم';
  const deadline = opportunity ? deadlineText(opportunity) : 'مفيش موعد نهائي';
  const lines = ogLines(title, TITLE_MAX_CHARS, TITLE_MAX_LINES);

  const theme = ogTheme(opportunity ? opportunity.id : 'missing');
  const left = opportunity ? daysLeft(opportunity) : undefined;
  const urgency = left !== undefined && left >= 0 ? daysLeftLabel(left) : '';

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        position: 'relative',
        background: theme.soft,
        padding: 34,
        fontFamily: 'Cairo',
        direction: 'rtl',
      }}
    >
      <OgMotif motif={theme.motif} color={theme.accent} size={420} style={{ left: -120, bottom: -130, opacity: 0.55 }} />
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
        <OgMotif motif={theme.motif} color={theme.accent} size={330} style={{ left: -110, top: -110, opacity: 0.9 }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <div
            style={{
              display: 'flex',
              background: theme.accent,
              color: theme.onAccent,
              border: `4px solid ${OG_INK}`,
              borderRadius: 16,
              padding: '6px 24px',
              fontSize: 30,
            }}
          >
            {nbsp(type ? type.label : 'فرصة')}
          </div>
          <div style={{ display: 'flex', fontSize: 30, color: '#3B4A63' }}>{nbsp(org)}</div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {lines.map((line, index) => (
            <div
              key={index}
              style={{
                display: 'flex',
                fontSize: lines.length > 1 ? 66 : 78,
                lineHeight: 1.3,
                fontWeight: 800,
                whiteSpace: 'nowrap',
              }}
            >
              {line}
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div
              style={{
                display: 'flex',
                fontSize: 30,
                border: `4px solid ${OG_INK}`,
                borderRadius: 16,
                padding: '4px 22px',
                background: '#FFFFFF',
              }}
            >
              {nbsp(deadline)}
            </div>
            {urgency ? (
              <div
                style={{
                  display: 'flex',
                  fontSize: 28,
                  background: OG_INK,
                  color: '#F0B323',
                  borderRadius: 16,
                  padding: '6px 22px',
                }}
              >
                {nbsp(urgency)}
              </div>
            ) : null}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 28, color: '#1971C2' }}>
            {nbsp('مجتمع خوارزم')}
          </div>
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
