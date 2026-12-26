import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { BubbleWhats, BubbleWhatsAccount, BubbleWhatsError, verifyWebhook, endpoints } from './index.js';
import { main } from './cli.js';

const fakeFetch = (reply = { status: true, response: { ok: 1 } }, code = 200) => {
  const calls = [];
  const fn = async (url, init) => { calls.push({ url, init }); return { ok: code < 400, status: code, text: async () => JSON.stringify(reply) }; };
  fn.calls = calls; return fn;
};

test('POST routes send JSON with the device token', async () => {
  const fetch = fakeFetch();
  const bw = new BubbleWhats({ id: 4507, token: 'tok', fetch });
  const result = await bw.sendMessage({ jid: '5511999999999', message: 'Oi' });
  assert.deepEqual(result, { status: true, response: { ok: 1 } });
  assert.equal(fetch.calls[0].url, 'https://4507.bubblewhats.com/send-message');
  assert.equal(fetch.calls[0].init.method, 'POST');
  assert.equal(fetch.calls[0].init.headers.Authorization, 'tok');
  assert.deepEqual(JSON.parse(fetch.calls[0].init.body), { jid: '5511999999999', message: 'Oi' });
});

test('GET routes use the query string', async () => {
  const fetch = fakeFetch();
  await new BubbleWhats({ id: 1, token: 't', fetch }).groupInviteLink({ groupId: '123@g.us', skip: undefined });
  assert.equal(fetch.calls[0].url, 'https://1.bubblewhats.com/group-invite-link?groupId=123%40g.us');
  assert.equal(fetch.calls[0].init.body, undefined);
});

test('errors carry the HTTP status and the API message', async () => {
  const bw = new BubbleWhats({ id: 1, token: 't', fetch: fakeFetch({ status: false, response: 'jid is required' }, 422) });
  await assert.rejects(bw.sendMessage({}), err => err instanceof BubbleWhatsError && err.status === 422 && /jid is required/.test(err.message));
  const soft = new BubbleWhats({ id: 1, token: 't', fetch: fakeFetch({ status: false, response: 'not connected' }) });
  await assert.rejects(soft.status(), /not connected/);
});

test('account client sends the Plan Token', async () => {
  const fetch = fakeFetch();
  await new BubbleWhatsAccount({ planToken: 'pt', fetch }).create({ ID: '9001', email: 'a@b.c' });
  assert.equal(fetch.calls[0].url, 'https://app.bubblewhats.com/api/devices/create');
  assert.deepEqual(JSON.parse(fetch.calls[0].init.body), { planToken: 'pt', ID: '9001', email: 'a@b.c' });
});

test('every route has a unique method name', () => {
  const names = endpoints.device.map(e => e.name);
  assert.equal(new Set(names).size, names.length);
  for (const name of names) assert.equal(typeof BubbleWhats.prototype[name], 'function');
});

test('verifyWebhook accepts the right signature and rejects old or wrong ones', () => {
  const secret = 'whsec_test', body = '{"event":"message.received"}', now = 1_766_000_000_000, ts = String(now / 1000);
  const sig = 'sha256=' + createHmac('sha256', secret).update(`${ts}.${body}`).digest('hex');
  const headers = { 'X-BubbleWhats-Timestamp': ts, 'X-BubbleWhats-Signature': sig };
  assert.equal(verifyWebhook({ secret, headers, body, now }), true);
  assert.equal(verifyWebhook({ secret, headers, body: Buffer.from(body), now }), true);
  assert.equal(verifyWebhook({ secret: 'other', headers, body, now }), false);
  assert.equal(verifyWebhook({ secret, headers, body: body + ' ', now }), false);
  assert.equal(verifyWebhook({ secret, headers, body, now: now + 301_000 }), false);
});

test('CLI send and call', async () => {
  const fetch = fakeFetch();
  globalThis.fetch = fetch;
  const lines = [], out = { log: l => lines.push(l), error: l => lines.push(l) };
  assert.equal(await main(['send', '5511', 'Olá', 'mundo'], { BUBBLEWHATS_ID: '7', BUBBLEWHATS_TOKEN: 't' }, out), 0);
  assert.deepEqual(JSON.parse(fetch.calls[0].init.body), { jid: '5511', message: 'Olá mundo' });
  await main(['call', 'send-poll', '--jid', '5511', '--pollName', 'Lunch?', '--json', '{"options":["A","B"]}'], { BUBBLEWHATS_ID: '7', BUBBLEWHATS_TOKEN: 't' }, out);
  assert.equal(fetch.calls[1].url, 'https://7.bubblewhats.com/send-poll');
  assert.deepEqual(JSON.parse(fetch.calls[1].init.body), { options: ['A', 'B'], jid: '5511', pollName: 'Lunch?' });
  assert.equal(await main(['status'], {}, out), 2);
});
