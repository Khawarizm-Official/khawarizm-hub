import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { getPublicData, findOpportunity } from '@/lib/data';
import schema from '@/lib/schema';
import { fmtDate } from '@/lib/format';
import { nbsp, ogLines } from '@/lib/og-text';

export const alt = 'تفاصيل الفرصة | مجتمع خوارزم';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

let cachedFont;
async function font() {
  if (!cachedFont) cachedFont = await readFile(new URL('./cairo-arabic-800.woff', import.meta.url));
  return cachedFont;
}

/* Per-opportunity OG image, generated from the same data as the page. */
export default async function Image({ params }) {
  const { id } = await params;
  const data = await getPublicData();
  const o = findOpportunity(data, id);
  const type = o ? schema.taxonomy.types[o.type] || schema.taxonomy.types.grant : null;
  const title = o ? o.title : 'الفرصة مش موجودة';
  const org = o && o.org ? o.org : 'مجتمع خوارزم';
  const deadline = o && o.deadline ? 'آخر موعد: ' + fmtDate(o.deadline) : 'مفتوحة بدون موعد محدد';
  const lines = ogLines(title, 26, 2);

  return new ImageResponse(
    (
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
          direction: 'rtl'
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
                fontSize: 28
              }}
            >
              {type ? type.label : 'فرصة'}
            </div>
            <div style={{ display: 'flex', fontSize: 30, color: '#3B4A63' }}>{nbsp(org)}</div>
          </div>
          <div style={{ display: 'flex', fontSize: 30, color: '#1971C2' }}>{nbsp('مجتمع خوارزم')}</div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {lines.map((line, i) => (
            <div
              key={i}
              style={{
                display: 'flex',
                fontSize: lines.length > 1 ? 62 : 72,
                lineHeight: 1.35,
                fontWeight: 800,
                whiteSpace: 'nowrap'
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
              fontSize: 28
            }}
          >
            Khawarizm Hub
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [{ name: 'Cairo', data: await font(), weight: 800, style: 'normal' }]
    }
  );
}
