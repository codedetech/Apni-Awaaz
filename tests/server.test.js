'use strict';
const test = require('node:test');
const assert = require('node:assert');
const server = require('../server.js');

let base;
test.before(() => new Promise((r) => server.listen(0, () => { base = `http://localhost:${server.address().port}`; r(); })));
test.after(() => new Promise((r) => server.close(r)));

test('home page loads without any .env or keys', async () => {
  const res = await fetch(base + '/');
  assert.strictEqual(res.status, 200);
  assert.match(await res.text(), /id="app"/);
});

test('path traversal is blocked', async () => {
  const res = await fetch(base + '/..%2fserver.js');
  assert.notStrictEqual(res.status, 200);
});

test('narration validates input', async () => {
  const bad = await fetch(base + '/narration', { method: 'POST', body: JSON.stringify({ text: 'hi', lang: 'fr' }) });
  assert.strictEqual(bad.status, 400);
  const empty = await fetch(base + '/narration', { method: 'POST', body: JSON.stringify({ text: '', lang: 'bn' }) });
  assert.strictEqual(empty.status, 400);
});

test('narration returns audio, or an honest 503 when espeak-ng is missing', async () => {
  const res = await fetch(base + '/narration', { method: 'POST', body: JSON.stringify({ text: 'বলুন, আমি শুনছি।', lang: 'bn' }) });
  assert.ok([200, 503].includes(res.status));
  if (res.status === 200) assert.strictEqual(res.headers.get('content-type'), 'audio/wav');
});
