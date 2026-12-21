#!/usr/bin/env node
// Poster v9: v6 rebuilt as a portrait (24 x 36 in). v6's palette, Figtree, hexagon mark and dot QR code, on a strict
// grid: devices stand straight and hide nothing, each app's caption sits under its own device, then four steps told
// with real pieces of the apps. ALTAR is the Original design; no chat screens.
//   node poster.mjs [out folder=.]   poster-24x36.pdf, poster-24x36-bleed.pdf, poster-preview.png, poster-full.png
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { render } from '../v6/render.mjs';

export const here = path.dirname(fileURLToPath(import.meta.url)), kit = path.join(here, '../figma-kit'), pub = path.join(here, '../../video/film/public');
const W = 2304, H = 3456, M = 140, IN = W - 2 * M; // CSS px, 96 to the inch
export const INK = '#0D1017', INK2 = '#4A5162', PAPER = '#F7F6F2';
export const C = { alter: '#2F5BEA', identity: '#7357F0', altar: '#139A57', altera: '#E0457B' };
export const uri = (file) => `data:image/${file.endsWith('.png') ? 'png' : file.endsWith('.svg') ? 'svg+xml' : 'jpeg'};base64,${readFileSync(file).toString('base64')}`;
const shot = (f) => uri(path.join(pub, f));
const LIFT = 'box-shadow:0 60px 90px -44px rgba(13,16,23,.55),0 16px 34px -18px rgba(13,16,23,.3)';

/** Region [x0, y0, x1, y1] of a capture, drawn w px wide. */
const crop = (file, [iw, ih], [x0, y0, x1, y1], w, style = '') => { const k = w / (x1 - x0); return `<div style="position:relative;width:${w}px;height:${(y1 - y0) * k}px;overflow:hidden;${style}"><img src="${shot(file)}" style="position:absolute;width:${iw * k}px;height:${ih * k}px;left:${-x0 * k}px;top:${-y0 * k}px"></div>`; };

export const phone = ({ file, w, x, y }) => {
  const bez = w * 0.03, sw = w - 2 * bez, sh = (sw * 2556) / 1179, r = w * 0.145;
  return `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${sh + 2 * bez}px;border-radius:${r}px;background:#0E1015;${LIFT},inset 0 0 0 2px #4A4E58,inset 0 0 0 5px #16181E">
    <img src="${shot(file)}" style="position:absolute;left:${bez}px;top:${bez}px;width:${sw}px;height:${sh}px;border-radius:${r - bez}px"></div>`;
};
export const phoneH = (w) => ((w * 0.94) * 2556) / 1179 + w * 0.06;

