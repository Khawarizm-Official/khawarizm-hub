import type { ReactNode } from 'react';

/* A small, safe Markdown renderer for lesson descriptions. It builds React elements (never
   HTML strings), so nothing the author types can inject markup or scripts.
   Supported: # ## ### headings, paragraphs, - * and 1. lists, > quotes, --- rules,
   | tables |, ``` fenced code (with a language), `code`, **bold**, *italic*, [text](https://link). */

const SAFE_URL = /^(https?:\/\/|mailto:|\/(?!\/))/i;
const INLINE = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\*[^*\s][^*]*\*)|(\[[^\]]+\]\([^)\s]+\))/g;

function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let index = 0;
  for (const match of text.matchAll(INLINE)) {
    const at = match.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    const token = match[0];
    const key = `${keyBase}-${index++}`;
    if (token.startsWith('`')) {
      out.push(<code key={key} dir="ltr">{token.slice(1, -1)}</code>);
    } else if (token.startsWith('**')) {
      out.push(<strong key={key}>{inline(token.slice(2, -2), key)}</strong>);
    } else if (token.startsWith('*')) {
      out.push(<em key={key}>{inline(token.slice(1, -1), key)}</em>);
    } else {
      const parts = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(token);
      if (parts && SAFE_URL.test(parts[2])) {
        const external = /^https?:/i.test(parts[2]);
        out.push(
          <a key={key} href={parts[2]} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
            {parts[1]}
          </a>,
        );
      } else out.push(token);
    }
    last = at + token.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const splitRow = (line: string) =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());

const isTableDivider = (line: string) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line);

export function Markdown({ text, className }: { text: string; className?: string }) {
  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let i = 0;
  let key = 0;
  const next = () => `b${key++}`;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i += 1;
      continue;
    }
    const fence = /^```\s*([\w+#-]*)\s*$/.exec(line.trim());
    if (fence) {
      const code: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) code.push(lines[i++]);
      i += 1;
      blocks.push(
        <pre key={next()} dir="ltr" data-lang={fence[1] || undefined} className="md-code">
          <code>{code.join('\n')}</code>
        </pre>,
      );
      continue;
    }
    const heading = /^(#{1,3})\s+(.+)$/.exec(line);
    if (heading) {
      const level = heading[1].length + 2; // h3..h5 inside a lesson card
      const Tag = `h${level}` as 'h3' | 'h4' | 'h5';
      blocks.push(<Tag key={next()}>{inline(heading[2], `h${key}`)}</Tag>);
      i += 1;
      continue;
    }
    if (/^\s*([-*_])\1{2,}\s*$/.test(line)) {
      blocks.push(<hr key={next()} />);
      i += 1;
      continue;
    }
    if (line.trim().startsWith('|') && i + 1 < lines.length && isTableDivider(lines[i + 1])) {
      const head = splitRow(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith('|')) rows.push(splitRow(lines[i++]));
      const k = next();
      blocks.push(
        <div className="md-table" key={k}>
          <table>
            <thead>
              <tr>{head.map((cell, c) => <th key={c}>{inline(cell, `${k}h${c}`)}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((row, r) => (
                <tr key={r}>{row.map((cell, c) => <td key={c}>{inline(cell, `${k}${r}-${c}`)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }
    if (/^>\s?/.test(line)) {
      const quote: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) quote.push(lines[i++].replace(/^>\s?/, ''));
      blocks.push(<blockquote key={next()}>{inline(quote.join(' '), `q${key}`)}</blockquote>);
      continue;
    }
    const bullet = /^\s*[-*]\s+/;
    const numbered = /^\s*\d+[.)]\s+/;
    if (bullet.test(line) || numbered.test(line)) {
      const ordered = numbered.test(line);
      const pattern = ordered ? numbered : bullet;
      const items: string[] = [];
      while (i < lines.length && pattern.test(lines[i])) items.push(lines[i++].replace(pattern, ''));
      const List = ordered ? 'ol' : 'ul';
      const k = next();
      blocks.push(<List key={k}>{items.map((item, n) => <li key={n}>{inline(item, `${k}-${n}`)}</li>)}</List>);
      continue;
    }
    const paragraph: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,3}\s|```|>\s?|\s*[-*]\s+|\s*\d+[.)]\s+)/.test(lines[i]) &&
      !lines[i].trim().startsWith('|')
    ) {
      paragraph.push(lines[i++]);
    }
    if (!paragraph.length) {
      paragraph.push(lines[i++]);
    }
    const k = next();
    blocks.push(
      <p key={k}>
        {paragraph.flatMap((text, n) => (n ? [<br key={`br${n}`} />, ...inline(text, `${k}-${n}`)] : inline(text, `${k}-${n}`)))}
      </p>,
    );
  }
  return <div className={'md' + (className ? ' ' + className : '')}>{blocks}</div>;
}
