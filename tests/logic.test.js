'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Logic = require('../public/logic.js');

test('intent: express across languages', () => {
  for (const s of ['I have a complaint about the road', 'मेरी पेंशन नहीं मिल रही', 'আমার রেশন কার্ডে সমস্যা', 'bijli ki shikayat karni hai']) {
    assert.strictEqual(Logic.detectIntent(s), 'express', s);
  }
});

test('intent: understand across languages', () => {
  for (const s of ['Please explain this notice', 'यह नोटिस समझाइए', 'এই চিঠিটার মানে কী', 'yeh kagaz samjha do']) {
    assert.strictEqual(Logic.detectIntent(s), 'understand', s);
  }
});

test('intent: act across languages', () => {
  for (const s of ['How to apply for widow support', 'राशन कार्ड के लिए आवेदन कैसे करें', 'কোথায় আবেদন করব', 'apply kaise karein']) {
    assert.strictEqual(Logic.detectIntent(s), 'act', s);
  }
});

test('ambiguous requests return null so the app asks', () => {
  assert.strictEqual(Logic.detectIntent('hello'), null);
  assert.strictEqual(Logic.detectIntent(''), null);
});

test('topics cover domains beyond pension and never default to pension', () => {
  assert.strictEqual(Logic.detectTopic('The drain on our road is blocked'), 'municipal');
  assert.strictEqual(Logic.detectTopic('বিদ্যুৎ বিল অনেক বেশি এসেছে'), 'electricity');
  assert.strictEqual(Logic.detectTopic('राशन नहीं मिला'), 'ration');
  assert.strictEqual(Logic.detectTopic('বার্ধক্য ভাতা বন্ধ'), 'pension');
  assert.strictEqual(Logic.detectTopic('I need help with something'), 'general');
  assert.notStrictEqual(Logic.detectTopic('school admission'), 'pension');
});

test('facts are preserved exactly as written, including Bengali digits', () => {
  const doc = 'আপনার আবেদন নং PEN/2026/00123। শেষ তারিখ ১৫/১২/২০২৬। বকেয়া ১,০০০ টাকা।';
  const f = Logic.extractFacts(doc);
  assert.deepStrictEqual(f.dates, ['১৫/১২/২০২৬']);
  assert.deepStrictEqual(f.amounts, ['১,০০০ টাকা']);
  assert.deepStrictEqual(f.refs, ['PEN/2026/00123']);
  assert.strictEqual(f.deadline, '১৫/১২/২০২৬');
});

test('English notice with month names and rupees', () => {
  const f = Logic.extractFacts('Your ration card RC-7781234 will be cancelled. Submit documents on or before 10 January 2027. Fine: Rs. 500.');
  assert.deepStrictEqual(f.dates, ['10 January 2027']);
  assert.deepStrictEqual(f.amounts, ['Rs. 500']);
  assert.ok(f.refs.includes('RC-7781234'));
  assert.strictEqual(f.deadline, '10 January 2027');
});

test('Hindi notice with Devanagari digits', () => {
  const f = Logic.extractFacts('बिजली बिल ₹२,४५० है। अंतिम तिथि ०५-०१-२०२७ है।');
  assert.deepStrictEqual(f.amounts, ['₹२,४५०']);
  assert.deepStrictEqual(f.dates, ['०५-०१-२०२७']);
  assert.strictEqual(f.deadline, '०५-०१-२०२७');
});

test('no invented facts from plain text', () => {
  const f = Logic.extractFacts('Please come to the office with your papers.');
  assert.deepStrictEqual(f, { dates: [], amounts: [], refs: [], deadline: null });
});

test('everyday complaint wording routes to Express, not to the choice screen', () => {
  for (const said of ['My pension is not coming for three months', 'আমার পেনশন তিন মাস ধরে আসছে না',
    'मेरी पेंशन तीन महीने से नहीं आ रही', 'Meri pension teen mahine se nahi aa rahi', 'There is no water in our area since Monday']) {
    assert.strictEqual(Logic.detectIntent(said), 'express', said);
  }
});

test('topic without a clear request is still recognised', () => {
  assert.strictEqual(Logic.detectIntent('pension'), null);
  assert.strictEqual(Logic.detectTopic('pension'), 'pension');
});

