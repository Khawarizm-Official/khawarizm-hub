/* OG-image text helpers. Satori justifies wrapped Arabic lines and stretches ASCII spaces,
   so we break lines ourselves and join words with non-breaking spaces (normal spacing). */

export function nbsp(text: string | null | undefined): string {
  return String(text ?? '').replace(/ /g, '\u00A0');
}

/** Splits text into at most `maxLines` lines of about `maxChars` characters, adding "…" when cut. */
export function ogLines(text: string | null | undefined, maxChars = 24, maxLines = 2): string[] {
  const clean = String(text ?? '')
    .trim()
    .replace(/\s+/g, ' ');
  const words = clean ? clean.split(' ') : [];
  const all: string[] = [];
  let current = '';
  for (const word of words) {
    if (!current) current = word;
    else if ((current + ' ' + word).length <= maxChars) current += ' ' + word;
    else {
      all.push(current);
      current = word;
    }
  }
  if (current) all.push(current);
  const lines = all.slice(0, maxLines);
  if (all.length > maxLines) {
    lines[maxLines - 1] = lines[maxLines - 1].slice(0, Math.max(1, maxChars - 1)).trim() + '…';
  }
  return lines.map(nbsp);
}
