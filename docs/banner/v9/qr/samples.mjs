// Renders the QR artworks as 1200 px samples: node samples.mjs [out folder=samples]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collage, current, logoEyes, portrait, shapes } from './art.mjs';
const sharp = createRequire('C:/THE ALT/package.json')('sharp');
const here = path.dirname(fileURLToPath(import.meta.url)), out = process.argv[2] ?? path.join(here, 'samples');
mkdirSync(out, { recursive: true });

/** Darkness of the plaster bust (docs/video/film/public/ai/bust.png), placed over the code's 33 x 33 modules. */
export async function bustTone() {
  const n = 330, h = 356, w = Math.round(h * 0.75), left = 40, top = -14;
  const { data } = await sharp(path.join(here, '../../../video/film/public/ai/bust.png')).resize(w, h).raw().ensureAlpha().toBuffer({ resolveWithObject: true });
  return (x, y) => {
    const X = Math.round(x * 10 - left), Y = Math.round(y * 10 - top); if (X < 0 || Y < 0 || X >= w || Y >= h) return 0;
    const i = (Y * w + X) * 4, a = data[i + 3] / 255; if (a < 0.4) return 0;
    const l = (0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2]) / 255;
    return Math.min(1, Math.max(0.16, (0.93 - l) * 2.1));
  };
}
const mix = (a, b, p) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * p)).join(',')})`;
/** ALTER's blue at the top left, easing into navy at the bottom right. */
export const bustHue = (x, y) => { const p = Math.min(1, Math.max(0, (x + y - 14) / 38)); return mix([47, 91, 234], [11, 29, 92], p * p * (3 - 2 * p)); };
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const tone = await bustTone();
  const eyes = logoEyes(), over = `<svg xmlns="http://www.w3.org/2000/svg" width="2280" height="2280" viewBox="-2.5 -2.5 38 38">${eyes}</svg>`;
  await sharp(path.join(out, 'mosaic-tiles.png')).composite([{ input: Buffer.from(over) }]).png().toFile(path.join(out, 'mosaic.png'));
  const all = { shapes: shapes(1200), 'portrait-logos': portrait(1200, tone, bustHue, undefined, eyes), 'collage-logos': collage(1200, eyes), collage: collage(1200), portrait: portrait(1200, tone, bustHue), ink: current(1200) };
  await Promise.all(Object.entries(all).map(([k, s]) => sharp(Buffer.from(s)).png().toFile(path.join(out, `${k}.png`))));
}
