// The poster's QR code as art: vector designs drawn straight from the real matrix (../../v6/qr-matrix.json, error
// correction H), so they print sharp at any size. Each returns an SVG of `size` px on its own light ground.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const { rows } = JSON.parse(readFileSync(path.join(here, '../../v6/qr-matrix.json'), 'utf8'));
const N = rows.length, INK = '#0D1017', NAVY = '#0B1D5C', BLUE = '#2F5BEA', PAPER = '#F7F6F2';
const on = (r, c) => r >= 0 && c >= 0 && r < N && c < N && rows[r][c] === '1';
const eye = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= N - 7) || (r >= N - 7 && c < 7);
const EYES = [[0, 0], [0, N - 7], [N - 7, 0]];
/** A steady pseudo-random number 0..1 for a name, so a design draws the same every time. */
const rnd = (s) => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const svg = (size, view, body, bg = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${view}" style="display:block">${bg}${body}</svg>`;
const f = (x) => +x.toFixed(3);

/** Dark modules as one shape whose corners are rounded and whose touching modules flow together. */
const liquid = (skip, R = 0.5, k = 0.34) => {
  let d = '';
  const is = (r, c) => on(r, c) && !skip(r, c);
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const t = is(r - 1, c), b = is(r + 1, c), l = is(r, c - 1), g = is(r, c + 1);
    if (is(r, c)) {
      const tl = t || l ? 0 : R, tr = t || g ? 0 : R, br = b || g ? 0 : R, bl = b || l ? 0 : R;
      d += `M${c + tl} ${r}H${c + 1 - tr}${tr ? `A${tr} ${tr} 0 0 1 ${c + 1} ${r + tr}` : ''}V${r + 1 - br}${br ? `A${br} ${br} 0 0 1 ${c + 1 - br} ${r + 1}` : ''}H${c + bl}${bl ? `A${bl} ${bl} 0 0 1 ${c} ${r + 1 - bl}` : ''}V${r + tl}${tl ? `A${tl} ${tl} 0 0 1 ${c + tl} ${r}` : ''}Z`;
    } else { // fillets in the inner corners
      if (t && l && is(r - 1, c - 1)) d += `M${c} ${r}H${c + k}A${k} ${k} 0 0 0 ${c} ${r + k}Z`;
      if (t && g && is(r - 1, c + 1)) d += `M${c + 1} ${r}V${r + k}A${k} ${k} 0 0 0 ${c + 1 - k} ${r}Z`;
      if (b && l && is(r + 1, c - 1)) d += `M${c} ${r + 1}V${r + 1 - k}A${k} ${k} 0 0 0 ${c + k} ${r + 1}Z`;
      if (b && g && is(r + 1, c + 1)) d += `M${c + 1} ${r + 1}H${c + 1 - k}A${k} ${k} 0 0 0 ${c + 1} ${r + 1 - k}Z`;
    }
  }
  return d;
};
const ring = (r, c, frame, core, rx = 2.1) => `<rect x="${c + 0.5}" y="${r + 0.5}" width="6" height="6" rx="${rx}" fill="none" stroke="${frame}" stroke-width="1"/><rect x="${c + 2}" y="${r + 2}" width="3" height="3" rx="${rx * 0.5}" fill="${core}"/>`;

/** 1. The collage: ALTAR's cut-out shapes (blobs, rings, suns) show through the code, dark on the modules, pale behind. */
export const collage = (size, eyes = null) => {
  const shapes = (P) => `<rect x="-3" y="-3" width="${N + 6}" height="${N + 6}" fill="${P.base}"/>
    <path d="M-3 -3H15C19 3 17 9 11 12C5 15 1 11 -3 14Z" fill="${P.blue}"/>
    <path d="M36 -3V15C30 18 25 15 22 10C19 5 21 0 20 -3Z" fill="${P.green}"/>
    <path d="M-3 36V21C3 17 10 19 13 24C16 29 13 33 14 36Z" fill="${P.pink}"/>
    <path d="M36 36H17C16 31 19 26 24 24C29 22 32 19 36 20Z" fill="${P.violet}"/>
    <circle cx="16.5" cy="17" r="6.6" fill="${P.orange}"/><path d="M16.5 10.4A6.6 6.6 0 0 1 16.5 23.6Z" fill="${P.blue}"/>
    ${[2.2, 3.6, 5].map((r) => `<circle cx="27" cy="29" r="${r}" fill="none" stroke="${P.base}" stroke-width=".55"/>`).join('')}
    ${[0, 1, 2, 3].map((i) => `<path d="M${22 + i * 2} 14L${27 + i * 2} 8" stroke="${P.base}" stroke-width=".7" stroke-linecap="round"/>`).join('')}`;
  const D = { base: INK, blue: '#2348C7', green: '#0C6B3C', pink: '#B3245C', violet: '#5233C4', orange: '#A8420F' }, L = { base: '#FBFAF7', blue: '#E3E9FD', green: '#DDF3E6', pink: '#FCE4EC', violet: '#EAE5FD', orange: '#FDE9DC' };
  return svg(size, `-2.5 -2.5 ${N + 5} ${N + 5}`, `<defs><clipPath id="cm"><path d="${liquid(eyes ? eye : () => false, 0.32, 0.2)}"/></clipPath></defs><rect x="-2.5" y="-2.5" width="${N + 5}" height="${N + 5}" fill="#FBFAF7"/><g clip-path="inset(0)"><svg x="0" y="0" width="${N}" height="${N}" viewBox="0 0 ${N} ${N}">${shapes(L)}</svg></g><g clip-path="url(#cm)">${shapes(D)}</g>${eyes ?? ''}`);
};

