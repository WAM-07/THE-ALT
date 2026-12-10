import { randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { makeApp, signUp, uniq, type TestApp } from './helpers.js';

// Module 7 FE-4 and Modules 11–12: ALTAR's explore list is paged and ranked on the server, with published badge rules.

let t: TestApp;
beforeAll(async () => {
  t = await makeApp();
});
afterAll(async () => {
  await t.app.close();
});

const list = async (query: string) => (await t.app.inject({ method: 'GET', url: `/public/ais?${query}` })).json();

describe('ranking and badges on ALTAR (Module 7 FE-4)', () => {
  it('pages, sorts and badges verified AIs by the published rules, listed ones first by default', async () => {
    const db = t.app.ctx.db;
    const tag = `rk${uniq()}`;
    const u = await signUp(t);
    const buyers = [await signUp(t), await signUp(t), await signUp(t)];
    const ai = async (name: string, health: number, mintedDaysAgo: number) => {
      const id = randomUUID();
      await db.query(
        `INSERT INTO core.personal_ais (id, owner_id, creator_id, handle, name, status, health_score, category) VALUES ($1, $2, $2, $3, $4, 'verified', $5, 'education')`,
        [id, u.user.id, `${tag}_${name.toLowerCase()}`, `${tag} ${name}`, health],
      );
      await db.query(
        `INSERT INTO core.ai_identity_tokens (ai_id, token_id, chain_id, contract_address, creator_address, owner_address, mint_tx_hash, minted_at)
         VALUES ($1, $2, 31337, '0x0000000000000000000000000000000000000001', '0x0', '0x0', $3, now() - make_interval(days => $4))`,
        [id, BigInt(`0x${randomBytes(6).toString('hex')}`).toString(), `0x${randomBytes(32).toString('hex')}`, mintedDaysAgo],
      );
      return id;
    };
    const listed = async (id: string) =>
      db.query(`INSERT INTO altar.listings (ai_id, token_id, seller_id, sale_price_wei) VALUES ($1, 1, $2, 1000)`, [id, u.user.id]);
    const trade = async (id: string, daysAgo: number) =>
      db.query(
        `INSERT INTO altar.transactions (kind, ai_id, token_id, from_address, to_address, amount_wei, chain_id, tx_hash, log_index, block_number, occurred_at)
         VALUES ('sale', $1, 1, '0x0', '0x1', 1, 31337, $2, 0, 1, now() - make_interval(days => $3))`,
        [id, `0x${randomBytes(32).toString('hex')}`, daysAgo],
      );

    const star = await ai('Star', 95, 2); // new, high trust, top rated
    const seller = await ai('Seller', 70, 40); // trending
    const viewed = await ai('Viewed', 80, 40); // hot
    const hidden = await ai('Hidden', 99, 1); // not listed
    for (const id of [star, seller, viewed]) await listed(id);
    for (const b of buyers) await db.query(`INSERT INTO altar.reviews (ai_id, reviewer_id, rating, basis) VALUES ($1, $2, 5, 'bought')`, [star, b.user.id]);
    await trade(seller, 1);
    await trade(seller, 3);
    await trade(seller, 20); // older than 7 days: not counted
    for (let i = 0; i < 8; i++) await db.query(`INSERT INTO altar.ai_views (ai_id, viewer, hour) VALUES ($1, $2, date_trunc('hour', now()))`, [viewed, randomBytes(32).toString('hex')]);
    await db.query(`INSERT INTO core.interaction_log (ai_id, channel, provider, model, latency_ms) VALUES ($1, 'altar_trial', 'mock', 'mock', 900)`, [viewed]); // a chat = 3 views

    const page = await list(`page=1&limit=2&show=listed&sort=trending&q=${tag}`);
    expect(page).toMatchObject({ page: 1, limit: 2, total: 3, more: true, unlisted: 1, sort: 'trending' });
    expect(page.items.map((x: { id: string }) => x.id)).toEqual([seller, viewed]);
    expect(page.badges.map((b: { id: string }) => b.id)).toEqual(['trending', 'hot', 'top_rated', 'high_trust', 'new']);
    expect(page.items[0]).toMatchObject({ badges: ['trending'], market: { listed: true, tradesLast7Days: 2 } });
    expect(page.items[1]).toMatchObject({ badges: ['hot'], market: { viewsLast48Hours: 8, chatsLast48Hours: 1 } });
    const next = await list(`page=2&limit=2&show=listed&sort=trending&q=${tag}`);
    expect(next).toMatchObject({ more: false, items: [{ id: star, badges: ['top_rated', 'high_trust', 'new'], market: { rating: 5, reviews: 3 } }] });

    // Sorts follow their published rules; "all" shows unlisted AIs too.
    expect((await list(`page=1&sort=healthiest&show=all&q=${tag}`)).items.map((x: { id: string }) => x.id)).toEqual([hidden, star, viewed, seller]);
    expect((await list(`page=1&sort=hot&q=${tag}&show=listed`)).items[0].id).toBe(viewed);
    expect((await list(`page=1&sort=top_rated&q=${tag}&show=listed`)).items[0].id).toBe(star);
    expect((await list(`page=1&sort=newest&q=${tag}&show=all`)).items[0].id).toBe(hidden);
    expect((await list(`page=1&sort=nonsense`)).error.code).toBe('VALIDATION_ERROR');

    // A person's page asks for the AIs they made, or own.
    expect((await list(`page=1&show=all&creator=${u.handle}`)).total).toBe(4);
    expect((await list(`page=1&show=all&owner=${buyers[0]!.handle}`)).total).toBe(0);

    // The old form (no page) still returns the plain list other apps use.
    expect(Array.isArray(await list(`q=${tag}`))).toBe(true);

    // Creators are paged too.
    const creators = (await t.app.inject({ method: 'GET', url: '/public/creators?page=1&limit=48' })).json();
    expect(creators.items.find((c: { id: string }) => c.id === u.user.id)).toMatchObject({ ais: 4, tradesLast7Days: 2 });
    expect(creators).toMatchObject({ page: 1, total: expect.any(Number) });
  });
});
