// Checks that every showcase AI really answers: each owner asks their AI a couple of questions about
// what it knows (the trained, live version), plus one question through ALT Chat. Prints who answered
// (provider:model), how long it took and the start of each reply, and fails if any reply is missing or
// came from the offline stand-in ("mock").
//
// Run it while `npm run demo` is running:   node scripts/check-ais.mjs [http://localhost:8080]
// It adds one conversation per AI to its owner's history (and one ALT Chat message), so back up the
// demo first and restore it afterwards (docs/owner-guide.md, "Back up and restore the demo").
// It paces itself (one question every few seconds) to stay inside Gemini's free-tier limit.
import { DEMO_PASSWORD } from './seed-demo.mjs';

const gateway = (process.argv[2] || 'http://localhost:8080').replace(/\/$/, '');
const GAP_MS = 7_000;

const CHECKS = [
  { owner: 'wamiq@demo.alt', handle: 'wamiq.alt', ask: ['What is the update on your part of the project?', 'Which modules are yours?'] },
  { owner: 'soban@demo.alt', handle: 'soban.alt', ask: ['What is the update on your part of the project?', 'What does ALTAR do?'] },
  { owner: 'tayyab@demo.alt', handle: 'tayyab.alt', ask: ['What is the update on your part of the project?', 'What is ALTERA?'] },
  { owner: 'library@demo.alt', handle: 'the.bard', ask: ['What is love?', 'Are you a real person?'] },
  { owner: 'library@demo.alt', handle: 'shaheen.iqbal', ask: ['What is khudi?', 'Mujhe himmat par ek sher sunao.'] },
  { owner: 'library@demo.alt', handle: 'miss.austen', ask: ['Should I marry for money or for love?'] },
  { owner: 'library@demo.alt', handle: 'baker.street', ask: ['How do you solve a case?'] },
  { owner: 'library@demo.alt', handle: 'wilde.wit', ask: ['What do you think of hard work?'] },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function call(method, path, token, body) {
  const res = await fetch(gateway + path, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, data: text ? JSON.parse(text) : null };
}
const tokens = {};
async function signIn(identifier) {
  tokens[identifier] ??= (await call('POST', '/core/auth/login', null, { identifier, password: DEMO_PASSWORD, platform: 'alter', deviceName: 'AI check' })).data?.accessToken;
  if (!tokens[identifier]) throw new Error(`could not sign in as ${identifier}`);
  return tokens[identifier];
}

const results = [];
const record = (r) => {
  results.push(r);
  const mark = r.ok ? 'PASS' : 'FAIL';
  console.log(`${mark}  @${r.handle.padEnd(14)} ${String(r.ms ?? '-').padStart(5)} ms  ${String(r.model ?? '-').padEnd(30)} ${r.question}`);
  console.log(`      ${(r.reply ?? r.error ?? '').replace(/\s+/g, ' ').slice(0, 160)}`);
};

for (const c of CHECKS) {
  const token = await signIn(c.owner);
  const ai = (await call('GET', `/core/public/ais/${c.handle}`)).data;
  if (!ai?.id) {
    record({ handle: c.handle, question: '(find the AI)', ok: false, error: 'not found in this demo' });
    continue;
  }
  const session = (await call('POST', `/core/ais/${ai.id}/chat/sessions`, token, { title: 'AI check' })).data;
  for (const question of c.ask) {
    const started = Date.now();
    const res = await call('POST', `/core/ais/${ai.id}/chat/sessions/${session.id}/messages`, token, { content: question, version: 'current' });
    const reply = res.data?.reply ?? res.data?.assistant ?? res.data;
    const text = reply?.content ?? '';
    const model = reply?.model ?? null;
    const ok = res.status < 300 && text.length > 0 && !/^mock:|\[mock/.test(`${model} ${text}`);
    record({ handle: c.handle, question, ok, ms: Date.now() - started, model, reply: text, error: res.status >= 300 ? `HTTP ${res.status}: ${JSON.stringify(res.data?.error ?? res.data).slice(0, 200)}` : undefined });
    await sleep(GAP_MS);
  }
}

// ALT Chat: Wamiq asks Soban's AI in his chat with Soban (Soban's AI answers by itself).
{
  const wamiq = await signIn('wamiq@demo.alt');
  const chat = (await call('POST', '/core/chats', wamiq, { handle: 'soban' })).data;
  const question = '@soban.alt what is the update on your part of the project?';
  const started = Date.now();
  const sent = await call('POST', `/core/chats/${chat.id}/messages`, wamiq, { content: question });
  let answer = null;
  for (let i = 0; i < 20 && !answer; i++) {
    const msgs = (await call('GET', `/core/chats/${chat.id}`, wamiq)).data?.messages ?? [];
    answer = msgs.filter((m) => m.author?.ai?.handle === 'soban.alt').at(-1) ?? null;
    if (!answer) await sleep(1_000);
  }
  record({ handle: 'soban.alt', question: `ALT Chat: ${question}`, ok: sent.status < 300 && Boolean(answer?.content), ms: Date.now() - started, model: answer?.model ?? '(ALT Chat)', reply: answer?.content, error: sent.status >= 300 ? `HTTP ${sent.status}` : answer ? undefined : 'no reply from the AI' });
}

const failed = results.filter((r) => !r.ok).length;
const times = results.filter((r) => r.ok && typeof r.ms === 'number').map((r) => r.ms).sort((a, b) => a - b);
const pct = (p) => times[Math.min(times.length - 1, Math.floor((times.length - 1) * p))];
console.log(`\n${results.length - failed}/${results.length} passed; reply time median ${pct(0.5)} ms, slowest ${times.at(-1)} ms`);
process.exit(failed ? 1 : 0);
