import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { server, parse, cleanVerdict } from './server.js';
import vercel from './api/[action].js';

const real = globalThis.fetch, sent = [];
let answer, down = [], silent = '';
process.env.GEMINI_API_KEY = 'test';
const gemini = text => Response.json({ candidates: [{ content: { parts: [{ text }] } }] });
globalThis.fetch = async (url, o) => {
  if (String(url).includes('wikipedia')) return Response.json({ query: { pages: { 1: { title: 'A', fullurl: 'https://a', extract: 'x' }, 2: { title: 'B', fullurl: 'https://b', extract: 'y' } } } });
  const body = JSON.parse(o.body), model = String(url).match(/models\/(.+):/)[1];
  if (body.system_instruction.parts[0].text.includes('keywords')) return gemini('homework');
  sent.push(body);
  if (model === silent) return new Promise((_, no) => o.signal.addEventListener('abort', () => no(o.signal.reason)));
  if (down.includes(model)) return new Response('high demand', { status: 503 });
  return typeof answer === 'number' ? new Response('no', { status: answer }) : gemini(JSON.stringify(answer));
};
await new Promise(r => server.listen(0, 'localhost', r));
test.after(() => server.close());
const base = { topic: 'Ban homework', side: 'agree', level: 'easy', turns: [] };
const call = async (name, body, type = 'application/json') => {
  const r = await real(`http://localhost:${server.address().port}/api/${name}`, { method: 'POST', headers: { 'content-type': type }, body: JSON.stringify(body) });
  return [r.status, await r.json()];
};

test('reply lists only the sources it used and alternates roles', async () => {
  answer = { reply: 'No.', used: [2] };
  const [status, body] = await call('reply', { ...base, facts: true, turns: [{ who: 'opp', text: 'a' }, { who: 'you', text: 'b' }] });
  assert.equal(status, 200);
  assert.deepEqual(body, { text: 'No.', sources: [{ title: 'B', url: 'https://b' }] });
  assert.deepEqual(sent.at(-1).contents.map(c => c.role), ['user', 'model', 'user']);
});
test('errors reach the page as codes', async () => {
  answer = 429; assert.deepEqual(await call('reply', base), [429, { code: 'busy' }]);
  answer = { nope: 1 }; assert.deepEqual(await call('reply', base), [502, { code: 'bad_answer' }]);
  assert.equal((await call('reply', base, 'text/plain'))[0], 415);
  assert.equal((await call('constructor', base))[0], 404);
  assert.equal((await call('verdict', base))[0], 400);
});
test('bad input and bad scores are refused', () => {
  for (const bad of [null, { ...base, level: 'toString' }, { ...base, turns: [{ who: 'you', text: 'x' }] }, { ...base, topic: ' ' }]) assert.throws(() => parse(bad));
  assert.throws(() => cleanVerdict({ scores: { logic: { score: 11 } } }));
});
test('a busy model hands over to the next one', async () => {
  answer = { reply: 'Still here.', used: [] }; down = ['gemini-3.8-flash', 'gemini-3.6-flash'];
  assert.deepEqual(await call('reply', base), [200, { text: 'Still here.', sources: [] }]);
  down.push('gemini-3.5-flash-lite');
  assert.deepEqual(await call('reply', base), [502, { code: 'ai_down' }]);
  down = [];
});
test('a silent model does not hold up the reply', async () => {
  answer = { reply: 'Second in line.', used: [] }; silent = 'gemini-3.5-flash-lite'; // it won the last test, so it goes first
  assert.equal((await call('reply', base))[1].text, 'Second in line.');
  silent = '';
});
test('the judge never sees a message the user could not answer yet', async () => {
  const score = { score: 5, why: 'x' };
  answer = { winner: 'you', scores: { logic: score, evidence: score, rebuttal: score, clarity: score } };
  const [status] = await call('verdict', { ...base, turns: [{ who: 'opp', text: 'a' }, { who: 'you', text: 'b' }, { who: 'opp', text: 'UNANSWERED' }] });
  assert.equal(status, 200);
  assert.ok(!JSON.stringify(sent.at(-1).contents).includes('UNANSWERED'));
});
test('it works the way Vercel runs it, with an hourly limit per visitor', async () => {
  process.env.VERCEL = '1'; answer = { reply: 'Hello from Vercel.', used: [] };
  const host = http.createServer(async (req, res) => { // Vercel hands over a request whose body is already read
    let raw = ''; for await (const c of req) raw += c;
    Object.defineProperty(req, 'body', { get: () => JSON.parse(raw) });
    vercel(req, res);
  });
  await new Promise(r => host.listen(0, 'localhost', r));
  const post = (body, ip = '1.1.1.1') => real(`http://localhost:${host.address().port}/api/reply?action=reply`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip }, body });
  try {
    assert.equal((await (await post(JSON.stringify(base))).json()).text, 'Hello from Vercel.');
    assert.equal((await post('{broken')).status, 400);
    let last; for (let i = 0; i < 60; i++) last = await post(JSON.stringify(base));
    assert.deepEqual([last.status, await last.json()], [429, { code: 'slow_down' }]);
    assert.equal((await post(JSON.stringify(base), '2.2.2.2')).status, 200);
  } finally { delete process.env.VERCEL; host.close(); }
});
