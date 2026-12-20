#!/usr/bin/env node
// The exhibition banner for The ALT Ecosystem: 2 x 3 ft (24 x 36 in), portrait.
//
//   node docs/banner/make-banner.mjs [--base https://your.site]
//
// Writes, next to this file:
//   banner.svg          the artwork, editable: drag it into Figma (fonts: Bricolage Grotesque, Figtree)
//   banner.html         the same artwork with its fonts, for printing to PDF (see README.md)
//   banner-bleed.svg    with 0.5 in of bleed on every side, for printers that ask for it
//
//   figma-kit/         the pieces for designing it by hand or with a Figma agent (see figma-agent-brief.md):
//                       the QR code, ALT's and the platforms' logos, the tech logos and the COMSATS seal
//
// Units: 1 = 0.01 in, so the page is 2400 x 3600. One QR code, 7.6 in (19.3 cm) square on plain white, opens the
// project showcase (/project), which holds the team's CVs, the video, the poster and the live apps; what it shows is
// changed in the Command Centre (09 Showcase) without reprinting.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import QRCode from 'qrcode';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const BASE = arg('base', 'https://52-65-3-39.sslip.io').replace(/\/$/, '');

const [C_ALT, C_ALTER, C_ALTAR, C_ALTERA, C_CHAIN] = ['#5B86F0', '#7FA2FF', '#3DDC84', '#FF8A4C', '#A98BFF'];

/** What the code opens, and what a visitor finds there. */
const TARGET = `${BASE}/project`;
const INSIDE = [
  ['The team’s CVs', C_ALTER],
  ['The 3-minute project film', C_ALTERA],
  ['The poster', C_ALTAR],
  ['Live apps: ALTAR on the web, ALTER and ALTERA on Android', C_CHAIN],
  ['The source code on GitHub', C_ALT],
];
const TEAM = 'M. Soban  ·  M. Tayyab  ·  Wamiq Ejaz';
const SUPERVISOR = 'Supervised by Sir Muzaffar Iqbal';

// Colours: the "journey" theme of the /project page and the logo pack's platform colours.
const C = {
  ink: '#06070B',
  surface: '#0E111B',
  line: '#232940',
  text: '#EEF1F8',
  text2: '#A9B0C4',
  text3: '#737B92',
  alt: '#5B86F0',
  alter: '#2152D9',
  alterHi: '#7FA2FF',
  altar: '#128A50',
  altarHi: '#3DDC84',
  altera: '#E8601A',
  alteraHi: '#FF8A4C',
  chain: '#A98BFF',
  paper: '#FFFFFF',
  paperInk: '#0D1530',
};
const DISPLAY = "'Bricolage Grotesque', 'Figtree', Arial, sans-serif";
const BODY = "'Figtree', Arial, sans-serif";

/** Splits text into lines of at most `max` characters (SVG text does not wrap, and Figma reads tspans). */
function wrap(text, max) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const last = lines[lines.length - 1];
    if (last && (last + ' ' + word).length > max) lines.push(word);
    else lines[lines.length - 1] = last ? `${last} ${word}` : word;
  }
  return lines;
}
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// ---------------------------------------------------------------- pieces

