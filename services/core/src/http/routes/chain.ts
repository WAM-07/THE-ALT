import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Ctx } from '../../context.js';
import { AppError } from '../../lib/errors.js';
import { bytesMatchCid, sha256Hex } from '../../lib/ipfs.js';

export const requireChain = (ctx: Ctx) => {
  if (!ctx.chain) throw new AppError(503, 'CHAIN_DISABLED', 'The blockchain is not configured on this server.');
  return ctx.chain;
};

/** Public blockchain information, IPFS content and token verification (Modules 6 and 17). */
export async function chainRoutes(app: FastifyInstance, ctx: Ctx) {
  const r = app.withTypeProvider<ZodTypeProvider>();

  r.get('/chain', { schema: { tags: ['blockchain'], summary: 'Which network and contracts ALT uses' } }, async () => {
    if (!ctx.chain) return { enabled: false };
    return {
      enabled: true,
      network: ctx.chain.name,
      chainId: ctx.chain.chainId,
      contracts: { aitRegistry: ctx.chain.registryAddress, marketplace: ctx.chain.marketplaceAddress },
      relayer: ctx.chain.relayerAddress,
      ipfs: ctx.ipfs.mode,
      status: await ctx.chain.health(),
    };
  });

  r.get(
    '/ipfs/:cid',
    { schema: { tags: ['blockchain'], summary: 'Content stored on IPFS (AI manifests)', params: z.object({ cid: z.string().min(10).max(120) }) } },
    async (req, reply) => {
      if (ctx.ipfs.mode !== 'local') return reply.redirect(ctx.ipfs.gatewayUrl(req.params.cid));
      const bytes = await ctx.ipfs.getBytes(req.params.cid);
      reply.header('cache-control', 'public, max-age=31536000, immutable').type('application/json');
      return reply.send(bytes);
    },
  );

  r.get(
    '/verify/token/:tokenId',
    {
      schema: {
        tags: ['blockchain'],
        summary: 'Independently check an AI identity token: on-chain record, mint transaction, IPFS manifest and ALT’s record',
        params: z.object({ tokenId: z.coerce.bigint().positive() }),
      },
    },
    async (req) => {
      const chain = requireChain(ctx);
      const identity = await chain.readIdentity(req.params.tokenId);
      let bytes: Buffer | null = null;
      let manifest: Record<string, unknown> | null = null;
      try {
        bytes = await ctx.ipfs.getBytes(identity.manifestCid);
        manifest = JSON.parse(bytes.toString('utf8'));
      } catch {
        // Reported as a failed check below; the on-chain record is still shown.
      }
      const manifestSha256 = bytes ? sha256Hex(bytes) : null;

      // What ALT recorded about this token, to compare with the chain (the chain is the truth).
      const { rows: recs } = await ctx.db.query(
        `SELECT t.ai_id, t.owner_address, t.creator_address, t.mint_tx_hash, t.minted_at,
                a.name, a.handle, a.is_demo, a.deleted_at, cv.manifest_cid AS serving_cid
           FROM core.ai_identity_tokens t
           JOIN core.personal_ais a ON a.id = t.ai_id
           LEFT JOIN core.ai_versions cv ON cv.id = a.current_version_id
          WHERE t.chain_id = $1 AND lower(t.contract_address) = lower($2) AND t.token_id = $3`,
        [chain.chainId, chain.registryAddress, identity.tokenId.toString()],
      );
      const rec = recs[0] ?? null;
      const { rows: versions } = rec
        ? await ctx.db.query(
            `SELECT version_no, manifest_cid, onchain_tx_hash, published_at, base_model FROM core.ai_versions
              WHERE ai_id = $1 AND onchain_tx_hash IS NOT NULL ORDER BY version_no DESC`,
            [rec.ai_id],
          )
        : { rows: [] };
      const { rows: accounts } = await ctx.db.query<{ address: string; handle: string | null }>(
        `SELECT w.address, u.handle FROM core.wallets w JOIN core.users u ON u.id = w.user_id
          WHERE w.address = ANY($1::text[]) AND u.deleted_at IS NULL`,
        [[identity.owner.toLowerCase(), identity.creator.toLowerCase()]],
      );
      const accountOf = (address: string) => {
        const a = accounts.find((x) => x.address === address.toLowerCase());
        return a?.handle ? { handle: a.handle } : null;
      };
      const receipt = rec ? await chain.receipt(rec.mint_tx_hash) : null;
      const cidMatch = bytes ? await bytesMatchCid(identity.manifestCid, bytes) : null;
      const same = (a: string | null | undefined, b: string | null | undefined) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
      const short = (h: string) => `${h.slice(0, 10)}…${h.slice(-6)}`;
      const manifestAi = (manifest?.ai ?? null) as { id?: string; handle?: string } | null;

      const checks = [
        {
          id: 'on_chain',
          label: `The token exists on ${chain.name}`,
          ok: true,
          detail: `Read just now from contract ${short(chain.registryAddress)}.`,
        },
        {
          id: 'mint_tx',
          label: 'Its mint transaction succeeded',
          ok: !!receipt?.ok && same(receipt.to, chain.registryAddress),
          detail: !rec
            ? 'ALT has no record of minting this token.'
            : !receipt
              ? `The chain has no transaction ${short(rec.mint_tx_hash)}.`
              : receipt.ok
                ? `Transaction ${short(rec.mint_tx_hash)}, block ${receipt.blockNumber}, sent to the identity contract.`
                : `Transaction ${short(rec.mint_tx_hash)} failed on-chain.`,
        },
        {
          id: 'creator',
          label: 'The creator is the one recorded at mint',
          ok: same(identity.creator, rec?.creator_address),
          detail: same(identity.creator, rec?.creator_address)
            ? `${short(identity.creator)}; the contract never lets it change.`
            : 'ALT’s record of the creator differs from the chain.',
        },
        {
          id: 'owner',
          label: 'ALT shows the owner the chain shows',
          ok: same(identity.owner, rec?.owner_address),
          detail: same(identity.owner, rec?.owner_address)
            ? `${short(identity.owner)}. Ownership follows the token.`
            : 'ALT’s copy is behind the chain; the chain is the truth, and ALT updates its copy when it next reads it.',
        },
        {
          id: 'manifest',
          label: 'The manifest on IPFS is exactly the one on-chain',
          ok: cidMatch === true,
          detail: !bytes
            ? 'IPFS did not answer just now; try the raw manifest link.'
            : cidMatch === true
              ? `Its bytes hash (SHA-256) to the CID ${short(identity.manifestCid)} the token points to.`
              : cidMatch === false
                ? 'Its bytes do not hash to the CID the token points to.'
                : 'This kind of CID can’t be recomputed here; fetch it from any IPFS gateway to check.',
        },
        {
          id: 'manifest_ai',
          label: 'The manifest names this AI',
          ok: !!rec && manifestAi?.id === rec.ai_id,
          detail: manifestAi?.handle ? `It says @${manifestAi.handle}, version ${manifest?.version ?? '?'}.` : 'The manifest could not be read.',
        },
        {
          id: 'serving',
          label: 'ALT answers with the version on-chain',
          ok: !!rec?.serving_cid && rec.serving_cid === identity.manifestCid,
          detail:
            rec?.serving_cid === identity.manifestCid
              ? `Version ${identity.version} is the one ALTERA and ALTAR use.`
              : 'ALT is switching to the newest published version.',
        },
        {
          id: 'not_suspended',
          label: 'Not suspended',
          ok: !identity.suspended,
          detail: identity.suspended ? 'ALT staff suspended this token after a review; it can’t be listed, rented or act until it is lifted.' : 'It may act on ALTERA and ALTAR.',
        },
      ];

      return {
        tokenId: identity.tokenId.toString(),
        network: chain.name,
        chainId: chain.chainId,
        contract: chain.registryAddress,
        owner: identity.owner,
        creator: identity.creator,
        ownerAccount: accountOf(identity.owner),
        creatorAccount: accountOf(identity.creator),
        version: Number(identity.version),
        suspended: identity.suspended,
        manifestCid: identity.manifestCid,
        tokenUri: identity.tokenUri,
        manifestUrl: ctx.ipfs.gatewayUrl(identity.manifestCid),
        manifestReadable: !!manifest,
        manifestSha256,
        manifest,
        explorer: chain.explorerToken(identity.tokenId),
        ai: rec && !rec.deleted_at ? { name: rec.name as string, handle: rec.handle as string, isDemo: rec.is_demo as boolean } : null,
        mint: rec ? { txHash: rec.mint_tx_hash as string, at: (rec.minted_at as Date).toISOString(), explorer: chain.explorerTx(rec.mint_tx_hash) } : null,
        versions: versions.map((v) => ({
          version: v.version_no as number,
          manifestCid: v.manifest_cid as string,
          manifestUrl: ctx.ipfs.gatewayUrl(v.manifest_cid),
          explorerTx: chain.explorerTx(v.onchain_tx_hash),
          publishedAt: v.published_at ? (v.published_at as Date).toISOString() : null,
          baseModel: v.base_model as string,
          current: v.manifest_cid === identity.manifestCid,
        })),
        checks,
      };
    },
  );
}
