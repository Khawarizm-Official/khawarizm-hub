import { ImageResponse } from 'next/og';
import { loadCairoFont } from '@/server/og/cairo-font';
import { getPublicData } from '@/server/content/public-data';
import { ogImage } from '@/shared/config/site';
import { fmtDate } from '@/shared/lib/dates';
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
  const deadline =
    opportunity && opportunity.deadline
      ? 'آخر موعد: ' + fmtDate(opportunity.deadline)
      : 'مفتوحة بدون موعد محدد';
  const lines = ogLines(title, TITLE_MAX_CHARS, TITLE_MAX_LINES);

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
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              background: '#F0B323',
              border: '4px solid #0B1F44',
              borderRadius: 16,
              padding: '8px 22px',
              fontSize: 28,
            }}
          >
            {type ? type.label : 'فرصة'}
          </div>
          <div style={{ display: 'flex', fontSize: 30, color: '#3B4A63' }}>{nbsp(org)}</div>
        </div>
        <div style={{ display: 'flex', fontSize: 30, color: '#1971C2' }}>
          {nbsp('مجتمع خوارزم')}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {lines.map((line, index) => (
          <div
            key={index}
            style={{
              display: 'flex',
              fontSize: lines.length > 1 ? 62 : 72,
              lineHeight: 1.35,
              fontWeight: 800,
              whiteSpace: 'nowrap',
            }}
          >
            {line}
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', fontSize: 30, color: '#3B4A63' }}>{nbsp(deadline)}</div>
        <div
          style={{
            display: 'flex',
            background: '#0B1F44',
            color: '#F0B323',
            borderRadius: 16,
            padding: '10px 26px',
            fontSize: 28,
          }}
        >
          Khawarizm Hub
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