const A = (stroke = C.text) => `<path d="M32 71 L50 31 L68 71" fill="none" stroke="${stroke}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`;
const LOGO = {
  alt: `<path d="M50 7 L87 28.5 L87 71.5 L50 93 L13 71.5 L13 28.5 Z" fill="none" stroke="${C.text}" stroke-width="7" stroke-linejoin="round"/>${A()}<circle cx="50" cy="62" r="5.5" fill="${C.alt}"/>`,
  alter: `<rect x="11" y="11" width="78" height="78" rx="24" fill="none" stroke="${C.alterHi}" stroke-width="7"/>${A()}<path d="M50 54.5 Q51.1 59.9 56.5 61 Q51.1 62.1 50 67.5 Q48.9 62.1 43.5 61 Q48.9 59.9 50 54.5 Z" fill="${C.text}"/>`,
  altar: `<circle cx="50" cy="50" r="42" fill="none" stroke="${C.altarHi}" stroke-width="7"/><circle cx="50" cy="50" r="35" fill="none" stroke="${C.altarHi}" stroke-width="2"/>${A()}<path d="M50 55 L56 62 L50 69 L44 62 Z" fill="${C.text}"/>`,
  altera: `<path d="M20.56 34 A34 34 0 0 0 20.56 68 M79.44 34 A34 34 0 0 1 79.44 68" fill="none" stroke="${C.alteraHi}" stroke-width="7" stroke-linecap="round"/><path d="M13.96 25.75 A44 44 0 0 0 13.96 76.25 M86.04 25.75 A44 44 0 0 1 86.04 76.25" fill="none" stroke="${C.alteraHi}" stroke-width="5.5" stroke-linecap="round"/>${A()}<circle cx="44.5" cy="64" r="2.6" fill="${C.text}"/><circle cx="50" cy="64" r="2.6" fill="${C.text}"/><circle cx="55.5" cy="64" r="2.6" fill="${C.text}"/>`,
};
const logo = (kind, x, y, size) => `<g transform="translate(${x} ${y}) scale(${size / 100})">${LOGO[kind]}</g>`;

function qr(value, x, y, size, quiet = 0) {
  const { modules } = QRCode.create(value, { errorCorrectionLevel: 'Q' });
  const n = modules.size;
  // On the banner the white band around the code is its quiet zone, so `size` is the code itself. A code that
  // stands alone (the Figma kit's) keeps its own 4-module white margin.
  const cell = size / (n + 2 * quiet);
  let d = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (modules.get(r, c)) d += `M${(x + (c + quiet) * cell).toFixed(2)} ${(y + (r + quiet) * cell).toFixed(2)}h${cell.toFixed(2)}v${cell.toFixed(2)}h-${cell.toFixed(2)}z`;
    }
  }
  return `<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="${C.paper}"/><path d="${d}" fill="${C.paperInk}" shape-rendering="crispEdges"/>`;
}

async function techLogos() {
  const { TECH } = await import(pathToFileURL(path.join(root, 'apps/altar-web/src/app/project/tech.js')).href);
  const pick = ['Flutter', 'Next.js', 'Node.js', 'TypeScript', 'PostgreSQL', 'three.js', 'Solidity', 'OpenZeppelin', 'Polygon', 'IPFS', 'Python', 'FastAPI', 'PyTorch', 'Hugging Face', 'ONNX Runtime', 'Gemini'];
  const all = TECH.flatMap((g) => g.items);
  return pick.map((name) => all.find((t) => t.name === name)).filter(Boolean);
}

// ---------------------------------------------------------------- the page

