#!/usr/bin/env node
// Poster v9, landscape (36 x 24 in): the portrait's design reflowed. White is the ground of the whole sheet; the blue is
// one shape on it, the mark's hexagon coming in from the left with the claim and the QR code. The devices are an uneven
// line-up: a large ALTER phone, a smaller ALTERA phone set back, and the website running off the right edge.
//   node landscape.mjs [out folder=.]   landscape-36x24.pdf, landscape-36x24-bleed.pdf, landscape-preview.png, -full.png
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { render } from '../v6/render.mjs';
import { browser, C, caption, G, here, HEX, INK, kit, mark, NUMS, PAPER, phone, phoneH, steps, SW, TEXT, uri } from './poster.mjs';
import { shapes } from './qr/art.mjs';

const W = 3456, H = 2304, M = 140, IN = 2024, X = W - M - IN, col = (i) => X + i * (SW + G); // the grid on the white
const EDGE = 1184, K = 39; // the hexagon's right side, and its size in px per unit of the mark (74 x 86 units)
const ON2 = 'rgba(255,255,255,.88)', INK2 = '#4A5162';
// The tools' own logos, in their own colours: two rows of twelve, level with the two rows of numbers. Each has the same
// area, so wide and tall ones weigh the same; ordered so that neighbours differ in colour.
const GRID = [['flutter', 'react', 'next-js', 'node-js', 'dart', 'metamask', 'typescript', 'solidity', 'gemini', 'postgresql', 'polygon', 'openzeppelin'],
  ['firebase', 'github', 'deepseek', 'python', 'qwen', 'ipfs', 'pytorch', 'antigravity', 'three-js', 'claude', 'tailwind', 'fastify']];
const SIZE = 80, ROWS = [1964, 2092], LEFT = W - M - 1256, PITCH = (1256 - SIZE) / 11;
const LOGOS = GRID.flatMap((row, r) => row.map((f, i) => [f, LEFT + SIZE / 2 + i * PITCH, ROWS[r], SIZE]));
// Gemini and Antigravity are blurred colours under a mask, which the PDF draws with stray hairlines: those two are pictures.
const logo = ([f, x, y, s]) => {
  const png = existsSync(path.join(here, 'logos', `${f}.png`)), src = readFileSync(path.join(here, 'logos', `${f}.${png ? 'png' : 'svg'}`));
  const [vw, vh] = png ? [src.readUInt32BE(16), src.readUInt32BE(20)] : String(src).match(/viewBox="([^"]+)"/)[1].split(/[ ,]+/).slice(2).map(Number);
  const k = Math.min(1, (1.1 * s) / (s * Math.sqrt(vw / vh))), w = k * s * Math.sqrt(vw / vh), h = k * s * Math.sqrt(vh / vw); // very wide ones a little smaller
  return `<img data-logo="${f}" src="data:image/${png ? 'png' : 'svg+xml'};base64,${src.toString('base64')}" style="position:absolute;left:${(x - w / 2).toFixed(1)}px;top:${(y - h / 2).toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px">`;
};

