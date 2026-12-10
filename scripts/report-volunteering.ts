/* Read-only audit for the new `volunteering` category.
   Finds opportunities that MENTION volunteering but are classified under another type,
   so the owner can review them by hand. It never changes anything.

   Usage: npm run report:volunteering            (reads Supabase when configured, else .data/db.json)
          npm run report:volunteering -- --json   (machine-readable output) */
import { loadDotEnv } from './env';

loadDotEnv();

type OpportunityRow = {
  id?: string;
  type?: string;
  title?: string;
  org?: string;
  published?: boolean;
  [key: string]: unknown;
};

const asText = (value: unknown): string =>
  Array.isArray(value) ? value.map(String).join(' ') : String(value ?? '');

(async () => {
  const [{ db }, { taxonomy }, { normalizeSearchText }] = await Promise.all([
    import('@/server/db'),
    import('@/shared/schema'),
    import('@/features/opportunities/lib/filter-opportunities'),
  ]);

  const style = taxonomy.types.volunteering;
  const terms = [
    ...new Set([...style.keywords, style.label, style.labelEn].map(normalizeSearchText)),
  ].filter((term) => term.length > 2);
  const rows = (await db.list('opportunities')) as OpportunityRow[];

  const already = rows.filter((row) => row.type === 'volunteering');
  const candidates = rows
    .filter((row) => row.type !== 'volunteering')
    .map((row) => {
      const text = normalizeSearchText(
        [row.title, row.org, row.summary, row.notes, row.eligibility, row.benefits, row.steps]
          .map(asText)
          .join(' '),
      );
      const matched = terms.filter((term) => text.includes(term));
      return { row, matched };
    })
    .filter((entry) => entry.matched.length > 0);

  const json = process.argv.slice(2).includes('--json');
  if (json) {
    console.log(
      JSON.stringify(
        {
          mode: db.mode,
          scanned: rows.length,
          volunteering: already.map((row) => ({ id: row.id, title: row.title })),
          candidates: candidates.map(({ row, matched }) => ({
            id: row.id,
            title: row.title,
            type: row.type || '(none)',
            published: !!row.published,
            matched,
          })),
        },
        null,
        2,
      ),
    );
    return;
  }

  console.log('Data source: ' + db.mode);
  console.log('Opportunities scanned: ' + rows.length);
  console.log('Already classified as volunteering: ' + already.length);
  console.log('Candidates to review (NOT changed): ' + candidates.length);
  for (const { row, matched } of candidates) {
    console.log(
      `- ${row.id} [${row.type || 'no-type'}${row.published ? '' : ', draft'}] ${row.title || ''}` +
        `  (matched: ${matched.slice(0, 4).join(', ')})`,
    );
  }
  console.log(
    '\nNothing was modified. Reclassify by hand in /admin only when the source is clearly volunteering.',
  );
})().catch((error) => {
  console.error('Audit failed:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