async function banner({ bleed = 0 }) {
  const W = 2400;
  const H = 3600;
  const M = 130; // margin
  const comsats = readFileSync(path.join(here, 'comsats.png')).toString('base64');
  const tech = await techLogos();
  const out = [];
  const add = (s) => out.push(s);

  add(`<defs>
  <radialGradient id="glowAlt" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${C.alt}" stop-opacity="0.55"/><stop offset="1" stop-color="${C.alt}" stop-opacity="0"/></radialGradient>
  <radialGradient id="glowAlter" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${C.alterHi}" stop-opacity="0.5"/><stop offset="1" stop-color="${C.alterHi}" stop-opacity="0"/></radialGradient>
  <radialGradient id="glowAltar" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${C.altarHi}" stop-opacity="0.45"/><stop offset="1" stop-color="${C.altarHi}" stop-opacity="0"/></radialGradient>
  <radialGradient id="glowAltera" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${C.alteraHi}" stop-opacity="0.45"/><stop offset="1" stop-color="${C.alteraHi}" stop-opacity="0"/></radialGradient>
  <radialGradient id="ballAlter" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#7FA2FF"/><stop offset="0.55" stop-color="${C.alter}"/><stop offset="1" stop-color="#0E2A86"/></radialGradient>
  <radialGradient id="ballAltar" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#5BE89E"/><stop offset="0.55" stop-color="${C.altar}"/><stop offset="1" stop-color="#06452A"/></radialGradient>
  <radialGradient id="ballAltera" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#FFB083"/><stop offset="0.55" stop-color="${C.altera}"/><stop offset="1" stop-color="#7A2C05"/></radialGradient>
  <linearGradient id="rail" x1="0" x2="1"><stop offset="0" stop-color="${C.alterHi}"/><stop offset="0.5" stop-color="${C.chain}"/><stop offset="1" stop-color="${C.altarHi}"/></linearGradient>
  <linearGradient id="fadeDown" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.ink}" stop-opacity="0"/><stop offset="1" stop-color="${C.ink}"/></linearGradient>
  <clipPath id="seal"><circle cx="${M + 85}" cy="${M + 85}" r="85"/></clipPath>
</defs>`);

  // Background (dark), with soft glows of the platforms' colours.
  add(`<rect x="${-bleed}" y="${-bleed}" width="${W + 2 * bleed}" height="${H + 2 * bleed}" fill="${C.ink}"/>`);
  add(`<circle cx="1850" cy="1150" r="850" fill="url(#glowAlter)" opacity="0.5"/><circle cx="450" cy="1500" r="650" fill="url(#glowAltera)" opacity="0.3"/><circle cx="2000" cy="1800" r="600" fill="url(#glowAltar)" opacity="0.3"/>`);

  // Dust: a fixed scatter of dots in the four colours.
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const dots = [];
  for (let i = 0; i < 240; i++) {
    const x = rand() * W;
    const y = 40 + rand() * 1740;
    const r = 1.5 + rand() * 3.2;
    const col = [C.alt, C.altarHi, C.alteraHi, C.text, C.text][i % 5];
    dots.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${col}" opacity="${(0.25 + rand() * 0.5).toFixed(2)}"/>`);
  }
  add(`<g>${dots.join('')}</g>`);

  // Header: the university, and ALT's mark.
  add(`<circle cx="${M + 85}" cy="${M + 85}" r="88" fill="${C.paper}"/><image href="data:image/png;base64,${comsats}" x="${M}" y="${M}" width="170" height="170" clip-path="url(#seal)" preserveAspectRatio="xMidYMid slice"/>`);
  add(`<text x="${M + 210}" y="${M + 78}" font-family="${BODY}" font-size="54" font-weight="700" fill="${C.text}">COMSATS University Islamabad</text>`);
  add(`<text x="${M + 210}" y="${M + 142}" font-family="${BODY}" font-size="42" font-weight="500" fill="${C.text2}">Final Year Project  ·  2026</text>`);
  add(logo('alt', W - M - 170, M, 170));

  // Title and the one-line idea.
  add(`<text font-family="${DISPLAY}" font-weight="800" fill="${C.text}" letter-spacing="-10" font-size="262"><tspan x="${M - 8}" y="560">The ALT</tspan><tspan x="${M - 8}" y="800">Ecosystem</tspan></text>`);
  add(`<text font-family="${BODY}" font-size="58" font-weight="500" fill="${C.text2}"><tspan x="${M}" y="915">A personal AI that sounds like you, owns a verifiable</tspan><tspan x="${M}" y="992">identity on a blockchain, and lives across three platforms.</tspan></text>`);

  // The orbit: ALT at the centre, the three platforms around it, joined by streams.
  const cx = 1200;
  const cy = 1380;
  add(`<g fill="none" stroke-width="3">
  <ellipse cx="${cx}" cy="${cy}" rx="660" ry="190" stroke="${C.alterHi}" transform="rotate(-6 ${cx} ${cy})" stroke-opacity="0.35"/>
  <ellipse cx="${cx}" cy="${cy}" rx="880" ry="260" stroke="${C.altarHi}" transform="rotate(5 ${cx} ${cy})" stroke-opacity="0.28"/>
  <ellipse cx="${cx}" cy="${cy}" rx="1060" ry="330" stroke="${C.alteraHi}" transform="rotate(-2 ${cx} ${cy})" stroke-opacity="0.25"/>
</g>`);
  add(`<circle cx="${cx}" cy="${cy}" r="330" fill="url(#glowAlt)"/>`);
  const worlds = [
    { kind: 'alter', name: 'ALTER', x: 560, y: 1330, r: 105, ball: 'ballAlter', glow: 'glowAlter', hi: C.alterHi, line: 'Create, train and talk to your AI', side: 'below' },
    { kind: 'altar', name: 'ALTAR', x: 1850, y: 1350, r: 112, ball: 'ballAltar', glow: 'glowAltar', hi: C.altarHi, line: 'Own, rent or subscribe to an AI', side: 'below' },
    { kind: 'altera', name: 'ALTERA', x: 1180, y: 1665, r: 98, ball: 'ballAltera', glow: 'glowAltera', hi: C.alteraHi, line: 'Where people and verified AIs meet', side: 'right' },
  ];
  for (const w of worlds) {
    const bend = w.side === 'right' ? 0 : -160;
    add(`<path d="M${cx} ${cy} Q ${(cx + w.x) / 2 + (w.side === 'right' ? -220 : 0)} ${Math.min(cy, w.y) + bend} ${w.x} ${w.y}" fill="none" stroke="${w.hi}" stroke-width="6" stroke-dasharray="4 22" stroke-linecap="round" opacity="0.85"/>`);
  }
  // ALT Core: the hexagon, its name above it.
  add(`<g transform="translate(${cx - 150} ${cy - 150}) scale(3)"><path d="M50 7 L87 28.5 L87 71.5 L50 93 L13 71.5 L13 28.5 Z" fill="${C.surface}" stroke="${C.text}" stroke-width="5" stroke-linejoin="round"/>${A()}<circle cx="50" cy="62" r="5.5" fill="${C.alt}"/></g>`);
  add(`<text x="${cx}" y="${cy - 215}" text-anchor="middle" font-family="${DISPLAY}" font-size="66" font-weight="800" fill="${C.text}">ALT Core</text>`);
  add(`<text x="${cx}" y="${cy - 168}" text-anchor="middle" font-family="${BODY}" font-size="36" fill="${C.text2}">One account. One AI identity. Everywhere.</text>`);
  for (const w of worlds) {
    add(`<circle cx="${w.x}" cy="${w.y}" r="${w.r * 2.3}" fill="url(#${w.glow})"/>`);
    add(`<circle cx="${w.x}" cy="${w.y}" r="${w.r}" fill="url(#${w.ball})"/>`);
    add(`<ellipse cx="${w.x - w.r * 0.35}" cy="${w.y - w.r * 0.45}" rx="${w.r * 0.32}" ry="${w.r * 0.18}" fill="#FFFFFF" opacity="0.35" transform="rotate(-30 ${w.x - w.r * 0.35} ${w.y - w.r * 0.45})"/>`);
    add(logo(w.kind, w.x - w.r * 0.62, w.y - w.r * 0.62, w.r * 1.24));
    const right = w.side === 'right';
    const lx = right ? w.x + w.r + 50 : w.x;
    const ty = right ? w.y - 4 : w.y + w.r + 86;
    const la = right ? 'start' : 'middle';
    add(`<text x="${lx}" y="${ty}" text-anchor="${la}" font-family="${DISPLAY}" font-size="72" font-weight="800" fill="${w.hi}">${w.name}</text>`);
    add(`<text x="${lx}" y="${ty + 54}" text-anchor="${la}" font-family="${BODY}" font-size="36" font-weight="500" fill="${C.text2}">${esc(w.line)}</text>`);
  }

  // Three facts.
  const facts = [
    { k: 'On-chain identity', v: 'Every AI gets an AI Identity Token (ERC-721) on Polygon; ownership follows the token.', c: C.chain },
    { k: 'Personal, by consent', v: 'Learns its owner’s style only from what they add, with a personal adapter (QLoRA) per AI.', c: C.alterHi },
    { k: 'Measured ML', v: 'Moderation in English and Roman Urdu (F1 0.889), semantic search, style match, anomaly alerts.', c: C.altarHi },
  ];
  const fy = 1815;
  const fw = (W - 2 * M - 2 * 40) / 3;
  facts.forEach((f, i) => {
    const x = M + i * (fw + 40);
    add(`<rect x="${x}" y="${fy}" width="${fw}" height="250" rx="30" fill="${C.surface}" stroke="${C.line}" stroke-width="3"/>`);
    add(`<rect x="${x + 36}" y="${fy + 38}" width="54" height="8" rx="4" fill="${f.c}"/>`);
    add(`<text x="${x + 36}" y="${fy + 104}" font-family="${DISPLAY}" font-size="46" font-weight="800" fill="${C.text}">${esc(f.k)}</text>`);
    add(`<text font-family="${BODY}" font-size="30" fill="${C.text2}">${wrap(f.v, 38).map((l, n) => `<tspan x="${x + 36}" y="${fy + 156 + n * 40}">${esc(l)}</tspan>`).join('')}</text>`);
  });

  // Built with: the top and unique tools.
  const ty0 = 2140;
  add(`<text x="${M}" y="${ty0}" font-family="${BODY}" font-size="32" font-weight="700" letter-spacing="6" fill="${C.text3}">BUILT WITH</text>`);
  const per = 8;
  const cellW = (W - 2 * M) / per;
  tech.forEach((t, i) => {
    const col = i % per;
    const row = Math.floor(i / per);
    const x = M + col * cellW;
    const y = ty0 + 34 + row * 140;
    const fill = t.hex ?? C.text;
    add(`<g transform="translate(${x + cellW / 2 - 33} ${y}) scale(2.75)"><path d="${t.d}" fill="${fill}"/></g>`);
    add(`<text x="${x + cellW / 2}" y="${y + 104}" text-anchor="middle" font-family="${BODY}" font-size="26" font-weight="600" fill="${C.text2}">${esc(t.name)}</text>`);
  });

  // The team, then the white band for the codes.
  const band = 2530;
  add(`<line x1="${M}" y1="${band - 110}" x2="${W - M}" y2="${band - 110}" stroke="${C.line}" stroke-width="3"/>`);
  add(`<text x="${M}" y="${band - 42}" font-family="${BODY}" font-size="40" font-weight="700" fill="${C.text}">${esc(TEAM)}</text>`);
  add(`<text x="${W - M}" y="${band - 42}" text-anchor="end" font-family="${BODY}" font-size="38" font-weight="500" fill="${C.text2}">${esc(SUPERVISOR)}</text>`);
  add(`<rect x="${-bleed}" y="${band}" width="${W + 2 * bleed}" height="${H - band + bleed}" fill="${C.paper}"/>`);

  return { W, H, out, band };
}

