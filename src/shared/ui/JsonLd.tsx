import type { JsonLdData } from '@/shared/seo/json-ld';

/** Renders structured data; `<` is escaped so the JSON can never close the script tag. */
export function JsonLd({ data }: { data: JsonLdData }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}