test('text read from a photo is tidied without changing words', () => {
  const raw = '  GOVT OF WEST BENGAL \n\n\n|| ~~ \nRef:  PEN/2026/00123\r\n\n\nশেষ তারিখ ১৫/১২/২০২৬ ';
  assert.strictEqual(Logic.cleanOcrText(raw), 'GOVT OF WEST BENGAL\n\nRef: PEN/2026/00123\n\nশেষ তারিখ ১৫/১২/২০২৬');
  assert.strictEqual(Logic.cleanOcrText(''), '');
  assert.deepStrictEqual(Object.keys(Logic.OCR_LANGS).sort(), ['bn', 'en', 'hi', 'hinglish']);
});

test('"complain" and "complaint" both route to Express', () => {
  for (const said of ['I want to complain', 'I want to complain about the drain', 'I have a complaint']) {
    assert.strictEqual(Logic.detectIntent(said), 'express', said);
  }
});

test('situations in a notice: suspension, Aadhaar, fee, documents', () => {
  const notice = 'Your ration card will be suspended because your Aadhaar details are not linked. A late fee of Rs. 500 applies. Submit your documents on or before 10 January 2027 at this office.';
  assert.deepStrictEqual(Logic.detectSituations(notice), ['suspend', 'aadhaar', 'fee', 'documents']);
  assert.deepStrictEqual(Logic.detectSituations('আপনার আধার যুক্ত নেই, রেশন কার্ড বাতিল হবে।'), ['suspend', 'aadhaar']);
  assert.deepStrictEqual(Logic.detectSituations('Please visit the Block office'), []); // "Block office" and "অফিস" are not alarms
  assert.deepStrictEqual(Logic.detectSituations('অফিসে আসুন'), []);
});

test('dates on notices are read day first, in any script', () => {
  assert.deepStrictEqual(Logic.parseDate('10 January 2027'), { y: 2027, m: 1, d: 10 });
  assert.deepStrictEqual(Logic.parseDate('25/11/2026'), { y: 2026, m: 11, d: 25 });
  assert.deepStrictEqual(Logic.parseDate('১৫/১২/২০২৬'), { y: 2026, m: 12, d: 15 });
  assert.strictEqual(Logic.parseDate('31/02/2026'), null);
  assert.strictEqual(Logic.amountValue('Rs. 1,000'), 1000);
  assert.strictEqual(Logic.amountValue('১,০০০ টাকা'), 1000);
});

test('name, area and ward said in a complaint are picked out of the text', () => {
  const said = 'আমার নাম সৌমাল্য কুমার দে আমি। বিধাননগর এ থাকি যেটা কলকাতা 60 ফোরের আন্ডারে পড়ে। আমার এক্সাক্টলি ওয়ার্ড নম্বরটা এই মুহূর্তে বলছে না, হ্যাঁ, ওয়ার্ড নম্বর হলো 31 এবার। আমার রেশন দোকান হল বি জে মার্কেট তো আমি সেখানে থেকে রেশন নিই।';
  const d = Logic.extractDetails(said);
  assert.strictEqual(d.name, 'সৌমাল্য কুমার দে');
  assert.strictEqual(d.place, 'বিধাননগর');
  assert.strictEqual(d.ward, '31');
  assert.strictEqual(d.body, 'আমার রেশন দোকান হল বি জে মার্কেট তো আমি সেখানে থেকে রেশন নিই।');
  const en = Logic.extractDetails('My name is Ramesh Kumar. I live in Salt Lake, ward no 12. The drain is blocked for two weeks.');
  assert.deepStrictEqual([en.name, en.place, en.ward, en.body], ['Ramesh Kumar', 'Salt Lake', '12', 'The drain is blocked for two weeks.']);
  const hi = Logic.extractDetails('मेरा नाम सीता देवी है। मैं रामपुर में रहती हूँ। वार्ड नंबर 7 में पानी नहीं आ रहा।');
  assert.deepStrictEqual([hi.name, hi.place, hi.ward, hi.body], ['सीता देवी', 'रामपुर', '7', 'वार्ड नंबर 7 में पानी नहीं आ रहा।']);
  const none = Logic.extractDetails('The road near the school is broken.');
  assert.deepStrictEqual([none.name, none.place, none.ward, none.body], [null, null, null, 'The road near the school is broken.']);
});
