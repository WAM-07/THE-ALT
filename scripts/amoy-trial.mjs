// A small end-to-end check of ALT on Polygon Amoy: a new person creates an AI in ALTER, trains it
// (simulated training in development) and verifies it, which mints its AI Identity Token on Amoy.
// Run with ALT running on Amoy (`CHAIN_MODE=amoy npm run dev` in another window), then:
//   node scripts/amoy-trial.mjs
// It spends the relayer's test POL for one mint (about 0.01 POL) and prints the token and its explorer link.
import { CONSENTS, demoClient } from './seed-demo.mjs';

const gateway = process.env.ALT_GATEWAY_URL || 'http://localhost:8080';
const { call, signUp, sleep } = demoClient(gateway);

const health = (await call('GET', '/core/chain')).data;
if (health?.chainId !== 80002) throw new Error(`ALT is not on Amoy (chain ${health?.chainId}); start it with CHAIN_MODE=amoy npm run dev`);

const stamp = Date.now().toString(36);
const token = await signUp({ email: `amoy-trial-${stamp}@test.alt`, handle: `amoy_${stamp}`, name: 'Amoy Trial' });
const ai = (await call('POST', '/core/ais', token, {
  name: 'Amoy Trial AI',
  handle: `amoy.trial.${stamp}`,
  description: 'A test AI that proves ALT mints identity tokens on Polygon Amoy.',
  category: 'other',
  onboarding: { about: 'A test account for the public test network.', pronouns: 'They/Them', roles: ['Tester'], primaryTrait: 'Curious' },
  consents: CONSENTS,
})).data;
await call('POST', `/core/ais/${ai.id}/datasets`, token, { title: 'About me', category: 'personality', text: 'I test ALT on the Polygon Amoy network and write short, plain answers.' });
const session = (await call('POST', `/core/ais/${ai.id}/chat/sessions`, token, {})).data;
for (const content of ['Hello!', 'What do you do?', 'Say one line about blockchains.']) await call('POST', `/core/ais/${ai.id}/chat/sessions/${session.id}/messages`, token, { content });

const job = (await call('POST', `/core/ais/${ai.id}/trainings`, token)).data;
for (let i = 0; ; i++) {
  const now = (await call('GET', `/core/ais/${ai.id}/trainings`, token)).data.find((j) => j.id === job.id);
  if (now?.status === 'completed') break;
  if (now?.status === 'failed' || i > 240) throw new Error(`training did not finish: ${now?.status} ${now?.error ?? ''}`);
  await sleep(500);
}
await call('POST', `/core/ais/${ai.id}/confirm`, token, { confirmed: true });
const started = Date.now();
await call('POST', `/core/ais/${ai.id}/deploy`, token);
let now;
for (let i = 0; i < 180; i++) {
  now = (await call('GET', `/core/ais/${ai.id}`, token)).data;
  if (now.status !== 'minting') break;
  await sleep(2000);
}
console.log(JSON.stringify({ ai: now.handle, status: now.status, seconds: Math.round((Date.now() - started) / 1000), token: now.token }, null, 2));
