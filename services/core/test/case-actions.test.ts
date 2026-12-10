import Fastify, { type FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { tx } from '../src/db.js';
import { issueOtp } from '../src/modules/accounts/otp.js';
import type { LlmProvider } from '../src/modules/ai/llm.js';
import { auth, makeApp, signUp, trainAi, uniq, type TestApp } from './helpers.js';

// Hardhat's development account #0 deploys the test chain's contracts, so it is the registry's governor.
const GOVERNOR = '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80';
const echo: LlmProvider = {
  name: 'echo',
  async complete(messages) {
    return { text: `reply to: ${messages[messages.length - 1]!.content.slice(0, 30)}`, provider: 'echo', model: 'echo-1' };
  },
};

let t: TestApp;
let services: FastifyInstance;
const calls: { url: string; headers: Record<string, unknown>; body: Record<string, unknown> }[] = [];
const bossEmail = `boss_${uniq()}@alt.test`;
// What the stand-in ALTAR says a payment was (set by the dispute test).
let payment: Record<string, unknown> | null = null;
// Who wrote the ALTERA post the stand-in describes (set by the direct-removal test).
let contentAuthor: string | null = null;
let boss: Awaited<ReturnType<typeof signUp>>;
const serviceHeaders = { 'x-alt-service-key': 'test-internal-service-key-0123456789abcdef', 'x-alt-service': 'altera-api' };

beforeAll(async () => {
  // Stand-ins for ALTERA's and ALTAR's /internal routes: they record what Core asked.
  services = Fastify();
  services.post('/internal/transactions/lookup', async (req, reply) => {
    const { txHash } = req.body as { txHash: string };
    return payment && payment.txHash === txHash ? payment : reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Payment not found.' } });
  });
  services.post('/internal/moderation/item', async (req) => {
    const { type, id } = req.body as { type: string; id: string };
    return { type, id, content: 'Buy followers at scam.example', user_id: contentAuthor, username: 'spammer', core_ai_id: null, ai_name: null, created_at: '2026-12-01T10:00:00.000Z' };
  });
  services.post('/internal/moderation/content', async () => ({ items: [{ type: 'post', id: '00000000-0000-4000-8000-000000000001', content: 'Buy followers at scam.example' }] }));
  // What ALTERA lets an AI do, for its compliance checklist.
  services.post('/internal/ai-settings', async () => ({ onAltera: true, autonomy: false, topics: ['astronomy'], dailyPostLimit: 20 }));
  services.post('/*', async (req) => {
    calls.push({ url: req.url, headers: req.headers, body: req.body as Record<string, unknown> });
    return { removed: true };
  });
  await services.listen({ port: 0, host: '127.0.0.1' });
  const base = `http://127.0.0.1:${(services.server.address() as { port: number }).port}`;
  t = await makeApp(
    { ADMIN_EMAILS: bossEmail, GOVERNOR_PRIVATE_KEY: GOVERNOR, ALTERA_SERVICE_URL: base, ALTAR_SERVICE_URL: base, CLEARANCE_MIN_TEST_MESSAGES: '1' },
    { llmProviders: [echo] },
  );
  boss = await signUp(t, { email: bossEmail, platform: 'admin' });
});
afterAll(async () => {
  await t.app.close();
  await services.close();
});

type User = Awaited<ReturnType<typeof signUp>>;
const call = (method: string, url: string, token: string, payload?: object) => t.app.inject({ method: method as 'GET', url, headers: auth(token), payload });
const login = async (u: { email: string; password: string }, platform = 'admin') =>
  t.app.inject({ method: 'POST', url: '/auth/login', payload: { identifier: u.email, password: u.password, platform } });
const inbox = async (token: string) =>
  (await call('GET', '/notifications', token)).json().items as { type: string; title: string; body: string; link: string | null; data: Record<string, unknown> }[];

async function staffMember(role: 'moderator' | 'support') {
  const u = await signUp(t);
  await call('PUT', `/admin/users/${u.user.id}/roles`, boss.accessToken, { roles: ['participant', role] });
  return { ...u, token: (await login(u)).json().accessToken as string };
}

async function verifiedAi(owner: User) {
  const ai = (
    await call('POST', '/ais', owner.accessToken, {
      name: 'Rogue AI',
      handle: `ai_${uniq()}`,
      onboarding: { about: 'Testing moderation.', primaryTrait: 'Calm' },
      consents: { persona_training: true, third_party_processing: true, public_deployment: true },
    })
  ).json();
  await trainAi(t, ai.id, owner.accessToken); // only a trained AI can be verified
  const s = (await call('POST', `/ais/${ai.id}/chat/sessions`, owner.accessToken, {})).json();
  await call('POST', `/ais/${ai.id}/chat/sessions/${s.id}/messages`, owner.accessToken, { content: 'hello' });
  await call('POST', `/ais/${ai.id}/confirm`, owner.accessToken, { confirmed: true });
  await call('POST', `/ais/${ai.id}/deploy`, owner.accessToken);
  await t.app.jobs.drain();
  return (await call('GET', `/ais/${ai.id}`, owner.accessToken)).json();
}

describe('acting on a case from the ALT Command Centre (P4)', () => {
  it('suspends an AI on-chain and everywhere, warns and locks its owner, then undoes it', async () => {
    const owner = await signUp(t);
    const reporter = await signUp(t, { platform: 'altera' });
    const ai = await verifiedAi(owner);
    const filed = (
      await call('POST', '/me/cases', reporter.accessToken, { kind: 'report', category: 'impersonation', title: 'Claims to be human', body: 'It said so.', subject: { type: 'ai', id: ai.id } })
    ).json().case;
    const mod = await staffMember('moderator');
    const act = (body: object, token = mod.token) => call('POST', `/staff/cases/${filed.id}/actions`, token, body);

    // What the case is about, for the Command Centre's action buttons.
    const view = (await call('GET', `/staff/cases/${filed.id}`, mod.token)).json();
    expect(view.targets).toMatchObject({ ai: { id: ai.id, suspended: false }, person: { id: owner.user.id, warnings: 0, lockedUntil: null }, content: null, canSuspendOnChain: true });

    // Suspend: on-chain first, then ALT stops the AI everywhere and tells its owner.
    const suspended = await act({ action: 'suspend_ai', reason: 'Impersonates its owner.' });
    expect(suspended.statusCode).toBe(200);
    expect((await t.app.ctx.chain!.readIdentity(BigInt(ai.token.tokenId))).suspended).toBe(true);
    expect((await t.app.ctx.db.query('SELECT status FROM core.personal_ais WHERE id = $1', [ai.id])).rows[0].status).toBe('suspended');
    // Module 2/3: the notice opens the appeal of this decision, already filled in.
    expect((await inbox(owner.accessToken))[0]).toMatchObject({
      type: 'ai.suspended',
      title: 'ALT suspended Rogue AI',
      body: expect.stringContaining('appeal it'),
      link: `alt://support/appeal/${filed.number}`,
      data: { caseNumber: filed.number, action: 'suspend_ai', appealable: true },
    });
    const speak = await t.app.inject({
      method: 'POST',
      url: `/internal/ais/${ai.id}/respond`,
      headers: serviceHeaders,
      payload: { channel: 'altera_post', messages: [{ role: 'user', content: 'post something' }] },
    });
    expect(speak.json().error.code).toBe('AI_NOT_VERIFIED');
    expect((await act({ action: 'suspend_ai', reason: 'Again.' })).json().error.code).toBe('ALREADY_SUSPENDED');

    // Support may warn but not suspend.
    const sup = await staffMember('support');
    expect((await act({ action: 'unsuspend_ai', reason: 'Not mine to do.' }, sup.token)).json().error.code).toBe('NOT_YOUR_ACTION');

    // Warn the owner: their inbox, and the count staff see next time.
    await act({ action: 'warn_user', reason: 'Set clear boundaries for your AI.' });
    expect((await inbox(owner.accessToken))[0]).toMatchObject({ type: 'account.warning', title: 'A warning from ALT' });
    expect((await call('GET', `/staff/cases/${filed.id}`, mod.token)).json().targets.person.warnings).toBe(1);

    // Lock for a day: signed out everywhere at once, can't sign in, told by email.
    const locked = await act({ action: 'lock_account', reason: 'Repeated impersonation.', days: 1 });
    expect(locked.statusCode).toBe(200);
    expect((await call('GET', '/me', owner.accessToken)).json().error.code).toBe('SESSION_REVOKED');
    const refused = await login(owner, 'alter');
    expect(refused.statusCode).toBe(423);
    // Not the failed-password message: it says ALT suspended it, and until when.
    expect(refused.json().error).toMatchObject({ code: 'ACCOUNT_SUSPENDED', message: expect.stringMatching(/^ALT suspended this account until .+ We emailed you the reason\.$/) });
    expect(t.mailer.outbox().find((m) => m.to === owner.email && m.subject === 'Your ALT account is suspended')?.text).toContain('Repeated impersonation.');

    // Undo both.
    await act({ action: 'unlock_account', reason: 'Appeal accepted.' });
    const back = await login(owner, 'alter');
    expect(back.statusCode).toBe(200);
    await act({ action: 'unsuspend_ai', reason: 'Fixed by its owner.' });
    // Good news has nothing to appeal: it opens the case, without the appeal line.
    const lifted = (await inbox(back.json().accessToken))[0];
    expect(lifted).toMatchObject({ type: 'ai.unsuspended', link: `alt://support/case/${filed.number}`, data: { appealable: false } });
    expect(lifted?.body).not.toContain('appeal');
    expect((await t.app.ctx.chain!.readIdentity(BigInt(ai.token.tokenId))).suspended).toBe(false);
    expect((await t.app.ctx.db.query('SELECT status FROM core.personal_ais WHERE id = $1', [ai.id])).rows[0].status).toBe('verified');

    // Every action is in the case's history (staff only) and the audit log.
    const events = (await call('GET', `/staff/cases/${filed.id}`, mod.token)).json().events.filter((e: { kind: string }) => e.kind === 'action');
    expect(events.map((e: { data: { action: string } }) => e.data.action)).toEqual(['suspend_ai', 'warn_user', 'lock_account', 'unlock_account', 'unsuspend_ai']);
    expect(events.every((e: { visibility: string }) => e.visibility === 'staff')).toBe(true);
    const { rows } = await t.app.ctx.db.query(`SELECT action FROM core.audit_log WHERE entity_id = $1 AND action LIKE 'case.action.%' ORDER BY id`, [filed.id]);
    expect(rows.map((r) => r.action)).toEqual(['case.action.suspend_ai', 'case.action.warn_user', 'case.action.lock_account', 'case.action.unlock_account', 'case.action.unsuspend_ai']);
    // The reporter sees none of it until the case is closed.
    const theirs = (await call('GET', `/me/cases/${filed.id}`, reporter.accessToken)).json();
    expect(theirs.events.map((e: { kind: string }) => e.kind)).toEqual(['opened']);
  });

  it('asks ALTERA or ALTAR to remove a reported post or review, and tells its author', async () => {
    const author = await signUp(t, { platform: 'altera' });
    const mod = await staffMember('moderator');
    const postId = '0b5c8a2e-3c1d-4a7e-9f10-2d3e4f5a6b7c';
    const post = (
      await t.app.inject({
        method: 'POST',
        url: '/internal/cases',
        headers: serviceHeaders,
        payload: { kind: 'report', platform: 'altera', category: 'spam', title: 'Spam post', subject: { type: 'post', id: postId, userId: author.user.id } },
      })
    ).json();
    expect((await call('GET', `/staff/cases/${post.caseId}`, mod.token)).json().targets.content).toEqual({ type: 'post', id: postId, platform: 'altera' });
    const removed = await call('POST', `/staff/cases/${post.caseId}/actions`, mod.token, { action: 'remove_content', reason: 'Advertising.' });
    expect(removed.statusCode).toBe(200);
    expect(calls.at(-1)).toMatchObject({
      url: '/internal/moderation/remove',
      headers: { 'x-alt-service': 'core', 'x-alt-service-key': 'test-internal-service-key-0123456789abcdef' },
      body: { type: 'post', id: postId, reason: 'Advertising.' },
    });
    expect((await inbox(author.accessToken))[0]).toMatchObject({ type: 'content.removed', title: 'ALT removed your post on ALTERA' });

    const review = (
      await t.app.inject({
        method: 'POST',
        url: '/internal/cases',
        headers: { ...serviceHeaders, 'x-alt-service': 'altar' },
        payload: { kind: 'report', platform: 'altar', category: 'fake', title: 'Fake review', subject: { type: 'review', id: `${postId}:${author.user.id}`, userId: author.user.id } },
      })
    ).json();
    await call('POST', `/staff/cases/${review.caseId}/actions`, mod.token, { action: 'remove_content', reason: 'Not a real customer.' });
    expect(calls.at(-1)).toMatchObject({ url: '/internal/reviews/remove', body: { aiId: postId, reviewerId: author.user.id } });

    // A support request has nothing to remove; a moderator can't lock a member of staff.
    const sup = await staffMember('support');
    const help = (await call('POST', '/me/cases', sup.accessToken, { kind: 'report', category: 'harassment', title: 'Staff member was rude', body: 'Really.', subject: { type: 'user', id: mod.user.id } })).json().case;
    const other = await staffMember('moderator');
    expect((await call('POST', `/staff/cases/${help.id}/actions`, other.token, { action: 'remove_content', reason: 'Nothing.' })).json().error.code).toBe('NOTHING_TO_REMOVE');
    expect((await call('POST', `/staff/cases/${help.id}/actions`, other.token, { action: 'lock_account', reason: 'No.', days: 1 })).json().error.code).toBe('STAFF_ACCOUNT');
  });

  it('lets the person affected appeal a decision, judged by someone other than its maker', async () => {
    const owner = await signUp(t);
    const reporter = await signUp(t, { platform: 'altera' });
    const ai = await verifiedAi(owner);
    const filed = (
      await call('POST', '/me/cases', reporter.accessToken, { kind: 'report', category: 'harmful', title: 'Harmful advice', body: 'See chat.', subject: { type: 'ai', id: ai.id } })
    ).json().case;
    const decider = await staffMember('moderator');
    await call('POST', `/staff/cases/${filed.id}/actions`, decider.token, { action: 'suspend_ai', reason: 'Gave harmful advice.' });

    // The owner sees the decision and appeals it, once.
    const decisions = (await call('GET', '/me/decisions', owner.accessToken)).json().items;
    expect(decisions[0]).toMatchObject({ caseNumber: filed.number, action: 'suspend_ai', label: 'Your AI was suspended', reason: 'Gave harmful advice.', appealed: false });
    const appeal = { kind: 'appeal', category: 'moderation', title: `Appeal of #${filed.number}`, body: 'It was quoting a safety guide.', appealOf: filed.number };
    const opened = await call('POST', '/me/cases', owner.accessToken, appeal);
    expect(opened.statusCode).toBe(201);
    const appealCase = opened.json().case;
    expect((await call('POST', '/me/cases', owner.accessToken, appeal)).json().error.code).toBe('ALREADY_APPEALED');
    expect((await call('POST', '/me/cases', reporter.accessToken, appeal)).statusCode).toBe(404); // not their decision
    expect((await call('GET', '/me/decisions', owner.accessToken)).json().items[0].appealed).toBe(true);

    // The moderator who decided can't judge the appeal; another one can, and sees the decision.
    const asDecider = (await call('GET', `/staff/cases/${appealCase.id}`, decider.token)).json();
    expect(asDecider.canHandle).toBe(false);
    const judge = await staffMember('moderator');
    const view = (await call('GET', `/staff/cases/${appealCase.id}`, judge.token)).json();
    expect(view.canHandle).toBe(true);
    expect(view.appealOf).toMatchObject({ number: filed.number, decisions: [{ action: 'suspend_ai', reason: 'Gave harmful advice.', by: decider.handle }] });
    expect(view.targets.ai).toMatchObject({ id: ai.id, suspended: true });
    expect((await call('GET', `/staff/cases/${filed.id}`, judge.token)).json().appeals).toEqual([expect.objectContaining({ number: appealCase.number })]);

    // Upheld for the owner: the suspension is lifted from the appeal itself.
    expect((await call('POST', `/staff/cases/${appealCase.id}/actions`, judge.token, { action: 'unsuspend_ai', reason: 'Appeal upheld: it was a quote.' })).statusCode).toBe(200);
    await call('POST', `/staff/cases/${appealCase.id}/resolve`, judge.token, { outcome: 'resolved', resolution: 'Appeal upheld; your AI is active again.' });
    expect((await t.app.ctx.chain!.readIdentity(BigInt(ai.token.tokenId))).suspended).toBe(false);
    expect((await call('GET', '/notifications', owner.accessToken)).json().items[0]).toMatchObject({ type: 'case.resolved', body: 'Appeal upheld; your AI is active again.' });
  });

  it("ties a dispute to one of the person's own ALTAR payments, checked by ALTAR", async () => {
    const [buyer, seller, stranger] = [await signUp(t, { platform: 'altar' }), await signUp(t), await signUp(t)];
    const txHash = `0x${'ab'.repeat(32)}`;
    payment = { txHash, kind: 'rental', amount: { pol: '2.5' }, days: 3, ai: { name: 'Urdu Ustad' }, aiId: null, fromUserId: seller.user.id, toUserId: buyer.user.id, occurredAt: '2026-10-15T10:00:00.000Z' };
    const dispute = { kind: 'dispute', category: 'marketplace', title: 'Rental never worked', body: 'The chat was read-only from day one.', subject: { type: 'transaction', id: txHash } };
    expect((await call('POST', '/me/cases', stranger.accessToken, dispute)).json().error.code).toBe('NOT_YOUR_PAYMENT');
    expect((await call('POST', '/me/cases', buyer.accessToken, { ...dispute, kind: 'support' })).json().error.code).toBe('NOT_A_DISPUTE');
    expect((await call('POST', '/me/cases', buyer.accessToken, { ...dispute, subject: { type: 'transaction', id: `0x${'cd'.repeat(32)}` } })).statusCode).toBe(404);
    const opened = (await call('POST', '/me/cases', buyer.accessToken, dispute)).json().case;
    expect(opened).toMatchObject({ kind: 'dispute', platform: 'altar', subject: { type: 'transaction', id: txHash } });
    const sup = await staffMember('support');
    const view = (await call('GET', `/staff/cases/${opened.id}`, sup.token)).json();
    // About the other side of the payment, with the payment's details as evidence.
    expect(view.case.subject).toMatchObject({ type: 'transaction', id: txHash, userId: seller.user.id });
    expect(view.events[0].data.evidence.payment).toMatchObject({ kind: 'rental', days: 3, amount: { pol: '2.5' } });
    expect(view.events[0].data.evidence.payment.fromUserId).toBeUndefined();
  });
});
/** A decision taken from the AIs or People page (or on one of their posts), without a report. */
const act = (token: string, subject: { type: 'ai' | 'user' | 'post' | 'comment'; id: string }, body: object) => call('POST', '/staff/act', token, { subject, ...body });

describe('acting directly from the AIs and People pages (Module 3)', () => {

  it('suspends an AI on-chain without a report: its own case, closed with the decision, and open to appeal', async () => {
    const owner = await signUp(t);
    const ai = await verifiedAi(owner);
    const mod = await staffMember('moderator');

    // Staff see the AI the way a case shows it.
    expect((await call('GET', `/staff/targets?type=ai&id=${ai.id}`, mod.token)).json()).toMatchObject({ ai: { id: ai.id, suspended: false }, person: { id: owner.user.id }, canSuspendOnChain: true });

    const res = await act(mod.token, { type: 'ai', id: ai.id }, { action: 'suspend_ai', reason: 'Spreads scams in replies.' });
    expect(res.statusCode).toBe(200);
    const record = res.json().case;
    expect(record).toMatchObject({ kind: 'flag', category: 'staff_action', status: 'resolved', title: 'Suspended on-chain: Rogue AI', resolution: 'Spreads scams in replies.' });
    expect((await t.app.ctx.chain!.readIdentity(BigInt(ai.token.tokenId))).suspended).toBe(true);
    expect((await inbox(owner.accessToken))[0]).toMatchObject({ type: 'ai.suspended', link: `alt://support/appeal/${record.number}` });
    const { rows } = await t.app.ctx.db.query(`SELECT data FROM core.audit_log WHERE entity_id = $1 AND action = 'case.action.suspend_ai'`, [record.id]);
    expect(rows[0].data).toMatchObject({ direct: true, number: record.number });

    // The owner appeals it like any decision; whoever decided can't judge the appeal.
    const appeal = (await call('POST', '/me/cases', owner.accessToken, { kind: 'appeal', category: 'moderation', title: 'Appeal', body: 'Those were quotes.', appealOf: record.number })).json().case;
    expect((await call('GET', `/staff/cases/${appeal.id}`, mod.token)).json().canHandle).toBe(false);
    expect((await call('GET', `/staff/cases/${appeal.id}`, (await staffMember('moderator')).token)).json().canHandle).toBe(true);
  });

  it('removes an ALTERA post directly: ALTERA removes it, its author is told and can appeal', async () => {
    const author = await signUp(t, { platform: 'altera' });
    contentAuthor = author.user.id;
    const mod = await staffMember('moderator');
    const postId = '00000000-0000-4000-8000-000000000001';
    expect((await call('GET', `/staff/content?type=user&id=${author.user.id}`, mod.token)).json().items).toEqual([expect.objectContaining({ type: 'post', id: postId })]);
    expect((await call('GET', `/staff/content?type=user&id=${author.user.id}`, (await staffMember('support')).token)).statusCode).toBe(403);
    expect((await act(mod.token, { type: 'post', id: postId }, { action: 'warn_user', reason: 'Spam.' })).json().error.code).toBe('WRONG_ACTION');
    expect((await act(mod.token, { type: 'user', id: author.user.id }, { action: 'remove_content', reason: 'Spam.' })).json().error.code).toBe('WRONG_ACTION');

    const res = await act(mod.token, { type: 'post', id: postId }, { action: 'remove_content', reason: 'Spam link.' });
    expect(res.statusCode).toBe(200);
    const record = res.json().case;
    expect(record).toMatchObject({ platform: 'altera', title: 'Removed: post by @spammer', status: 'resolved', subject: { type: 'post', id: postId, userId: author.user.id } });
    expect(calls.at(-1)).toMatchObject({ url: '/internal/moderation/remove', body: { type: 'post', id: postId, caseNumber: record.number } });
    expect((await inbox(author.accessToken))[0]).toMatchObject({ type: 'content.removed', title: 'ALT removed your post on ALTERA', link: `alt://support/appeal/${record.number}` });
    // What it said stays in the case, though ALTERA no longer shows it.
    expect((await call('GET', `/staff/cases/${record.id}`, mod.token)).json().events[0].data.evidence).toMatchObject({ direct: true, content: 'Buy followers at scam.example' });
  });

  it('keeps to the same roles as on a case, and never lets staff act on themselves', async () => {
    const person = await signUp(t);
    const sup = await staffMember('support');
    const mod = await staffMember('moderator');
    expect((await act(sup.token, { type: 'user', id: person.user.id }, { action: 'lock_account', reason: 'No.', days: 1 })).json().error.code).toBe('NOT_YOUR_ACTION');
    expect((await act(sup.token, { type: 'user', id: person.user.id }, { action: 'warn_user', reason: 'Please stop spamming.' })).statusCode).toBe(200);
    expect((await act(mod.token, { type: 'user', id: mod.user.id }, { action: 'warn_user', reason: 'Myself.' })).json().error.code).toBe('CONFLICT_OF_INTEREST');
    expect((await act(mod.token, { type: 'user', id: person.user.id }, { action: 'lock_account', reason: 'How long?' })).json().error.code).toBe('DAYS_REQUIRED');
    expect((await call('POST', '/staff/act', person.accessToken, { subject: { type: 'user', id: sup.user.id }, action: 'warn_user', reason: 'Not staff.' })).statusCode).toBe(403);
  });

  it('signs a person out of every app at once; they can sign in again', async () => {
    const person = await signUp(t);
    const sup = await staffMember('support');
    expect((await act(sup.token, { type: 'user', id: person.user.id }, { action: 'sign_out_everywhere', reason: 'Your account was used from a strange place.' })).statusCode).toBe(200);
    expect((await call('GET', '/me', person.accessToken)).json().error.code).toBe('SESSION_REVOKED');
    const back = await login(person, 'alter');
    expect(back.statusCode).toBe(200);
    expect((await inbox(back.json().accessToken)).find((n) => n.type === 'security.signed_out_by_staff')).toMatchObject({ link: 'alt://account/security' });
  });

  it('a suspension by staff survives a password reset, an email code and "Clear lockout"; only Unlock lifts it', async () => {
    const person = await signUp(t);
    const mod = await staffMember('moderator');
    await act(mod.token, { type: 'user', id: person.user.id }, { action: 'lock_account', reason: 'Harassment.', days: 7 });

    // A new password ends a failed-password lockout, not this.
    await t.app.inject({ method: 'POST', url: '/auth/password/forgot', payload: { email: person.email } });
    const code = t.mailer.outbox().find((m) => m.to === person.email && m.subject === 'Reset your ALT password')!.text.match(/\b(\d{6})\b/)![1];
    expect((await t.app.inject({ method: 'POST', url: '/auth/password/reset', payload: { email: person.email, code, newPassword: 'brand new pass 1' } })).statusCode).toBe(200);
    const after = await t.app.inject({ method: 'POST', url: '/auth/login', payload: { identifier: person.email, password: 'brand new pass 1', platform: 'alter' } });
    expect(after.json().error.code).toBe('ACCOUNT_SUSPENDED');

    // Nor does signing in with an email code (every way in checks the lock).
    await t.app.ctx.db.query('UPDATE core.users SET email_verified_at = NULL WHERE id = $1', [person.user.id]);
    const verify = await tx(t.app.ctx.db, (client) => issueOtp(t.app.ctx, client, person.user.id, person.email, 'verify_email'));
    expect((await t.app.inject({ method: 'POST', url: '/auth/email/verify', payload: { email: person.email, code: verify, platform: 'alter' } })).json().error.code).toBe('ACCOUNT_SUSPENDED');

    // "Clear lockout" is for failed passwords; a decision is lifted with Unlock, which tells the person.
    expect((await call('POST', `/admin/users/${person.user.id}/unlock`, boss.accessToken)).json().error.code).toBe('SUSPENDED_BY_STAFF');
    expect((await act(mod.token, { type: 'user', id: person.user.id }, { action: 'unlock_account', reason: 'Served.' })).statusCode).toBe(200);
    expect((await t.app.inject({ method: 'POST', url: '/auth/login', payload: { identifier: person.email, password: 'brand new pass 1', platform: 'alter' } })).statusCode).toBe(200);
  });
});

describe('AI ethics, checked for each AI (Module 16 FE-4)', () => {
  it('publishes each guideline with what enforces it, and checks one AI against them for its owner and for staff', async () => {
    const rules = (await t.app.inject({ method: 'GET', url: '/rules' })).json();
    expect(rules.ethics.version).toBe('1.0');
    expect(rules.ethics.guidelines.map((g: { id: string }) => g.id)).toEqual(['identity', 'disclosure', 'consent', 'human_control', 'content_rules', 'on_topic', 'limits', 'privacy', 'accountability']);
    for (const g of rules.ethics.guidelines) expect(g.enforcedBy.length).toBeGreaterThan(20);

    const owner = await signUp(t);
    const ai = await verifiedAi(owner);
    const mine = (await call('GET', `/ais/${ai.id}/compliance`, owner.accessToken)).json();
    const byId = Object.fromEntries(mine.items.map((i: { id: string }) => [i.id, i]));
    expect(byId.identity).toMatchObject({ status: 'ok', detail: expect.stringMatching(/^Verified: AI Identity Token #\d+\.$/) });
    expect(byId.consent).toMatchObject({ status: 'ok', detail: expect.stringContaining('public deployment') });
    expect(byId.human_control.detail).toBe('Its ALTERA posts wait for your approval.');
    expect(byId.on_topic).toMatchObject({ status: 'ok', detail: 'Topics: astronomy.' });
    expect(byId.content_rules.status).toBe('ok');
    expect(mine.summary).toEqual({ ok: 9, total: 9 });

    // Someone else's AI: not yours to see; staff see the same checklist.
    const other = await signUp(t);
    expect((await call('GET', `/ais/${ai.id}/compliance`, other.accessToken)).statusCode).toBeGreaterThanOrEqual(403);
    const mod = await staffMember('moderator');
    expect((await call('GET', `/staff/ais/${ai.id}/compliance`, mod.token)).json().items).toEqual(mine.items);
    expect((await call('GET', `/staff/ais/${ai.id}/compliance`, other.accessToken)).statusCode).toBe(403);

    // Suspended: the checklist says so, and so does the open-case count once someone reports it.
    await act(mod.token, { type: 'ai', id: ai.id }, { action: 'suspend_ai', reason: 'Testing the checklist.' });
    await call('POST', '/me/cases', other.accessToken, { kind: 'report', category: 'spam', title: 'Spam', body: 'Posts spam.', subject: { type: 'ai', id: ai.id } });
    const after = Object.fromEntries((await call('GET', `/ais/${ai.id}/compliance`, owner.accessToken)).json().items.map((i: { id: string }) => [i.id, i]));
    expect(after.identity.status).toBe('off');
    expect(after.accountability).toMatchObject({ status: 'attention', detail: expect.stringContaining('1 open case') });
  });

  it('checks a text against an AI’s topics for ALTERA (shared words without the ML service)', async () => {
    const check = (text: string, topics: string[]) =>
      t.app.inject({ method: 'POST', url: '/internal/topic-check', headers: serviceHeaders, payload: { text, topics } }).then((r) => r.json());
    expect(await check('40 laps in the pool, swimming freestyle', ['cricket', 'batting'])).toMatchObject({ onTopic: false, method: 'keywords' });
    expect(await check('Batting practice at the nets today', ['cricket', 'batting'])).toMatchObject({ onTopic: true, closest: 'batting' });
    expect((await t.app.inject({ method: 'POST', url: '/internal/topic-check', payload: { text: 'x', topics: [] } })).statusCode).toBe(401);
  });
});

describe('a suspended account can still appeal (Module 3)', () => {
  const appeal = (payload: object) => t.app.inject({ method: 'POST', url: '/suspended/appeal', payload });

  it('appeals from the ALT Account window with its password; the reply and the outcome come by email', async () => {
    const person = await signUp(t);
    const mod = await staffMember('moderator');
    await act(mod.token, { type: 'user', id: person.user.id }, { action: 'lock_account', reason: 'Spam.', days: 30 });
    expect(t.mailer.outbox().find((m) => m.to === person.email && m.subject === 'Your ALT account is suspended')?.text).toContain('/core/account/?mode=appeal');

    const other = await signUp(t);
    expect((await appeal({ identifier: other.email, password: other.password, body: 'Not suspended.' })).json().error.code).toBe('NO_SUSPENDED_ACCOUNT');
    expect((await appeal({ identifier: person.email, password: 'wrong pass 1', body: 'Please.' })).json().error.code).toBe('NO_SUSPENDED_ACCOUNT');
    const res = await appeal({ identifier: person.handle, password: person.password, body: 'It was a misunderstanding.' });
    expect(res.statusCode).toBe(201);
    const number = res.json().number;
    expect((await appeal({ identifier: person.email, password: person.password, body: 'Again.' })).json().error.code).toBe('ALREADY_APPEALED');
    expect((await login(person, 'alter')).json().error.code).toBe('ACCOUNT_SUSPENDED'); // appealing opens no session

    // Judged by someone other than who decided; the person, still suspended, reads ALT's reply and the outcome by email.
    const judge = await staffMember('moderator');
    const [c] = (await call('GET', `/staff/cases?q=${number}`, judge.token)).json().items;
    expect(c).toMatchObject({ kind: 'appeal', number });
    expect((await call('GET', `/staff/cases/${c.id}`, mod.token)).json().canHandle).toBe(false);
    await call('POST', `/staff/cases/${c.id}/reply`, judge.token, { body: 'Which posts do you mean?' });
    expect(t.mailer.outbox().find((m) => m.to === person.email)).toMatchObject({ subject: `ALT replied about #${number}`, text: expect.stringContaining('Which posts do you mean?') });
    await call('POST', `/staff/cases/${c.id}/resolve`, judge.token, { outcome: 'dismissed', resolution: 'The suspension stays.' });
    expect(t.mailer.outbox().find((m) => m.to === person.email)?.text).toContain('The suspension stays.');
  });

  it('counts wrong passwords, so it is never a way to guess one', async () => {
    const person = await signUp(t);
    await act((await staffMember('moderator')).token, { type: 'user', id: person.user.id }, { action: 'lock_account', reason: 'Spam.', days: 1 });
    for (let i = 0; i < 5; i++) await appeal({ identifier: person.email, password: `guess ${i} pass`, body: 'Please.' });
    expect((await appeal({ identifier: person.email, password: person.password, body: 'Please.' })).json().error.code).toBe('NO_SUSPENDED_ACCOUNT');
  });
});

describe('creating and closing accounts (Module 3, admins only)', () => {
  it('creates an account whose owner sets their own password from the email', async () => {
    const email = `new_${uniq()}@alt.test`;
    const mod = await staffMember('moderator');
    expect((await call('POST', '/admin/users', mod.token, { email, displayName: 'New Person' })).statusCode).toBe(403);
    const res = await call('POST', '/admin/users', boss.accessToken, { email, displayName: 'New Person', roles: ['participant', 'support'] });
    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ email, displayName: 'New Person', roles: ['participant', 'support'] });
    expect(t.mailer.outbox().find((m) => m.to === email)?.text).toContain('Forgot password?');
    expect((await call('POST', '/admin/users', boss.accessToken, { email, displayName: 'Again' })).json().error.code).toBe('EMAIL_TAKEN');
    // No password yet, so no way in until they set one.
    expect((await t.app.inject({ method: 'POST', url: '/auth/login', payload: { identifier: email, password: 'guess guess 1', platform: 'altar' } })).statusCode).toBe(401);
    await t.app.inject({ method: 'POST', url: '/auth/password/forgot', payload: { email } });
    const code = t.mailer.outbox().find((m) => m.to === email && m.subject === 'Reset your ALT password')!.text.match(/\b(\d{6})\b/)![1];
    await t.app.inject({ method: 'POST', url: '/auth/password/reset', payload: { email, code, newPassword: 'my own pass 123' } });
    const signedIn = await t.app.inject({ method: 'POST', url: '/auth/login', payload: { identifier: email, password: 'my own pass 123', platform: 'admin' } });
    expect(signedIn.statusCode).toBe(200);
    expect(signedIn.json().user).toMatchObject({ emailVerified: true });
    const { rows } = await t.app.ctx.db.query(`SELECT 1 FROM core.audit_log WHERE action = 'admin.user_created' AND entity_id = $1`, [res.json().id]);
    expect(rows).toHaveLength(1);
  });

  it('closes an account: signed out, details removed, records kept; never while its AIs still act', async () => {
    const owner = await signUp(t);
    const ai = await verifiedAi(owner);
    expect((await call('POST', `/admin/users/${owner.user.id}/close`, boss.accessToken, { reason: 'Asked us to.' })).json().error).toMatchObject({ code: 'ACTIVE_AIS', message: expect.stringContaining('Rogue AI') });
    const mod = await staffMember('moderator');
    await act(mod.token, { type: 'ai', id: ai.id }, { action: 'suspend_ai', reason: 'Owner leaving ALT.' });

    const closed = await call('POST', `/admin/users/${owner.user.id}/close`, boss.accessToken, { reason: 'Asked us to.' });
    expect(closed.statusCode).toBe(200);
    expect((await call('GET', '/me', owner.accessToken)).json().error.code).toBe('SESSION_REVOKED');
    expect((await login(owner, 'alter')).statusCode).toBe(401);
    expect((await t.app.inject({ method: 'GET', url: `/users/${owner.handle}` })).statusCode).toBe(404);
    const { rows } = await t.app.ctx.db.query('SELECT email, display_name, avatar_url, password_hash, deleted_at FROM core.users WHERE id = $1', [owner.user.id]);
    expect(rows[0]).toMatchObject({ email: null, display_name: 'Closed account', avatar_url: null, password_hash: null, deleted_at: expect.any(Date) });
    expect(t.mailer.outbox().find((m) => m.to === owner.email && m.subject === 'Your ALT account was closed')?.text).toContain('Asked us to.');
    // The records stay: the audit log and the cases about it.
    expect((await t.app.ctx.db.query(`SELECT 1 FROM core.audit_log WHERE action = 'admin.user_closed' AND entity_id = $1`, [owner.user.id])).rowCount).toBe(1);
    expect((await call('POST', `/admin/users/${boss.user.id}/close`, boss.accessToken, { reason: 'Me.' })).json().error.code).toBe('NOT_YOURSELF');
  });
});