async function build({ bleed = 0 }) {
  const { W, H, out, band } = await banner({ bleed });
  const M = 130;
  // One large code on the left of the white band; on its right, what it opens.
  const size = 760;
  const x = M;
  const y = band + (H - band - size) / 2;
  const pieces = [...out];
  pieces.push(qr(TARGET, x, y, size));
  const tx = x + size + 110;
  pieces.push(`<text x="${tx}" y="${y + 88}" font-family="${BODY}" font-size="34" font-weight="700" letter-spacing="6" fill="${C.alt}">SCAN ME</text>`);
  pieces.push(`<text x="${tx}" y="${y + 200}" font-family="${DISPLAY}" font-size="104" font-weight="800" letter-spacing="-3" fill="${C.paperInk}">The whole project,</text>`);
  pieces.push(`<text x="${tx}" y="${y + 300}" font-family="${DISPLAY}" font-size="104" font-weight="800" letter-spacing="-3" fill="${C.paperInk}">one code.</text>`);
  let ly = y + 395;
  for (const [line, colour] of INSIDE) {
    const lines = wrap(line, 60);
    pieces.push(`<rect x="${tx}" y="${ly - 26}" width="16" height="16" rx="4" fill="${colour}"/>`);
    pieces.push(`<text font-family="${BODY}" font-size="38" font-weight="600" fill="${C.paperInk}">${lines.map((l, n) => `<tspan x="${tx + 40}" y="${ly + n * 48}">${esc(l)}</tspan>`).join('')}</text>`);
    ly += lines.length * 48 + 18;
  }
  pieces.push(`<text x="${tx}" y="${Math.max(ly + 30, y + size - 6)}" font-family="${BODY}" font-size="38" font-weight="700" fill="${C.alt}">${esc(TARGET.replace(/^https:\/\//, ''))}</text>`);
  const vb = `${-bleed} ${-bleed} ${W + 2 * bleed} ${H + 2 * bleed}`;
  const inW = (W + 2 * bleed) / 100;
  const inH = (H + 2 * bleed) / 100;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${inW}in" height="${inH}in" viewBox="${vb}">\n<title>The ALT Ecosystem – banner (24 x 36 in)</title>\n${pieces.join('\n')}\n</svg>\n`;
}