/** 2. The portrait: a picture as a halftone. Every module keeps its true colour in the middle; around it the picture's
 *  own dots show (3 x 3 to a module). `tone(x, y)` gives darkness 0..1, `hue(x, y)` a dark colour. */
export const portrait = (size, tone, hue, [light, dark, core] = [0.135, 0.205, 0.42], eyes = null) => {
  let d = '';
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    if (eye(r, c)) continue;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const x = c + (j + 0.5) / 3, y = r + (i + 0.5) / 3;
      if (i === 1 && j === 1) { if (on(r, c)) d += `<circle cx="${f(x)}" cy="${f(y)}" r="${tone(x, y) ? core : 0.42}" fill="${hue(x, y)}"/>`; continue; }
      const t = tone(x, y), q = Math.min(on(r, c) ? dark : light, 0.235 * Math.sqrt(t)); // lighter on light modules
      if (q > 0.045) d += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(q)}" fill="${hue(x, y)}"/>`;
    }
  }
  return svg(size, `-2.5 -2.5 ${N + 5} ${N + 5}`, d + (eyes ?? EYES.map(([r, c]) => ring(r, c, NAVY, BLUE)).join('')), `<rect x="-2.5" y="-2.5" width="${N + 5}" height="${N + 5}" fill="#fff"/>`);
};

/** 3. The current: touching modules flow into one another like ink, blue into violet into pink. */
export const current = (size) => svg(size, `-2.5 -2.5 ${N + 5} ${N + 5}`, `<defs><linearGradient id="cu" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${N}" y2="${N}"><stop offset="0" stop-color="#12309E"/><stop offset=".38" stop-color="${BLUE}"/><stop offset=".68" stop-color="#6A3FE0"/><stop offset="1" stop-color="#C42A68"/></linearGradient></defs>
  <path d="${liquid(eye)}" fill="url(#cu)"/>${[['#12309E', BLUE], ['#4A45E0', '#6A3FE0'], ['#4A45E0', '#C42A68']].map(([a, b], i) => ring(...EYES[i], a, b, 2.6)).join('')}`, `<rect x="-2.5" y="-2.5" width="${N + 5}" height="${N + 5}" fill="#fff"/>`);

