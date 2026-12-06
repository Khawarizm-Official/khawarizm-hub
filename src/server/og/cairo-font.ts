import { readFile } from 'node:fs/promises';

let cachedFont: Buffer | undefined;

/** The Cairo ExtraBold font file that OG images are drawn with (read once per instance). */
export async function loadCairoFont(): Promise<Buffer> {
  if (!cachedFont) {
    cachedFont = await readFile(
      new URL('../../assets/fonts/cairo-arabic-800.woff', import.meta.url),
    );
  }
  return cachedFont;
}
