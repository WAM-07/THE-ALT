// How well codes scan as a phone would see them: 7 sizes x 3 blurs, two readers. node robust.mjs a.png b.png ...
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const D = process.env.DECODE; // a folder with jsqr and zxing-wasm installed
const req = createRequire(D + '/x.mjs'), sharp = createRequire('C:/THE ALT/package.json')('sharp'), jsQR = req('jsqr');
const { readBarcodes, prepareZXingModule } = await import(pathToFileURL(D + '/node_modules/zxing-wasm/dist/es/reader/index.js').href);
const wasm = readFileSync(D + '/node_modules/zxing-wasm/dist/reader/zxing_reader.wasm');
prepareZXingModule({ overrides: { wasmBinary: wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) } });
const URL_ = 'https://52-65-3-39.sslip.io/project';
for (const f of process.argv.slice(2)) {
  const base = await sharp(f).flatten({ background: '#fff' }).resize(1200, 1200).png().toBuffer(); let z = 0, j = 0, any = 0, n = 0; const miss = [];
  for (const s of [180, 240, 300, 380, 480, 640, 860]) for (const b of [0, 0.25, 0.45]) { // blur in modules
    let im = sharp(base).resize(s, s); if (b) im = sharp(await im.png().toBuffer()).blur(Math.max(0.3, (b * s) / 38));
    const { data, info } = await sharp(await im.png().toBuffer()).extend({ top: 30, bottom: 30, left: 30, right: 30, background: '#2F5BEA' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const px = new Uint8ClampedArray(data), J = jsQR(px, info.width, info.height)?.data === URL_, Z = (await readBarcodes({ data: px, width: info.width, height: info.height, colorSpace: 'srgb' }, { formats: ['QRCode'], tryHarder: true }))[0]?.text === URL_;
    n++; z += Z; j += J; any += Z || J; if (!Z && !J) miss.push(`${s}/${b}`);
  }
  console.log(f.split(/[\\/]/).pop().padEnd(16), `zxing ${z}/${n}  jsqr ${j}/${n}  either ${any}/${n}`, miss.length ? 'missed ' + miss.join(' ') : '');
}
