// Module 6: moves content made in IPFS_MODE=local to Pinata, so a system can switch to IPFS_MODE=pinata
// without breaking the tokens and manifests it already has.
//
// Local mode stores each document under its CIDv1 (raw codec, sha2-256). Pinata, asked for CID version 1,
// gives a small file (under 256 KiB, one block) exactly that CID, so every AIT's metadata link stays valid.
// The script checks this for each file and stops if Pinata ever returns a different CID.
//
//   node scripts/ipfs-to-pinata.mjs [storage dir]       (default .data/uploads, i.e. STORAGE_DIR)
//
// PINATA_JWT comes from the environment or from .env. Files already pinned are skipped, so it can be run
// again safely. Only public documents are in this folder (AI manifests and token metadata: hashes and public
// descriptions, never personal data), so pinning them publishes nothing private.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function envValue(name) {
  if (process.env[name]) return process.env[name];
  const file = path.join(root, '.env');
  if (!existsSync(file)) return undefined;
  const line = readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => l.startsWith(`${name}=`)).pop();
  return line?.slice(name.length + 1).trim() || undefined;
}

const jwt = envValue('PINATA_JWT');
if (!jwt) {
  console.error('PINATA_JWT is not set (environment or .env).');
  process.exit(1);
}
const dir = path.resolve(root, process.argv[2] ?? envValue('STORAGE_DIR') ?? '.data/uploads', 'ipfs');
if (!existsSync(dir)) {
  console.log(`Nothing to move: ${dir} does not exist.`);
  process.exit(0);
}

const auth = { authorization: `Bearer ${jwt}` };

async function pinned(cid) {
  const res = await fetch(`https://api.pinata.cloud/data/pinList?status=pinned&hashContains=${cid}&pageLimit=1`, { headers: auth });
  if (!res.ok) throw new Error(`Pinata pin list failed (HTTP ${res.status}).`);
  const body = await res.json();
  return (body.count ?? body.rows?.length ?? 0) > 0;
}

async function pin(cid, bytes) {
  const form = new FormData();
  form.append('file', new Blob([bytes], { type: 'application/json' }), `${cid}.json`);
  form.append('pinataMetadata', JSON.stringify({ name: `alt-${cid.slice(-10)}` }));
  form.append('pinataOptions', JSON.stringify({ cidVersion: 1 }));
  const res = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', { method: 'POST', headers: auth, body: form });
  if (!res.ok) throw new Error(`Pinning ${cid} failed (HTTP ${res.status}): ${await res.text()}`);
  return (await res.json()).IpfsHash;
}

const files = readdirSync(dir).filter((f) => f.startsWith('baf') && statSync(path.join(dir, f)).isFile());
let added = 0;
let skipped = 0;
for (const cid of files) {
  if (await pinned(cid)) {
    skipped += 1;
    continue;
  }
  const got = await pin(cid, readFileSync(path.join(dir, cid)));
  if (got !== cid) {
    console.error(`Pinata returned ${got} for ${cid}: the CIDs differ, so links to it would break. Stopped.`);
    process.exit(2);
  }
  added += 1;
  if (added % 25 === 0) console.log(`  ${added} pinned…`);
}
console.log(`Done: ${added} pinned, ${skipped} already on Pinata, ${files.length} in ${dir}.`);
console.log('Every CID is unchanged, so IPFS_MODE=pinata can be used with the existing data.');