// ── The corners as the three app logos ──────────────────────────────────────────────────────────────────────────────
// A scanner looks for dark ring, light gap, dark centre (1:1:3:1:1 modules). Each logo's own outline is the ring, one
// module thick, and its A stands in the centre: ALTER's rounded square, ALTAR's circle, ALTERA's broadcast waves.
export const APP = { alter: '#2348D6', altar: '#0B7A41', altera: '#CF2A66' };
const glyph = { alter: 'M50 54.5 Q51.1 59.9 56.5 61 Q51.1 62.1 50 67.5 Q48.9 62.1 43.5 61 Q48.9 59.9 50 54.5 Z', altar: 'M50 55 L56 62 L50 69 L44 62 Z', altera: 'M41.9 64a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0-5.2 0M47.4 64a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0-5.2 0M52.9 64a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0-5.2 0' };
const arc = (R, a, b) => { const p = (t) => `${f(3.5 + R * Math.cos((t * Math.PI) / 180))} ${f(3.5 + R * Math.sin((t * Math.PI) / 180))}`; return `M${p(a)}A${R} ${R} 0 0 1 ${p(b)}`; };
const RING = {
  alter: (c) => `<rect x=".5" y=".5" width="6" height="6" rx="1.95" fill="none" stroke="${c}"/>`,
  altar: (c) => `<circle cx="3.5" cy="3.5" r="2.94" fill="none" stroke="${c}" stroke-width="1.12"/><circle cx="3.5" cy="3.5" r="2.66" fill="none" stroke="#04381D" stroke-width=".13"/>`,
  // the waves are darker lines in a whole ring: the eye sees "((  ))", a scanner still finds one solid ring
  altera: (c) => `<g fill="none" stroke-linecap="round"><circle cx="3.5" cy="3.5" r="2.94" stroke="${c}" stroke-width="1.12"/>${[0, 180].map((o) => [3.16, 2.72].map((R) => `<path d="${arc(R, o - 46, o + 46)}" stroke="#6B0B32" stroke-width=".2"/>`).join('')).join('')}</g>`,
};
const BADGE = { alter: (c) => `<rect x="1.86" y="1.86" width="3.28" height="3.28" rx="1" fill="${c}"/>`, altar: (c) => `<circle cx="3.5" cy="3.5" r="1.66" fill="${c}"/>`, altera: (c) => `<circle cx="3.5" cy="3.5" r="1.66" fill="${c}"/>` };
/** Nothing inside a dark part may be white, or scanners lose the corner: the A is the app's colour on black, clear to the eye and still dark to them. */
const GLOW = { alter: '#2F5BEA', altar: '#0F8A4B', altera: '#D6336F' };
export const logoEye = (app, r, c, { core = INK, A = GLOW[app], k = 0.053, w = 9.5 } = {}) => `<g transform="translate(${c},${r})">${RING[app](APP[app])}${BADGE[app](core)}<g transform="translate(3.5,${app === 'alter' ? 3.5 : 3.44}) scale(${k}) translate(-50,-51)"><path d="M32 71 L50 31 L68 71" fill="none" stroke="${A}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/><path d="${glyph[app]}" fill="${A}"/></g></g>`;
export const logoEyes = (o) => logoEye('alter', 0, 0, o) + logoEye('altar', 0, N - 7, o) + logoEye('altera', N - 7, 0, o);

/** 6. The mosaic in flat, modern pieces: v3's idea (many shapes fitted together, coloured by region, the mark in the
 *  middle) with ALTAR's vocabulary: suns, quarter rounds, drops, half moons, rings, pills. */
