import Image from 'next/image';
import { thumbnailPublicPath } from '@/shared/lib/thumbnails';

/** Optional extra images, kept out of the hero so the cover stays clear and scannable. */
export function OpportunityGallery({ title, images }: { title: string; images: string[] }) {
  if (!images.length) return null;
  return (
    <section className="opp-gallery" aria-labelledby="opportunity-gallery-title">
      <header className="opp-gallery__head">
        <div>
          <p className="t-eyebrow">معرض الصور</p>
          <h2 className="t-h4" id="opportunity-gallery-title">
            صور إضافية
          </h2>
        </div>
        <span className="chip chip--sm">
          {images.length} {images.length === 1 ? 'صورة' : 'صور'}
        </span>
      </header>
      <div className="opp-gallery__grid">
        {images.map((key, index) => (
          <figure
            className={
              'opp-gallery__item' +
              (images.length > 2 && index === 0 ? ' opp-gallery__item--wide' : '')
            }
            key={key}
          >
            <Image
              src={thumbnailPublicPath(key)}
              alt={`صورة إضافية ${index + 1} لفرصة ${title}`}
              fill
              sizes="(max-width: 720px) 100vw, (max-width: 1100px) 50vw, 760px"
            />
          </figure>
        ))}
      </div>
    </section>
  );
}