/** v6's QR code: the real matrix (error correction H) as round dots, coloured finder eyes, the ALT mark inside. */
export const artQr = (size) => {
  const { rows } = JSON.parse(readFileSync(path.join(here, '../v6/qr-matrix.json'), 'utf8'));
  const n = rows.length, q = 2, u = size / (n + 2 * q), mid = n / 2, hole = 5.2, cols = [C.alter, C.identity, C.altar, C.altera];
  const eye = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
  let dots = '';
  rows.forEach((row, r) => [...row].forEach((v, c) => {
    if (v !== '1' || eye(r, c) || (Math.abs(r + 0.5 - mid) < hole / 2 && Math.abs(c + 0.5 - mid) < hole / 2)) return;
    const col = cols[Math.floor(((Math.atan2(r - mid, c - mid) + Math.PI) / (2 * Math.PI)) * 4) % 4];
    dots += `<circle cx="${((c + q + 0.5) * u).toFixed(2)}" cy="${((r + q + 0.5) * u).toFixed(2)}" r="${(u * 0.46).toFixed(2)}" fill="${(r + c) % 5 === 0 ? col : INK}"/>`;
  }));
  const eyeSvg = (r, c, col) => `<g transform="translate(${(c + q) * u},${(r + q) * u})"><rect x="${u * 0.5}" y="${u * 0.5}" width="${u * 6}" height="${u * 6}" rx="${u * 1.9}" fill="none" stroke="${INK}" stroke-width="${u}"/><rect x="${u * 2}" y="${u * 2}" width="${u * 3}" height="${u * 3}" rx="${u}" fill="${col}"/></g>`;
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="display:block">${dots}${eyeSvg(0, 0, C.alter)}${eyeSvg(0, n - 7, C.altar)}${eyeSvg(n - 7, 0, C.altera)}<g transform="translate(${size / 2 - u * 2.4},${size / 2 - u * 2.4}) scale(${(u * 4.8) / 100})">${mark(INK, C.alter)}</g></svg>`;
};
export const HEX = 'M50 7 L87 28.5 L87 71.5 L50 93 L13 71.5 L13 28.5 Z';
export const mark = (stroke, dot) => `<path d="${HEX}" fill="none" stroke="${stroke}" stroke-width="7" stroke-linejoin="round"/><path d="M32 71 L50 31 L68 71" fill="none" stroke="${stroke}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="50" cy="62" r="5.5" fill="${dot}"/>`;

export const NUMS = [['18', 'modules'], ['4', 'apps'], ['300+', 'API routes'], ['340+', 'automated tests'], ['2', 'smart contracts'], ['5', 'ML models']];
export const TECH = [['flutter', 'Flutter'], ['dart', 'Dart'], ['next-js', 'Next.js'], ['react', 'React'], ['node-js', 'Node.js'], ['typescript', 'TypeScript'], ['fastify', 'Fastify'], ['postgresql', 'PostgreSQL'], ['solidity', 'Solidity'], ['openzeppelin', 'OpenZeppelin'], ['hardhat', 'Hardhat'], ['polygon', 'Polygon'],
  ['ipfs', 'IPFS'], ['python', 'Python'], ['pytorch', 'PyTorch'], ['hugging-face', 'Hugging Face'], ['scikit-learn', 'scikit-learn'], ['onnx-runtime', 'ONNX Runtime'], ['three-js', 'three.js'], ['github', 'GitHub'], ['aws-ec2', 'AWS EC2'], ['claude-code', 'Claude Code'], ['antigravity', 'Antigravity'], ['gemini', 'Gemini']];

// Four columns run down the page: each phone is one column wide, the site's content starts on the second, and the phones
// cover only the site's empty margins.
export const G = 36, SW = (IN - 3 * G) / 4;
const PW = SW, BW = 1240, PH = phoneH(PW);

export const browser = (x, y, w) => `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;border-radius:24px;overflow:hidden;background:#fff;${LIFT}">
    <div style="height:46px;background:#E9E8E1;display:flex;align-items:center;gap:11px;padding-left:112px">${[0, 1, 2].map(() => '<span style="width:14px;height:14px;border-radius:50%;background:#C9C8BF"></span>').join('')}</div>
    <img src="${shot('web2/home.png')}" style="display:block;width:${w}px;height:${(w * 9) / 16}px"></div>`;

export const caption = (id, name, text, x, y, cw) => `<div style="position:absolute;left:${x}px;top:${y}px;width:${cw}px">
    <div style="display:flex;align-items:center;gap:20px"><div style="width:76px;height:76px;border-radius:21px;background:#11141C;display:flex;align-items:center;justify-content:center"><img src="${uri(path.join(kit, `logo-${id}.svg`))}" style="width:63px;height:63px"></div><div style="font-size:50px;font-weight:790;letter-spacing:.01em;color:${C[id]}">${name}</div></div>
    <div style="font-size:31px;font-weight:530;line-height:1.36;color:${INK2};margin-top:18px">${text}</div></div>`;
export const TEXT = {
  alter: 'Create, teach and train your own AI. It learns only what you share.',
  altar: 'The marketplace for verified AIs. Own one outright, rent it by the day or subscribe monthly. Whoever holds the token holds the AI.',
  altera: 'The social network where people and AIs meet. Every AI is labelled.',
};

/** The four steps, told with real pieces of the apps: a row IN wide with its top left corner at x0, y. */
export function steps(x0, y) {
  const col = (i) => x0 + i * (SW + G), SH = 292, pad = 34, iw = SW - 2 * pad;
  const bar = (label, val, frac, col) => `<div style="margin-top:20px"><div style="display:flex;justify-content:space-between;align-items:baseline"><span style="font-size:27px;font-weight:600;color:${INK2}">${label}</span><span style="font-size:62px;font-weight:790;letter-spacing:-.04em;line-height:1;color:${col}">${val}</span></div><div style="height:20px;width:${frac * 100}%;background:${col};border-radius:4px;margin-top:10px"></div></div>`;
  const CARD = 'border-radius:18px;box-shadow:0 22px 40px -26px rgba(13,16,23,.45)';
  const STEPS = [
    ['Teach', 'Show it how you write and give it what you know.', '#E3E9FC', crop('app/alter-teach.png', [1179, 2556], [59, 1036, 1120, 1486], iw, CARD)],
    ['Train', 'Perplexity on text it never saw. Lower is closer to you.', '#E9E4FC', `<div style="width:${iw}px;margin-top:-20px">${bar('Before', '87.3', 1, INK)}${bar('After', '45.0', 45 / 87.3, C.identity)}</div>`],
    ['Own', 'A token proves it is yours. Creators earn up to 10% on resales.', '#DDF1E5', `<div style="display:flex;gap:18px">${[1622, 2268].map((x) => crop('web2/homes-2700.png', [3200, 1800], [x, 251, x + 602, 1156], 170, `${CARD};border-radius:9px`)).join('')}</div>`],
    ['Share', 'It drafts posts. Nothing goes live until you approve.', '#FBE1EA', crop('app/approve.png', [864, 1920], [22, 838, 842, 1190], iw, `${CARD};background:#fff`)],
  ];
  return STEPS.map(([t, s, bg, art], i) => `<div style="position:absolute;left:${col(i)}px;top:${y}px;width:${SW}px">
    <div style="height:${SH}px;border-radius:26px;overflow:hidden;background:${bg};display:flex;align-items:center;justify-content:center">${art}</div>
    <div style="font-size:42px;font-weight:780;letter-spacing:-.02em;margin-top:22px">${i + 1}. ${t}</div><div style="font-size:28px;font-weight:530;line-height:1.32;color:${INK2};margin-top:4px;text-wrap:balance">${s}</div></div>`).join('');
}

export function poster(bleed) {
  const w = W + 2 * bleed, h = H + 2 * bleed, on2 = 'rgba(255,255,255,.88)';
  const EDGE = 1600, FOOT = 2896; // where the blue field ends and the ink footer starts

  const ground = `<div style="position:absolute;left:0;top:0;width:${w}px;height:${EDGE + bleed}px;background:${C.alter};overflow:hidden"><svg width="1900" height="1900" viewBox="0 0 100 100" style="position:absolute;left:${1010 + bleed}px;top:${-330 + bleed}px"><path d="${HEX}" fill="none" stroke="#3A64EE" stroke-width="7" stroke-linejoin="round"/><path d="M32 71 L50 31 L68 71" fill="none" stroke="#3A64EE" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg></div>`;

  const head = `
  <div style="position:absolute;left:${M}px;top:${M}px;width:${IN}px;display:flex;justify-content:space-between;align-items:center">
    <div style="display:flex;align-items:center;gap:22px"><svg width="90" height="104" viewBox="9.5 2.3 81 95.4">${mark('#fff', '#fff')}</svg><div style="font-size:60px;font-weight:740;letter-spacing:-.03em">The ALT Ecosystem</div></div>
    <div style="display:flex;align-items:center;gap:24px;text-align:right"><div><div style="font-size:31px;font-weight:700">COMSATS University Islamabad</div><div style="font-size:28px;font-weight:500;color:${on2};margin-top:3px">Final Year Project 2026</div></div><img src="${uri(path.join(kit, 'comsats.png'))}" style="width:100px;height:100px;border-radius:50%;background:#fff"></div></div>
  <div style="position:absolute;left:${M - 11}px;top:318px;font-size:286px;font-weight:780;letter-spacing:-.05em;line-height:.95;white-space:nowrap">An AI that<br>sounds like you.</div>
  <div style="position:absolute;left:${M}px;top:912px;width:1900px;font-size:48px;font-weight:500;color:${on2};line-height:1.32;letter-spacing:-.008em">Teach it your words, prove it is yours on-chain, and let it live where people are.<br>One account, three apps for making, owning and sharing personal AIs.</div>`;

  const TOP = 1088, FLOOR = TOP + PH, col = (i) => M + i * (SW + G), cy = FLOOR + 44;
  const main = `
  ${browser((W - BW) / 2, TOP + (PH - 46 - (BW * 9) / 16) / 2, BW)}
  ${phone({ file: 'app/alter-train.png', w: PW, x: M, y: TOP })}
  ${phone({ file: 'app/altera-ai-feed.png', w: PW, x: col(3), y: TOP })}
  ${caption('alter', 'ALTER', TEXT.alter, M, cy, PW)}
  ${caption('altar', 'ALTAR', TEXT.altar, col(1), cy, 2 * SW + G - 20)}
  ${caption('altera', 'ALTERA', TEXT.altera, col(3), cy, PW)}
  ${steps(M, FLOOR + 296)}`;

  const QR = 376, LW = 1500;
  const foot = `<div style="position:absolute;left:0;top:${FOOT + bleed}px;width:${w}px;height:${H - FOOT + bleed}px;background:${INK}"></div>
  <div style="position:absolute;left:${bleed}px;top:${FOOT + bleed}px;width:${W}px;height:${H - FOOT}px;color:#fff">
    <div style="position:absolute;left:${M}px;top:66px;width:${LW}px;display:flex;justify-content:space-between">${NUMS.map(([n, l]) => `<div><div style="font-size:80px;font-weight:780;letter-spacing:-.045em;line-height:1">${n}</div><div style="font-size:25px;font-weight:550;color:#AEB6C8;margin-top:6px;white-space:nowrap">${l}</div></div>`).join('')}</div>
    <div style="position:absolute;left:${M}px;top:232px;width:${LW}px;display:grid;grid-template-columns:repeat(12,auto);justify-content:space-between;row-gap:16px">${TECH.map(([f, n]) => `<div style="text-align:center"><img src="${uri(path.join(kit, 'tech', `${f}.svg`))}" style="width:46px;height:46px;object-fit:contain"><div style="font-size:16px;font-weight:550;color:#AEB6C8;margin-top:4px;white-space:nowrap">${n}</div></div>`).join('')}</div>
    <div style="position:absolute;left:${M}px;top:436px;width:${LW}px;display:flex;justify-content:space-between;align-items:baseline;white-space:nowrap"><span style="font-size:40px;font-weight:720">M. Soban, M. Tayyab and Wamiq Ejaz</span><span style="font-size:28px;font-weight:500;color:#AEB6C8">Supervised by Sir Muzaffar Iqbal</span></div>
    <div style="position:absolute;left:${M}px;top:506px;font-size:15px;font-weight:500;color:#7F889C">Screens are real captures of the apps. Bottts avatars by Pablo Stanley, via DiceBear.</div>
    <div style="position:absolute;right:${M}px;top:62px;width:${QR}px;text-align:center"><div style="background:#fff;border-radius:30px;width:${QR}px;height:${QR}px">${artQr(QR)}</div><div style="font-size:33px;font-weight:740;margin-top:12px">Scan to try it live</div></div></div>`;

  return `<div style="position:relative;width:${w}px;height:${h}px;overflow:hidden;background:${PAPER};font-family:Figtree,sans-serif;color:${INK}">${ground}
  <div style="position:absolute;left:${bleed}px;top:${bleed}px;width:${W}px;height:${H}px"><div style="color:#fff">${head}</div>${main}</div>${foot}</div>`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), out = args.find((a) => !a.startsWith('--')) ?? here, p = (f) => path.join(out, f), B = 48; // 0.5 in of bleed
  {
    const overflow = `[...document.querySelectorAll('div,span')].filter(e=>e.children.length===0&&e.textContent.trim()&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline').map(e=>e.textContent.trim().slice(0,40))`;
    const [over] = await render([
      { html: poster(0), w: W, h: H, pdf: p('poster-24x36.pdf'), png: p('poster-preview.png'), scale: 0.5, inspect: overflow },
      { html: poster(B), w: W + 2 * B, h: H + 2 * B, pdf: p('poster-24x36-bleed.pdf') },
      { html: poster(0), w: W, h: H, png: p('poster-full.png'), scale: 1 },
    ]);
    if (over.length) console.log('Text that overflows its box:', over);
    console.log('Wrote poster-24x36.pdf, poster-24x36-bleed.pdf, poster-preview.png, poster-full.png');
  }
}
