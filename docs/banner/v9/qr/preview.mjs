// Shows each sample in its place on the landscape poster: node preview.mjs <out folder>
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { render } from '../../v6/render.mjs';
import { landscape } from '../landscape.mjs';
import { collage, logoEyes, portrait, shapes } from './art.mjs';
import { bustHue, bustTone } from './samples.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), tone = await bustTone(), out = process.argv[2];
const img = (f) => (s) => `<img src="data:image/png;base64,${readFileSync(path.join(here, 'samples', f)).toString('base64')}" style="display:block;width:${s}px;height:${s}px">`;
const eyes = logoEyes(), all = { 1: img('mosaic.png'), 2: shapes, 3: (s) => portrait(s, tone, bustHue, undefined, eyes), 4: (s) => collage(s, eyes) };
await render(Object.entries(all).map(([k, qr]) => ({ html: landscape(0, qr), w: 3456, h: 2304, png: `${out}/place-${k}.png`, scale: 1 })));