export function landscape(b, qr = shapes) {
  const w = W + 2 * b, h = H + 2 * b, QR = 460;
  const ground = `<svg width="${100 * K}" height="${100 * K}" viewBox="0 0 100 100" style="position:absolute;left:${EDGE - 87 * K + b}px;top:${H / 2 - 50 * K + b}px"><path d="${HEX}" fill="${C.alter}"/></svg>`;

  const left = `<div style="color:#fff">
  <div style="position:absolute;left:${M}px;top:${M}px;display:flex;align-items:center;gap:22px"><svg width="90" height="104" viewBox="9.5 2.3 81 95.4">${mark('#fff', '#fff')}</svg><div style="font-size:60px;font-weight:740;letter-spacing:-.03em">The ALT Ecosystem</div></div>
  <div style="position:absolute;left:${M - 9}px;top:346px;font-size:208px;font-weight:780;letter-spacing:-.05em;line-height:.95;white-space:nowrap">An AI that<br>sounds like<br>you.</div>
  <div style="position:absolute;left:${M}px;top:1024px;width:980px;font-size:46px;font-weight:500;color:${ON2};line-height:1.32;letter-spacing:-.008em;text-wrap:balance">Teach it your words, prove it is yours <span style="white-space:nowrap">on-chain</span>, and let it live where people are. One account, three apps for making, owning and sharing personal AIs.</div>
  <div style="position:absolute;left:${M}px;top:1364px;display:flex;align-items:center;gap:44px"><div style="background:#fff;border-radius:32px;overflow:hidden;width:${QR}px;height:${QR}px">${qr(QR)}</div><div><div style="font-size:72px;font-weight:770;letter-spacing:-.035em;line-height:1.02">Scan to<br>try it live</div><div style="font-size:30px;font-weight:550;color:${ON2};margin-top:20px">52-65-3-39.sslip.io/project</div></div></div>
  <div style="position:absolute;left:${M}px;top:1916px;width:980px"><div style="font-size:42px;font-weight:720;white-space:nowrap">M. Soban, M. Tayyab and Wamiq Ejaz</div><div style="font-size:30px;font-weight:500;color:${ON2};margin-top:6px">Supervised by Sir Muzaffar Iqbal</div></div>
  <div style="position:absolute;left:${M}px;top:${H - M - 100}px;display:flex;align-items:center;gap:24px"><img src="${uri(path.join(kit, 'comsats.png'))}" style="width:100px;height:100px;border-radius:50%;background:#fff"><div><div style="font-size:31px;font-weight:700">COMSATS University Islamabad</div><div style="font-size:28px;font-weight:500;color:${ON2};margin-top:3px">Final Year Project 2026</div></div></div></div>`;

  const AW = 468, SW2 = 424, FLOOR = 1108, BW = 1350; // two phone sizes; the site's own content starts on the third column
  const stage = `${browser(col(2) - 0.102 * BW, 196, BW).replace('background:#fff;', 'background:#fff;outline:2px solid rgba(13,16,23,.13);')}
  ${phone({ file: 'app/altera-ai-feed.png', w: SW2, x: col(1), y: FLOOR - phoneH(SW2) })}
  ${phone({ file: 'app/alter-train.png', w: AW, x: X, y: FLOOR - phoneH(AW) })}
  ${caption('alter', 'ALTER', TEXT.alter, X, FLOOR + 44, SW)}
  ${caption('altera', 'ALTERA', TEXT.altera, col(1), FLOOR + 44, SW)}
  ${caption('altar', 'ALTAR', TEXT.altar, col(2), FLOOR + 44, 2 * SW + G - 20)}
  ${steps(X, FLOOR + 276)}`;

  const foot = `<div style="position:absolute;left:${X}px;top:1912px;width:${IN}px;height:252px">
    <div style="position:absolute;left:0;top:0;width:668px;display:grid;grid-template-columns:repeat(3,auto);justify-content:space-between;row-gap:20px">${NUMS.map(([n, l]) => `<div><div style="font-size:74px;font-weight:780;letter-spacing:-.045em;line-height:1">${n}</div><div style="font-size:25px;font-weight:550;color:${INK2};margin-top:4px;white-space:nowrap">${l}</div></div>`).join('')}</div></div>`;

  return `<div style="position:relative;width:${w}px;height:${h}px;overflow:hidden;background:${PAPER};font-family:Figtree,sans-serif;color:${INK}">${ground}
  <div style="position:absolute;left:${b}px;top:${b}px;width:${W}px;height:${H}px">${left}${stage}${foot}${LOGOS.map(logo).join('')}</div></div>`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = process.argv[2] ?? here, p = (f) => path.join(out, f), B = 48; // 0.5 in of bleed
  const overflow = `[...document.querySelectorAll('div')].filter(e=>e.children.length===0&&e.textContent.trim()&&e.scrollWidth>e.clientWidth+1).map(e=>e.textContent.trim().slice(0,40))`;
  // Every logo must stand clear of the blue, the trim and every text, picture and card.
  const clear = `(()=>{const L=[...document.querySelectorAll('[data-logo]')],box=e=>e.getBoundingClientRect(),out=[],pad=16;
    const others=[...document.querySelectorAll('img:not([data-logo]),svg:not(:has(path[fill="${C.alter}"]))')].map(e=>{const q=box(e),c=e.closest('[style*="overflow:hidden"]'),k=c&&box(c);return [e.tagName,k?{left:Math.max(q.left,k.left),top:Math.max(q.top,k.top),right:Math.min(q.right,k.right),bottom:Math.min(q.bottom,k.bottom)}:q]});
    const t=document.createTreeWalker(document.body,4);while(t.nextNode()){if(!t.currentNode.data.trim()||t.currentNode.parentElement.closest('style,script'))continue;const g=document.createRange();g.selectNodeContents(t.currentNode);for(const q of g.getClientRects())others.push([t.currentNode.data.trim().slice(0,24),q]);}
    for(const l of L){const a=box(l),n=l.dataset.logo;for(const [k,q] of others)if(a.left-pad<q.right&&a.right+pad>q.left&&a.top-pad<q.bottom&&a.bottom+pad>q.top)out.push(n+' / '+k);
      if(a.left<40||a.top<36||a.right>${W}-60||a.bottom>${H}-24)out.push(n+' / trim');const blue=y=>{const d=Math.abs(y-${H / 2});return d<=${21.5 * K}?${EDGE}:${EDGE}-(d-${21.5 * K})*${(37 / 21.5).toFixed(4)}};if(a.left-pad<Math.max(blue(a.top),blue(a.bottom)))out.push(n+' / blue');}
    return out})()`;
  const [over, , hits] = await render([
    { html: landscape(0), w: W, h: H, pdf: p('landscape-36x24.pdf'), png: p('landscape-preview.png'), scale: 0.5, inspect: overflow },
    { html: landscape(B), w: W + 2 * B, h: H + 2 * B, pdf: p('landscape-36x24-bleed.pdf') },
    { html: landscape(0), w: W, h: H, png: p('landscape-full.png'), scale: 1, inspect: clear },
  ]);
  if (hits.length) console.log('Logos too close to something:', hits);
  if (over.length) console.log('Text that overflows its box:', over);
  console.log('Wrote landscape-36x24.pdf, landscape-36x24-bleed.pdf, landscape-preview.png, landscape-full.png');
}