const fonts = `<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wdth,wght@12..96,75..100,400..800&family=Figtree:wght@400..800&display=block" rel="stylesheet">`;
function html(svg, bleed) {
  const w = 24 + (2 * bleed) / 100;
  const h = 36 + (2 * bleed) / 100;
  return `<!doctype html><html><head><meta charset="utf-8"><title>The ALT Ecosystem banner</title>${fonts}<style>@page{size:${w}in ${h}in;margin:0}html,body{margin:0;background:#06070b}svg{display:block;width:${w}in;height:${h}in}text{font-variation-settings:"wdth" 80}</style></head><body>${svg}</body></html>`;
}

const plain = await build({ bleed: 0 });
const bled = await build({ bleed: 50 });
writeFileSync(path.join(here, 'banner.svg'), plain);
writeFileSync(path.join(here, 'banner-bleed.svg'), bled);
writeFileSync(path.join(here, 'banner.html'), html(plain, 0));
writeFileSync(path.join(here, 'banner-bleed.html'), html(bled, 50));
// The Figma kit: the pieces on their own, to design with.
const kit = path.join(here, 'figma-kit');
mkdirSync(path.join(kit, 'tech'), { recursive: true });
const svgFile = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>\n`;
writeFileSync(path.join(kit, 'qr-project.svg'), svgFile(1000, 1000, qr(TARGET, 0, 0, 1000, 4)));
for (const kind of Object.keys(LOGO)) writeFileSync(path.join(kit, `logo-${kind}.svg`), svgFile(100, 100, LOGO[kind]));
const { TECH } = await import(pathToFileURL(path.join(root, 'apps/altar-web/src/app/project/tech.js')).href);
const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
for (const t of TECH.flatMap((g) => g.items)) {
  const body = t.d
    ? `<path d="${t.d}" fill="${t.hex ?? C.text}"/>`
    : `<rect x="1" y="1" width="22" height="22" rx="6" fill="${t.hex}" fill-opacity="0.2" stroke="${t.hex}"/><text x="12" y="15.5" text-anchor="middle" font-family="Arial, sans-serif" font-size="${t.mark.length > 2 ? 7.5 : 9.5}" font-weight="800" fill="${t.hex}">${esc(t.mark)}</text>`;
  writeFileSync(path.join(kit, 'tech', `${slug(t.name)}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24">${body}</svg>\n`);
}
copyFileSync(path.join(here, 'comsats.png'), path.join(kit, 'comsats.png'));

console.log(`banner written; its code opens ${TARGET}`);
