'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const L = require('../public/locales.js');

// Every language in locales.js is checked automatically, including ones added later.
const LANGS = Object.keys(L);
const vars = (s) => (s.match(/\{(\w+)\}/g) || []).sort().join(',');

test('every locale has exactly the same keys', () => {
  const base = Object.keys(L.en).sort();
  for (const lang of LANGS) {
    assert.deepStrictEqual(Object.keys(L[lang]).sort(), base, `key mismatch in ${lang}`);
  }
});

test('no empty messages', () => {
  for (const lang of LANGS) for (const [k, v] of Object.entries(L[lang])) {
    assert.ok(typeof v === 'string' && v.trim().length > 0, `${lang}.${k} is empty`);
  }
});

test('variables match across locales', () => {
  for (const key of Object.keys(L.en)) for (const lang of LANGS) {
    assert.strictEqual(vars(L[lang][key]), vars(L.en[key]), `${lang}.${key} variables differ`);
  }
});

test('brand is defined once, in English', () => {
  assert.strictEqual(L.BRAND.name, 'Apni Awaaz');
  assert.strictEqual(L.BRAND.tagline, 'Understand. Express. Act.');
  assert.ok(LANGS.length >= 4 && !LANGS.includes('BRAND'));
});

test('no language table defines or translates the product name', () => {
  // Known wrong forms in Indian scripts, plus the literal name (it must come from {brand}).
  const badName = /আপনার আওয়াজ|আপনি আওয়াজ|अपनी आवाज़|अपनी आवाज|ਆਪਣੀ ਆਵਾਜ਼|अपनी अवाज़|Apni Awaaz/;
  for (const lang of LANGS) {
    assert.ok(!('brand.displayName' in L[lang]) && !('brand.tagline' in L[lang]), `${lang} defines its own brand`);
    for (const [k, v] of Object.entries(L[lang])) {
      assert.ok(!badName.test(v), `${lang}.${k} writes the product name directly; use {brand}`);
    }
  }
});

test('messages that introduce the product use {brand} in every language', () => {
  for (const key of ['onboarding.intro', 'page.title', 'safety.notGovernment']) {
    for (const lang of LANGS) assert.ok(L[lang][key].includes('{brand}'), `${lang}.${key} must use {brand}`);
  }
});

test('forbidden translations never appear anywhere', () => {
  const forbidden = ['আপনি আওয়াজ', 'কেসের ইতিহাস', 'কাগজের কথা পড়ুন', 'এগিয়ে যান'];
  const files = ['public/locales.js', 'public/app.js', 'public/index.html', 'README.md'];
  for (const f of files) {
    const text = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    for (const bad of forbidden) {
      // README and the style guide may quote them as examples only inside the "Do not use" table.
      if (f === 'README.md') continue;
      assert.ok(!text.includes(bad), `${f} contains forbidden phrase ${bad}`);
    }
  }
});

test('Bengali voice prompts ask the user to speak, not to write', () => {
  for (const key of ['voice.startSpeaking', 'voice.listening', 'voice.continueSpeaking', 'grievance.describeByVoice', 'voice.retryRecognition']) {
    assert.ok(!/লিখুন|লিখে/.test(L.bn[key]), `bn.${key} mixes a writing instruction into a voice prompt`);
    assert.ok(!/लिखिए|लिखकर/.test(L.hi[key]), `hi.${key} mixes a writing instruction into a voice prompt`);
  }
});

test('regional locales are not English copies', () => {
  for (const lang of ['bn', 'hi']) {
    const same = Object.keys(L.en).filter((k) => L[lang][k] === L.en[k] && !/pgportal|^language\.name$/.test(k));
    assert.deepStrictEqual(same, [], `${lang} has untranslated keys`);
  }
});

test('app.js contains no hard-coded Bengali or Devanagari text', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');
  assert.ok(!/[\u0980-\u09FF\u0900-\u097F]/.test(src), 'app.js has hard-coded regional text');
});

test('every t() key used in app.js exists', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');
  const used = [...src.matchAll(/\bt\('([a-zA-Z.]+)'/g)].map((m) => m[1]).filter((k) => !k.endsWith('.'));
  for (const k of used) assert.ok(k in L.en, `missing key ${k}`);
  // Keys built dynamically: topics, intents, case kinds, act domains.
  for (const tp of ['pension', 'ration', 'municipal', 'electricity', 'general']) {
    assert.ok(`topic.${tp}` in L.en && `act.domain.${tp}` in L.en);
  }
  for (const k of ['understand', 'express', 'act']) {
    assert.ok(`home.${k}` in L.en && `home.${k}Hint` in L.en && `cases.kind.${k}` in L.en);
  }
});
