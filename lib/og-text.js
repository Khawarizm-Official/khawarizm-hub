/* OG-image text helpers. Satori justifies wrapped Arabic lines and stretches ASCII spaces,
   so we break lines ourselves and join words with non-breaking spaces (normal spacing). */

export function nbsp(text) {
  return String(text == null ? '' : text).replace(/ /g, '\u00A0');
}

export function ogLines(text, maxChars = 24, maxLines = 2) {
  const clean = String(text == null ? '' : text)
    .trim()
    .replace(/\s+/g, ' ');
  const words = clean ? clean.split(' ') : [];
  const all = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= maxChars) cur += ' ' + w;
    else {
      all.push(cur);
      cur = w;
    }
  }
  if (cur) all.push(cur);
  const out = all.slice(0, maxLines);
  if (all.length > maxLines) {
    out[maxLines - 1] = out[maxLines - 1].slice(0, Math.max(1, maxChars - 1)).trim() + '…';
  }
  return out.map(nbsp);
}