export const shapes = (size) => {
  const mid = N / 2, H = 4.15, out = [], todo = new Set();
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (on(r, c) && !eye(r, c) && Math.hypot(c + 0.5 - mid, r + 0.5 - mid) >= H + 0.55) todo.add(`${r},${c}`);
  const al = N - 9; for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) todo.delete(`${al + i},${al + j}`);
  const colour = (x, y) => { const a = ((Math.atan2(mid - y, x - mid) * 180) / Math.PI + 360 + (rnd(`j${x},${y}`) - 0.5) * 34) % 360, m = a > 90 && a < 200 ? APP.alter : a <= 90 || a > 335 ? APP.altar : a > 290 ? '#5B35CF' : APP.altera; return rnd(`k${x},${y}`) < 0.24 ? INK : m; };
  const cells = [...todo].map((s) => s.split(',').map(Number)).sort((p, q) => rnd(`o${p}`) - rnd(`o${q}`)), has = (r, c) => todo.has(`${r},${c}`), take = (l) => l.forEach(([r, c]) => todo.delete(`${r},${c}`));
  const star = (x, y, R, q, n) => 'M' + Array.from({ length: 2 * n }, (_, i) => { const a = (Math.PI * i) / n, d = i % 2 ? q : R; return `${f(x + d * Math.cos(a))} ${f(y + d * Math.sin(a))}`; }).join('L') + 'Z';
  for (const [r, c] of cells) { // 2 x 2: a sun, a disc with a ring cut in it, a leaf, a quarter round
    const b = [[r, c], [r, c + 1], [r + 1, c], [r + 1, c + 1]]; if (!b.every(([p, q]) => has(p, q)) || rnd(`b${r},${c}`) > 0.86) continue; take(b);
    const near = r + 2 >= al && c + 2 >= al && r <= al + 5 && c <= al + 5; // no disc against the small ring: together they read as a figure
    const x = c + 1, y = r + 1, raw = colour(x, y), col = near && raw === INK ? APP.altar : raw, k = near ? 2 : Math.floor(rnd(`s${r},${c}`) * 4);
    out.push(k === 0 ? `<path d="${star(x, y, 1.26, 1, 10)}" fill="${col}"/>` : k === 1 ? `<circle cx="${x}" cy="${y}" r="1.08" fill="${col}"/><circle cx="${x}" cy="${y}" r=".2" fill="#fff" fill-opacity=".9"/>` : k === 2 ? `<path d="M${x - 1} ${y - 1}H${x}A1 1 0 0 1 ${x + 1} ${y}V${y + 1}H${x}A1 1 0 0 1 ${x - 1} ${y}Z" fill="${col}"/>` : `<path d="M${x + 1} ${y - 1}V${y + 1}H${x - 1}V${y + 0.75}A1.75 1.75 0 0 1 ${x + 0.75} ${y - 1}Z" fill="${col}"/>`);
  }
  for (const [r, c] of cells) for (const [dr, dc] of rnd(`d${r},${c}`) < 0.5 ? [[0, 1], [1, 0]] : [[1, 0], [0, 1]]) { // runs: pills, some with one square end
    let n = 0; while (n < 4 && has(r + dr * n, c + dc * n)) n++;
    if (n < 2 || rnd(`r${r},${c}`) > 0.82) continue; take(Array.from({ length: n }, (_, i) => [r + dr * i, c + dc * i]));
    const w = dc ? n - 0.03 : 0.97, h = dc ? 0.97 : n - 0.03, col = colour(c + (dc * n) / 2, r + (dr * n) / 2), x = c + 0.015, y = r + 0.015, sq = rnd(`q${r},${c}`) < 0.35;
    out.push(`<rect x="${x}" y="${y}" width="${f(w)}" height="${f(h)}" rx=".42" fill="${col}"/>` + (sq ? `<rect x="${x}" y="${y}" width=".6" height=".6" rx=".06" fill="${col}"/>` : '')); break;
  }
  for (const s of todo) { // single modules
    const [r, c] = s.split(',').map(Number), x = c + 0.5, y = r + 0.5, col = colour(x, y), k = Math.floor(rnd(`t${s}`) * 5);
    out.push(k === 0 ? `<circle cx="${x}" cy="${y}" r=".54" fill="${col}"/>` : k === 1 ? `<path d="${star(x, y, 0.68, 0.54, 8)}" fill="${col}"/>` : k === 2 ? `<path d="M${c} ${r}H${x}A.5 .5 0 0 1 ${c + 1} ${y}V${r + 1}H${x}A.5 .5 0 0 1 ${c} ${y}Z" fill="${col}"/>` : k === 3 ? `<path d="M${c + 1} ${r}H${x}A.5 .5 0 0 0 ${c} ${y}V${r + 1}H${x}A.5 .5 0 0 0 ${c + 1} ${y}Z" fill="${col}"/>` : `<rect x="${c + 0.01}" y="${r + 0.01}" width=".98" height=".98" rx=".2" fill="${col}"/>`);
  }
  out.push(`<rect x="${al + 0.5}" y="${al + 0.5}" width="4" height="4" rx="1.1" fill="none" stroke="${INK}"/><circle cx="${al + 2.5}" cy="${al + 2.5}" r=".56" fill="${APP.altera}"/>`);
  return svg(size, `-2.5 -2.5 ${N + 5} ${N + 5}`, out.join('') + logoEyes() + altMark(mid, H), `<rect x="-2.5" y="-2.5" width="${N + 5}" height="${N + 5}" fill="#fff"/>`);
};
/** The ALT mark, a solid hexagon with the mark in white. */
const altMark = (mid, R) => `<path d="M${[0, 1, 2, 3, 4, 5].map((i) => `${f(mid + (R - 0.35) * Math.cos(Math.PI / 6 + (i * Math.PI) / 3))} ${f(mid + (R - 0.35) * Math.sin(Math.PI / 6 + (i * Math.PI) / 3))}`).join('L')}Z" fill="${INK}" stroke="${INK}" stroke-width=".7" stroke-linejoin="round"/><g transform="translate(${mid},${mid}) scale(.069) translate(-50,-50)"><path d="M50 7 L87 28.5 L87 71.5 L50 93 L13 71.5 L13 28.5 Z" fill="none" stroke="#fff" stroke-width="5.5" stroke-linejoin="round"/><path d="M32 71 L50 31 L68 71" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="50" cy="62" r="5.5" fill="#5B82F5"/></g>`;
