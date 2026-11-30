/*
 * Takes the README screenshots from the running app, using the Microsoft Edge installed on this PC.
 *
 *   npm install --no-save puppeteer-core
 *   npm start                                  (in another terminal)
 *   node scripts/take-screenshots.js           (BASE_URL=http://localhost:3010 to use another port)
 *
 * Uses a fresh browser profile with the language set to bn-IN, so the app starts as a first-time Bengali visitor.
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const puppeteer = require('puppeteer-core');

const EDGE = process.env.EDGE_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const OUT = path.join(__dirname, '..', 'docs', 'screenshots');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'apni-awaaz-shots-'));
  const browser = await puppeteer.launch({
    executablePath: EDGE,
    headless: true,
    userDataDir: profile,
    args: ['--lang=bn-IN', '--accept-lang=bn-IN,bn', '--no-first-run', '--no-default-browser-check'],
    defaultViewport: { width: 400, height: 860, deviceScaleFactor: 1 }
  });
  try {
    const page = await browser.newPage();
    await page.setExtraHTTPHeaders({ 'Accept-Language': 'bn-IN,bn;q=0.9' });
    // Make sure the app sees Bengali as the browser language, whatever the headless build reports.
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, 'language', { get: () => 'bn-IN' });
      Object.defineProperty(navigator, 'languages', { get: () => ['bn-IN', 'bn'] });
    });

    const act = async (name, extra) => {
      const sel = '[data-act="' + name + '"]' + (extra || '');
      await page.waitForSelector(sel);
      await page.$eval(sel, (el) => el.click());
      await wait(500);
    };
    const shot = async (file, scrollTo) => {
      await page.evaluate((sel) => {
        const toast = document.getElementById('toast');
        if (toast) toast.style.display = 'none';
        if (sel) { const el = document.querySelector(sel); if (el) el.scrollIntoView({ block: 'start' }); }
        else window.scrollTo(0, 0);
      }, scrollTo || null);
      await wait(400);
      await page.screenshot({ path: path.join(OUT, file) });
      console.log('saved', file);
    };
    const typeInto = async (sel, text) => {
      await page.waitForSelector(sel);
      await page.$eval(sel, (el) => { el.value = ''; el.focus(); });
      await page.type(sel, text);
    };

    await page.goto(BASE_URL, { waitUntil: 'networkidle0' });
    await page.evaluate(() => document.fonts.ready);
    await wait(800);
    await shot('01-tap-to-hear.png');

    await act('start');
    await shot('02-language-question.png');

    await act('languages');
    await shot('03-choose-language.png');

    await act('pick-lang', '[data-lang="bn"]');
    await act('pick-confirm');
    await shot('04-language-confirmed.png');

    await act('guide-start');
    await shot('05-guide-speak.png');

    await act('home');
    await shot('06-home.png');

    await page.$eval('.type-box summary', (el) => el.click());
    await typeInto('#typed', 'আমার পাড়ার রাস্তার নর্দমা বন্ধ, অভিযোগ করতে চাই');
    await act('send-typed');
    await typeInto('#name', 'Soumalya De');
    await act('make-draft');
    await wait(800);
    await shot('07-complaint-draft.png', '.ok');
    await act('save-draft'); // so Saved work is not empty later

    await act('home');
    await act('intent', '[data-kind="understand"]');
    await typeInto('#doc-text', 'আপনার বার্ধক্য ভাতার আবেদন নং PEN/2026/00123। শেষ তারিখ ১৫/১২/২০২৬-এর মধ্যে নথি জমা দিন। বকেয়া ১,০০০ টাকা।');
    await act('explain');
    await shot('08-paper-explained.png', '#doc-text');
    await act('save-doc');

    await act('doc-next');
    await shot('09-next-steps.png');
    await act('save-act');

    await page.$eval('#lang-btn', (el) => el.click());
    await wait(500);
    await act('languages');
    await act('pick-lang', '[data-lang="hi"]');
    await act('pick-confirm');
    await act('home');
    await act('cases');
    await shot('10-saved-work-hindi.png');
  } finally {
    await browser.close();
    fs.rmSync(profile, { recursive: true, force: true });
  }
})().catch((err) => { console.error(err); process.exit(1); });
