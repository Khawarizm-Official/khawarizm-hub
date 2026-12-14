import Image from 'next/image';
import { arabicNumber } from '@/shared/lib/format';
import { isSquareKey, thumbnailPublicPath } from '@/shared/lib/thumbnails';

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
        {images.map((key, index) => {
          const square = isSquareKey(key);
          const src = thumbnailPublicPath(key);
          return (
            <figure
              className={
                'opp-gallery__item' +
                (square ? ' opp-gallery__item--square' : '') +
                (!square && images.length > 2 && index === 0 ? ' opp-gallery__item--wide' : '')
              }
              key={key}
            >
              <a
                href={src}
                target="_blank"
                rel="noopener"
                aria-label={`افتح الصورة ${arabicNumber(index + 1)} بالحجم الكامل`}
              >
                <Image
                  src={src}
                  alt={`صورة إضافية ${arabicNumber(index + 1)} لفرصة ${title}`}
                  fill
                  sizes="(max-width: 720px) 100vw, (max-width: 1100px) 50vw, 760px"
                />
              </a>
            </figure>
          );
        })}
      </div>
    </section>
  );
}
