import { mkdtemp, readFile, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { CID } from 'multiformats/cid';
import * as raw from 'multiformats/codecs/raw';
import { sha256 } from 'multiformats/hashes/sha2';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { bytesMatchCid, canonicalBytes, pinataIpfs } from '../src/lib/ipfs.js';

const cidOf = async (bytes: Uint8Array) => CID.create(1, raw.code, await sha256.digest(bytes)).toString();

describe('Pinata with a local copy (verify pages without waiting for a public gateway)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('reads a copy that matches its CID, ignores a tampered one, and keeps a checked download', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'alt-ipfs-'));
    await mkdir(path.join(dir, 'ipfs'));
    const manifest = canonicalBytes({ ai: 'the.bard', version: 1 });
    const cid = await cidOf(manifest);
    const gateway = vi.fn(async () => new Response(manifest));
    vi.stubGlobal('fetch', gateway);
    const store = pinataIpfs('jwt', 'https://gateway.example', dir);

    // A good copy: no request to the gateway.
    await writeFile(path.join(dir, 'ipfs', cid), manifest);
    expect((await store.getBytes(cid)).equals(manifest)).toBe(true);
    expect(gateway).not.toHaveBeenCalled();

    // A tampered copy is not trusted: the gateway is asked, and its checked bytes replace the copy.
    await writeFile(path.join(dir, 'ipfs', cid), Buffer.from('{"ai":"someone else"}'));
    expect((await store.getBytes(cid)).equals(manifest)).toBe(true);
    expect(gateway).toHaveBeenCalledTimes(1);
    expect((await readFile(path.join(dir, 'ipfs', cid))).equals(manifest)).toBe(true);

    // Bytes from the gateway that don't match the CID are returned for the caller to judge, but never kept.
    const other = canonicalBytes({ ai: 'miss.austen' });
    const otherCid = await cidOf(other);
    vi.stubGlobal('fetch', vi.fn(async () => new Response('not the document')));
    await store.getBytes(otherCid);
    await expect(readFile(path.join(dir, 'ipfs', otherCid))).rejects.toThrow();
  });
});

describe('checking content against its CID (the public verify page)', () => {
  it('says yes for the right bytes, no for changed ones, and "can’t tell" for CIDs it cannot recompute', async () => {
    const bytes = canonicalBytes({ ai: 'x', version: 1 });
    const cid = CID.create(1, raw.code, await sha256.digest(bytes)).toString();
    expect(await bytesMatchCid(cid, bytes)).toBe(true);
    expect(await bytesMatchCid(cid, canonicalBytes({ ai: 'x', version: 2 }))).toBe(false);
    expect(await bytesMatchCid('not a cid', bytes)).toBe(false);
    expect(await bytesMatchCid('QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG', bytes)).toBeNull();
  });
});
