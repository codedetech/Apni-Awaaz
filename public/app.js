/*
 * Apni Awaaz client. No user-facing text is written here: every string comes from locales.js via t().
 */
(function () {
  'use strict';

  var L = window.LOCALES;
  var Logic = window.ApniLogic;
  var LANGS = ['bn', 'hi', 'en', 'hinglish'];
  // Speech recognition / synthesis locales. Hinglish has no standard speech locale; en-IN gives Roman-script output.
  var SPEECH = { en: 'en-IN', bn: 'bn-IN', hi: 'hi-IN', hinglish: 'en-IN' };
  var HTML_LANG = { en: 'en-IN', bn: 'bn-IN', hi: 'hi-IN', hinglish: 'hi-Latn-IN' };
  var INTL = { en: 'en-IN', bn: 'bn-IN', hi: 'hi-IN', hinglish: 'en-IN' };
  var CASES_KEY = 'apniAwaaz.cases.v1';
  var LANG_KEY = 'apniAwaaz.lang.v1';

  var state = { lang: 'en', screen: 'onboarding', ctx: {} };
  var app = document.getElementById('app');

  /* ---------- storage ---------- */
  var store = {
    get: function (k, fallback) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };

  /* ---------- i18n ---------- */
  function t(key, vars, lang) {
    var table = L[lang || state.lang] || L.en;
    var s = table[key];
    if (s === undefined) { console.warn('[i18n] missing key', key, lang || state.lang); return '⟦' + key + '⟧'; }
    vars = Object.assign({ brand: L.BRAND.name }, vars || {});
    s = s.replace(/\{(\w+)\}/g, function (m, n) { return vars[n] !== undefined ? vars[n] : m; });
    return s;
  }
  function formatList(items) {
    try { return new Intl.ListFormat(INTL[state.lang], { style: 'long', type: 'conjunction' }).format(items); }
    catch (e) { return items.join(', '); }
  }
  function formatNumber(n) {
    try { return new Intl.NumberFormat(INTL[state.lang]).format(n); } catch (e) { return String(n); }
  }
  function formatDate(d) {
    try { return new Intl.DateTimeFormat(INTL[state.lang], { day: 'numeric', month: 'long', year: 'numeric' }).format(d); }
    catch (e) { return d.toDateString(); }
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function recommendLang() {
    var saved = store.get(LANG_KEY, null);
    if (saved && L[saved]) return saved;
    var list = (navigator.languages || [navigator.language || 'en']).map(function (x) { return String(x).toLowerCase(); });
    for (var i = 0; i < list.length; i++) {
      if (list[i].indexOf('bn') === 0) return 'bn';
      if (list[i].indexOf('hi') === 0) return 'hi';
    }
    return 'en';
  }

  /* ---------- toast ---------- */
  var toastTimer;
  function toast(msg) {
    var el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 5000);
  }

  /* ---------- narration (speech output) ---------- */
  var narration = { token: 0, audio: null };
  function setSpeaking(on) { document.body.classList.toggle('is-speaking', on); }
  function stopNarration() {
    narration.token++;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    if (narration.audio) { narration.audio.pause(); narration.audio = null; }
    setSpeaking(false);
  }
  function pickVoice(lang) {
    if (!('speechSynthesis' in window)) return null;
    var want = SPEECH[lang].toLowerCase();
    var base = want.split('-')[0];
    var voices = window.speechSynthesis.getVoices();
    var norm = function (v) { return v.lang.toLowerCase().replace('_', '-'); };
    var exact = voices.filter(function (v) { return norm(v) === want; });
    var natural = exact.filter(function (v) { return /natural|online|google/i.test(v.name); });
    return natural[0] || exact[0] ||
      voices.filter(function (v) { return norm(v).indexOf(base) === 0; })[0] || null;
  }
  // Browsers load their voice list late. Wait briefly for it before deciding no voice exists.
  function voicesReady(cb) {
    if (!('speechSynthesis' in window) || window.speechSynthesis.getVoices().length) return cb();
    var done = false;
    var finish = function () { if (!done) { done = true; cb(); } };
    window.speechSynthesis.addEventListener('voiceschanged', finish, { once: true });
    setTimeout(finish, 1500);
  }
  function speak(text, langOverride) {
    stopNarration();
    var token = narration.token;
    var lang = langOverride || state.lang;
    voicesReady(function () { if (token === narration.token) speakNow(text, token, lang); });
  }
  function speakNow(text, token, lang, waited) {
    var voice = pickVoice(lang);
    // Edge lists its local voices first and adds online ones (such as Bengali) a moment later.
    // Wait for them once before deciding this language has no browser voice.
    if (!voice && !waited && 'speechSynthesis' in window) {
      var retry = function () { if (token === narration.token) speakNow(text, token, lang, true); };
      var timer = setTimeout(retry, 2500);
      window.speechSynthesis.addEventListener('voiceschanged', function () { clearTimeout(timer); setTimeout(retry, 100); }, { once: true });
      return;
    }
    if (voice) {
      var u = new SpeechSynthesisUtterance(text);
      u.voice = voice; u.lang = voice.lang; u.rate = 0.95;
      u.onstart = function () { if (token === narration.token) setSpeaking(true); };
      u.onend = u.onerror = function () { if (token === narration.token) setSpeaking(false); };
      window.speechSynthesis.speak(u);
      return;
    }
    // No matching browser voice: ask the server (espeak-ng). Never fall back to a wrong-language voice.
    fetch('/narration', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: text, lang: lang }) })
      .then(function (res) { if (!res.ok) throw new Error('narration ' + res.status); return res.blob(); })
      .then(function (blob) {
        if (token !== narration.token) return;
        var url = URL.createObjectURL(blob);
        var audio = new Audio(url);
        narration.audio = audio;
        audio.onplay = function () { setSpeaking(true); };
        audio.onended = audio.onerror = function () { setSpeaking(false); URL.revokeObjectURL(url); };
        return audio.play().catch(function (err) { setSpeaking(false); if (err && err.name !== 'NotAllowedError') throw err; });
      })
      .catch(function () { if (token === narration.token) toast(t('voice.narrationUnavailable')); });
  }

  /* ---------- listening (speech input) ---------- */
  // Two ways to talk, both on the same button:
  //  - hold: press and keep holding while speaking; letting go finishes (walkie-talkie style).
  //  - tap: a short press starts listening; it finishes after a pause, or on a second tap.
  // Listening never ends on its own while the button is held, so a slow speaker is not cut off.
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var rec = null;
  var listenMode = null;   // 'hold' | 'tap'
  var silenceTimer = null;
  var HOLD_MS = 400;       // a press longer than this counts as "hold"
  var TAP_SILENCE_MS = 2500;
  function stopListening(graceful) {
    clearTimeout(silenceTimer);
    if (rec) { try { graceful ? rec.stop() : rec.abort(); } catch (e) {} }
    if (!graceful) { rec = null; listenMode = null; document.body.classList.remove('is-listening'); }
  }
  function setStatus(msg) { var el = document.getElementById('status'); if (el) el.textContent = msg; }
  function listeningPrompt() { return t(listenMode === 'tap' ? 'voice.tapWhenDone' : 'voice.listening'); }
  function armSilenceTimer(ms) {
    clearTimeout(silenceTimer);
    if (listenMode === 'tap') silenceTimer = setTimeout(function () { stopListening(true); }, ms || TAP_SILENCE_MS);
  }
  function listen(onFinal, mode) {
    if (rec) { stopListening(true); return; }
    if (!SR) { setStatus(t('voice.unsupported')); toast(t('voice.unsupported')); var f = app.querySelector('textarea'); if (f) f.focus(); return; }
    stopNarration();
    var r = new SR();
    rec = r;
    listenMode = mode || 'tap';
    r.lang = SPEECH[state.lang];
    r.interimResults = true;
    r.continuous = true;
    var finalText = '';
    var failed = false;
    document.body.classList.add('is-listening');
    setStatus(listeningPrompt());
    r.onstart = function () { setStatus(listeningPrompt()); };
    r.onresult = function (e) {
      var interim = '';
      for (var i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalText += e.results[i][0].transcript + ' '; else interim += e.results[i][0].transcript;
      }
      setStatus((finalText + interim).trim() || t('voice.continueSpeaking'));
      armSilenceTimer();
    };
    r.onerror = function (e) {
      if (e.error === 'no-speech') return; // handled in onend as "could not hear"
      failed = true;
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { setStatus(t('voice.micDenied')); toast(t('voice.micDenied')); }
      else if (e.error === 'language-not-supported') { setStatus(t('voice.unsupported')); }
      else if (e.error !== 'aborted') { setStatus(t('voice.unclear') + ' ' + t('voice.retryRecognition')); }
    };
    r.onend = function () {
      clearTimeout(silenceTimer);
      if (rec !== r) return;
      rec = null; listenMode = null;
      document.body.classList.remove('is-listening');
      if (failed) return;
      var txt = finalText.trim();
      if (txt) onFinal(txt);
      else { setStatus(t('voice.unclear') + ' ' + t('voice.retryRecognition')); speak(t('voice.unclear') + ' ' + t('voice.retryRecognition')); }
    };
    try { r.start(); } catch (e) { rec = null; listenMode = null; document.body.classList.remove('is-listening'); setStatus(t('voice.unsupported')); }
  }

  // Which callback each microphone button feeds.
  function micHandler(act) {
    switch (act) {
      case 'mic-home': case 'mic-clarify': return handleUtterance;
      case 'mic-doc': return function (txt) { appendModel('docText', txt); setStatus(''); };
      case 'mic-problem': return function (txt) { appendModel('problem', txt); setStatus(''); };
      case 'mic-practice': return function (txt) { var m = t('tutorial.practiceHeard', { text: txt }); setStatus(m); speak(m); };
    }
    return null;
  }
  var press = null; // { start, wasListening } for the current pointer press on a mic button
  var lastPointerMic = 0;
  app.addEventListener('pointerdown', function (e) {
    var btn = e.target.closest('[data-mic]');
    if (!btn || e.button > 0) return;
    e.preventDefault();
    lastPointerMic = Date.now();
    if (rec) { press = { wasListening: true }; stopListening(true); return; } // second tap finishes
    press = { start: Date.now() };
    try { btn.setPointerCapture(e.pointerId); } catch (err) {}
    listen(micHandler(btn.getAttribute('data-act')), 'hold');
  });
  function endPress() {
    if (!press) return;
    var p = press; press = null;
    lastPointerMic = Date.now();
    if (p.wasListening || !rec) return;
    if (Date.now() - p.start >= HOLD_MS) stopListening(true);  // let go after holding: finish
    else { listenMode = 'tap'; setStatus(listeningPrompt()); armSilenceTimer(8000); } // quick tap: keep listening, with time to start
  }
  document.addEventListener('pointerup', endPress);
  document.addEventListener('pointercancel', endPress);
  app.addEventListener('contextmenu', function (e) { if (e.target.closest('[data-mic]')) e.preventDefault(); });

  /* ---------- cases ---------- */
  function loadCases() { return store.get(CASES_KEY, []); }
  function saveCase(kind, topic, content) {
    var cases = loadCases();
    cases.unshift({ id: Date.now().toString(36), kind: kind, topic: topic, lang: state.lang, content: content, createdAt: new Date().toISOString() });
    toast(store.set(CASES_KEY, cases.slice(0, 50)) ? t('common.saved') : t('common.saveFailed'));
  }
  function download(name, content) {
    var blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  /* ---------- reading text from photos (OCR) ---------- */
  // Tesseract.js runs inside this browser, so the photo never leaves the device.
  // Only the reader program and its language files are downloaded (once, then cached by the browser).
  var OCR_SRC = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
  var OCR_MAX_SIDE = 2000;
  var ocr = { script: null, workers: {}, onProgress: null };
  function loadOcrScript() {
    if (window.Tesseract) return Promise.resolve();
    if (!ocr.script) {
      ocr.script = new Promise(function (resolve, reject) {
        var s = document.createElement('script');
        s.src = OCR_SRC; s.async = true; s.crossOrigin = 'anonymous';
        s.onload = resolve;
        s.onerror = function () { ocr.script = null; reject(new Error('ocr-script')); };
        document.head.appendChild(s);
      });
    }
    return ocr.script;
  }
  function ocrWorker(langs) {
    if (!ocr.workers[langs]) {
      ocr.workers[langs] = window.Tesseract.createWorker(langs.split('+'), 1, {
        logger: function (m) {
          if (!ocr.onProgress || typeof m.progress !== 'number') return;
          // Loading language files is roughly the first third of the wait, reading the photo the rest.
          var p = m.status === 'recognizing text' ? 30 + m.progress * 70 : m.progress * 30;
          ocr.onProgress(Math.min(99, Math.round(p)));
        }
      }).catch(function (err) { delete ocr.workers[langs]; throw err; });
    }
    return ocr.workers[langs];
  }
  // Shrink very large phone photos and turn them grey: faster, and usually more accurate.
  function preparePhoto(dataUrl) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        var scale = Math.min(1, OCR_MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
        var c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * scale);
        c.height = Math.round(img.naturalHeight * scale);
        var g = c.getContext('2d');
        g.filter = 'grayscale(1) contrast(1.2)';
        g.drawImage(img, 0, 0, c.width, c.height);
        resolve(c);
      };
      img.onerror = function () { reject(new Error('ocr-image')); };
      img.src = dataUrl;
    });
  }
  function setOcrProgress(p) {
    var bar = document.getElementById('ocr-bar');
    var label = document.getElementById('ocr-status');
    if (bar) bar.style.width = p + '%';
    if (label) label.textContent = t('document.ocrLoading', { percent: formatNumber(p) });
  }
  function readPhoto(dataUrl) {
    var ctx = state.ctx;
    var langs = Logic.OCR_LANGS[state.lang] || 'eng';
    var stillHere = function () { return state.screen === 'understand' && state.ctx === ctx; };
    ctx.ocrBusy = true; ctx.ocrMessage = null;
    rerenderKeepingFocus();
    setOcrProgress(0);
    speak(t('document.ocrLoading', { percent: formatNumber(0) }).replace(/\s*\S*%$/, ''));
    ocr.onProgress = function (p) { if (stillHere()) setOcrProgress(p); };
    loadOcrScript()
      .then(function () { return Promise.all([ocrWorker(langs), preparePhoto(dataUrl)]); })
      .then(function (r) { return r[0].recognize(r[1]); })
      .then(function (res) {
        if (!stillHere()) return;
        ctx.ocrBusy = false;
        var text = Logic.cleanOcrText(res && res.data && res.data.text);
        if (text.replace(/\s/g, '').length < 4) {
          ctx.ocrMessage = 'document.ocrEmpty';
          rerenderKeepingFocus();
          speak(t('document.ocrEmpty'));
          return;
        }
        ctx.docText = text;
        ctx.ocrMessage = 'document.ocrDone';
        explainDoc(t('document.ocrDone'));
      })
      .catch(function (err) {
        console.warn('[ocr]', err);
        if (!stillHere()) return;
        ctx.ocrBusy = false;
        ctx.ocrMessage = 'document.ocrFailed';
        rerenderKeepingFocus();
        speak(t('document.ocrFailed'));
      })
      .then(function () { ocr.onProgress = null; });
  }

  /* ---------- navigation ---------- */
  function go(screen, ctx) {
    stopNarration();
    stopListening(false);
    state.screen = screen;
    state.ctx = ctx || {};
    render();
    window.scrollTo(0, 0);
    var h = app.querySelector('h1');
    if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  }

  /* ---------- shared fragments ---------- */
  var BARS = '<span class="bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>';
  function orb(action, labelKey, extraClass) {
    return '<button class="orb ' + (extraClass || '') + '" data-mic data-act="' + action + '" aria-label="' + esc(t(labelKey)) + '">' + BARS + '</button>';
  }
  function backBtn() { return '<button class="link" data-act="home">' + esc(t('common.back')) + '</button>'; }
  function narrateBtn(id) { return '<button class="secondary" data-act="narrate" data-target="' + id + '">' + esc(t('common.readAloud')) + '</button>'; }

  /* ---------- screens ---------- */
  var screens = {};

  var ICON = {
    mic: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
    speaker: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    camera: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>'
  };
  function sky() { return '<div class="sky" aria-hidden="true"><span></span></div>'; }
  function topbar(backAct, right) {
    return '<div class="topbar">' + (backAct ? '<button class="icon-btn" data-act="' + backAct + '" aria-label="' + esc(t('common.previous')) + '">' + ICON.back + '</button>' : '<span></span>') +
      '<span class="progress">' + (right || '') + '</span></div>';
  }
  function dots(n, active) {
    var out = '';
    for (var i = 0; i < n; i++) out += '<i class="' + (i === active ? 'on' : '') + '"></i>';
    return '<div class="dots" aria-hidden="true">' + out + '</div>';
  }

  // Step 0: browsers block sound until the person taps once. A large, mostly wordless
  // button gets that first tap, so every announcement after it is heard.
  screens.start = function () {
    return '<section class="screen center start-screen">' +
      '<button class="start-btn" data-act="start" aria-label="' + esc(t('start.tapToHear')) + '">' + sky() +
      '<span class="start-icon">' + ICON.speaker + '</span>' +
      '<span class="start-label">' + esc(t('start.tapToHear')) + '</span></button></section>';
  };

  // Step 1: language discovery, shown entirely in the recommended language.
  screens.onboarding = function () {
    var cand = state.ctx.candidate;
    var gloss = cand === 'en' ? '' : '<p class="gloss" lang="en">' + esc(t('onboarding.askLanguageInEnglish')) + '</p>';
    return '<section class="screen center card-screen">' + topbar(null, '') + sky() +
      '<p class="lead" id="intro">' + esc(t('onboarding.intro')) + '</p>' +
      '<h1 class="question">' + esc(t('onboarding.askLanguage')) + '</h1>' + gloss +
      '<button class="pill-soft" data-act="replay">' + ICON.speaker + esc(t('voice.listenAgain')) + '</button>' +
      '<div class="stack">' +
      '<button class="primary" data-act="pick-confirm">' + ICON.check + esc(t('onboarding.confirmYes')) + '</button>' +
      '<button class="secondary" data-act="languages">' + esc(t('onboarding.seeOtherLanguages')) + '</button></div>' +
      dots(4, 0) + '</section>';
  };
  screens.onboarding.speech = function () { return t('onboarding.intro') + ' ' + t('onboarding.askLanguage'); };

  // Step 2: every language announced in its own script, with a button to hear it.
  screens.languages = function () {
    var cand = state.ctx.candidate;
    var cards = LANGS.map(function (l) {
      var on = l === cand;
      return '<div class="lang-card' + (on ? ' on' : '') + '">' +
        '<button class="icon-btn hear" data-act="hear-lang" data-lang="' + l + '" aria-label="' + esc(t('onboarding.hearLanguage', null, l)) + '">' + ICON.speaker + '</button>' +
        '<button class="lang-pick" data-act="pick-lang" data-lang="' + l + '" aria-pressed="' + on + '">' +
        '<strong lang="' + HTML_LANG[l] + '">' + esc(t('language.name', null, l)) + '</strong>' +
        '<small lang="en">' + esc(t('language.englishName', null, l)) + '</small>' +
        (on ? '<span class="tick">' + ICON.check + '</span>' : '') + '</button></div>';
    }).join('');
    return '<section class="screen card-screen">' + topbar('lang-back', '') +
      '<h1 class="question center-text">' + esc(t('onboarding.chooseLanguage')) + '</h1>' +
      '<div class="stack">' + cards + '</div>' +
      '<button class="primary" data-act="pick-confirm">' + esc(t('onboarding.useThisLanguage')) + '</button>' +
      dots(4, 1) + '</section>';
  };
  screens.languages.speech = function () { return t('onboarding.chooseLanguage'); };

  // Step 3: confirmation.
  screens.confirmed = function () {
    return '<section class="screen center card-screen">' + topbar('change-lang', '') +
      '<div class="done" aria-hidden="true">' + ICON.check + '</div>' +
      '<h1 class="question">' + esc(t('onboarding.confirmedTitle')) + '</h1>' +
      '<p class="lead">' + esc(t('onboarding.canChangeLater')) + '</p>' +
      '<div class="stack"><button class="primary" data-act="guide-start">' + esc(t('onboarding.startGuide')) + '</button>' +
      '<button class="link" data-act="home">' + esc(t('onboarding.skipGuide')) + '</button></div>' +
      dots(4, 2) + '</section>';
  };
  screens.confirmed.speech = function () { return t('onboarding.confirmedTitle') + ' ' + t('onboarding.canChangeLater'); };

  // Step 4: a short, skippable spoken guide (three cards, not a long tutorial).
  var GUIDE = ['speak', 'listen', 'photo'];
  screens.guide = function () {
    var i = state.ctx.step || 0;
    var key = GUIDE[i];
    // The "speak" card has a real microphone, so the person can practise once without leaving the guide.
    var art = key === 'speak' ? '<button class="mic-btn" data-mic data-act="mic-practice" aria-label="' + esc(t('voice.micLabel')) + '"><span class="mic-disc">' + ICON.mic + '</span></button>' +
        '<p class="status" id="status" aria-live="polite"></p>'
      : key === 'listen' ? '<div class="wave-orb">' + BARS + '</div>'
      : '<div class="frame">' + ICON.camera + '</div>';
    var last = i === GUIDE.length - 1;
    return '<section class="screen center card-screen">' +
      topbar(i ? 'guide-prev' : 'guide-back', esc(t('tutorial.progress', { current: formatNumber(i + 1), total: formatNumber(GUIDE.length) }))) +
      '<h1 class="question">' + esc(t('tutorial.' + key + '.title')) + '</h1>' + art +
      '<p class="lead">' + esc(t('tutorial.' + key + '.body')) + '</p>' +
      '<div class="stack"><button class="primary" data-act="' + (last ? 'home' : 'guide-next') + '">' + esc(t(last ? 'tutorial.start' : 'tutorial.next')) + '</button>' +
      (last ? '' : '<button class="link" data-act="home">' + esc(t('tutorial.skip')) + '</button>') + '</div>' +
      dots(4, 3) + '</section>';
  };
  screens.guide.speech = function () { var k = GUIDE[state.ctx.step || 0]; return t('tutorial.' + k + '.title') + ' ' + t('tutorial.' + k + '.body'); };

  screens.home = function () {
    var typed = state.ctx.typed || '';
    return '<section class="screen center">' + sky() +
      '<h1 class="question">' + esc(t('home.voiceGreeting')) + '</h1>' +
      '<button class="mic-btn" data-mic data-act="mic-home" aria-label="' + esc(t('voice.micLabel')) + '"><span class="mic-disc">' + ICON.mic + '</span></button>' +
      '<p class="status" id="status" aria-live="polite">' + esc(t('voice.startSpeaking')) + '</p>' +
      '<div class="tiles">' + tile('understand') + tile('express') + tile('act') + '</div>' +
      '<details class="type-box"' + (typed ? ' open' : '') + '><summary>' + esc(t('home.typeInstead')) + '</summary>' +
      '<label class="visually-hidden" for="typed">' + esc(t('home.typePlaceholder')) + '</label>' +
      '<textarea id="typed" data-model="typed" rows="3" placeholder="' + esc(t('home.typePlaceholder')) + '">' + esc(typed) + '</textarea>' +
      '<button class="primary" data-act="send-typed">' + esc(t('home.send')) + '</button></details>' +
      '<div class="row"><button class="link" data-act="guide-start">' + esc(t('home.howItWorks')) + '</button>' +
      '<button class="link" data-act="cases">' + esc(t('home.savedWork')) + '</button>' +
      '<button class="link" data-act="change-lang">' + esc(t('home.changeLanguage')) + '</button></div>' +
      '</section>';
  };
  screens.home.speech = function () { return t('home.voiceGreeting') + ' ' + t('voice.startSpeaking'); };
  function tile(kind) {
    return '<button class="tile" data-act="intent" data-kind="' + kind + '"><span class="ic ic-' + kind + '" aria-hidden="true"></span><span>' + esc(t('home.' + kind)) + '</span></button>';
  }
  function intentBtn(kind) {
    return '<button class="intent" data-act="intent" data-kind="' + kind + '"><span class="ic ic-' + kind + '" aria-hidden="true"></span><strong>' +
      esc(t('home.' + kind)) + '</strong><small>' + esc(t('home.' + kind + 'Hint')) + '</small></button>';
  }

  // Shown only when the request could not be understood: try again by voice first, choices second.
  screens.clarify = function () {
    return '<section class="screen center">' + '<div class="self-start">' + backBtn() + '</div>' +
      '<h1 class="question">' + esc(t('clarify.title')) + '</h1>' +
      '<p class="heard">' + esc(t('clarify.heard', { text: state.ctx.text })) + '</p>' +
      '<button class="mic-btn" data-mic data-act="mic-clarify" aria-label="' + esc(t('clarify.sayAgain')) + '"><span class="mic-disc">' + ICON.mic + '</span></button>' +
      '<p class="mic-caption">' + esc(t('clarify.sayAgain')) + '</p>' +
      '<p class="status" id="status" aria-live="polite">' + esc(t('voice.startSpeaking')) + '</p>' +
      '<p class="sub">' + esc(t('clarify.orChoose')) + '</p>' +
      '<div class="intents">' + intentBtn('understand') + intentBtn('express') + intentBtn('act') + '</div></section>';
  };
  screens.clarify.speech = function () { return t('clarify.title') + ' ' + t('clarify.ask'); };

  screens.understand = function () {
    var c = state.ctx;
    var result = '';
    if (c.result) {
      result = '<div class="result" id="doc-result" aria-live="polite">' + c.result.map(function (line) { return '<p>' + esc(line) + '</p>'; }).join('') + '</div>' +
        '<div class="row">' + narrateBtn('doc-result') +
        '<button class="secondary" data-act="save-doc">' + esc(t('common.save')) + '</button>' +
        '<button class="primary" data-act="doc-next">' + esc(t('document.nextAct')) + '</button></div>';
    }
    return '<section class="screen">' + backBtn() +
      '<h1>' + esc(t('document.title')) + '</h1>' +
      '<p>' + esc(t('document.captureInstruction')) + '</p>' +
      '<label class="secondary file-btn">' + esc(t('document.photoButton')) +
      '<input type="file" accept="image/*" capture="environment" data-act-change="photo" class="visually-hidden"></label>' +
      (c.photo ? '<figure class="photo"><img src="' + c.photo + '" alt=""><figcaption>' + esc(t('document.photoAdded')) + '</figcaption></figure>' : '') +
      (c.ocrBusy ? '<div class="ocr-progress" role="status"><div class="ocr-track"><i id="ocr-bar"></i></div><p id="ocr-status">' + esc(t('document.ocrLoading', { percent: formatNumber(0) })) + '</p></div>' : '') +
      (c.ocrMessage ? '<p class="' + (c.ocrMessage === 'document.ocrDone' ? 'ok' : 'note warn') + '" role="status">' + esc(t(c.ocrMessage)) + '</p>'
        : '<p class="note">' + esc(t('document.photoNote')) + '</p>') +
      '<div class="voice-row">' + orb('mic-doc', 'document.readAloudButton') +
      '<div><strong>' + esc(t('document.readAloudButton')) + '</strong><p class="status" id="status" aria-live="polite"></p></div></div>' +
      '<label for="doc-text">' + esc(t('document.textLabel')) + '</label>' +
      '<textarea id="doc-text" data-model="docText" rows="6">' + esc(c.docText || '') + '</textarea>' +
      '<button class="primary" data-act="explain">' + esc(t('document.explainButton')) + '</button>' +
      result + '</section>';
  };
  screens.understand.speech = function () { return t('document.captureInstruction') + ' ' + t('document.photoNote'); };

  screens.express = function () {
    var c = state.ctx;
    var draft = '';
    if (c.draft) {
      draft = '<p class="ok" role="status">' + esc(t('express.draftReady')) + '</p>' +
        '<label for="draft">' + esc(t('express.draftLabel')) + '</label>' +
        '<textarea id="draft" data-model="draft" rows="14">' + esc(c.draft) + '</textarea>' +
        '<div class="row">' + narrateBtn('draft') +
        '<button class="secondary" data-act="save-draft">' + esc(t('common.save')) + '</button>' +
        '<button class="secondary" data-act="download-draft">' + esc(t('common.download')) + '</button></div>';
    }
    return '<section class="screen">' + backBtn() +
      '<h1>' + esc(t('express.title')) + '</h1>' +
      '<p>' + esc(t('express.intro')) + '</p>' +
      '<div class="voice-row">' + orb('mic-problem', 'grievance.describeByVoice') +
      '<div><strong>' + esc(t('grievance.describeByVoice')) + '</strong><p class="status" id="status" aria-live="polite"></p></div></div>' +
      '<label for="problem">' + esc(t('grievance.editByTyping')) + '</label>' +
      '<textarea id="problem" data-model="problem" rows="5">' + esc(c.problem || '') + '</textarea>' +
      '<div class="two"><div><label for="name">' + esc(t('express.nameLabel')) + '</label><input id="name" data-model="name" value="' + esc(c.name || '') + '" autocomplete="name"></div>' +
      '<div><label for="place">' + esc(t('express.placeLabel')) + '</label><input id="place" data-model="place" value="' + esc(c.place || '') + '"></div></div>' +
      '<button class="primary" data-act="make-draft">' + esc(t('express.makeDraft')) + '</button>' +
      draft + '</section>';
  };
  screens.express.speech = function () { return t('express.intro') + ' ' + t('voice.startSpeaking'); };

  screens.act = function () {
    var topic = state.ctx.topic || 'general';
    var chips = Logic.TOPICS.map(function (tp) {
      return '<button class="chip' + (tp === topic ? ' on' : '') + '" aria-pressed="' + (tp === topic) + '" data-act="topic" data-topic="' + tp + '">' + esc(capitalise(t('topic.' + tp))) + '</button>';
    }).join('');
    var steps = actSteps(topic);
    return '<section class="screen">' + backBtn() +
      '<h1>' + esc(t('act.title')) + '</h1>' +
      '<p class="sub">' + esc(t('act.chooseTopic')) + '</p><div class="chips">' + chips + '</div>' +
      '<div class="result" id="act-result"><p>' + esc(t('act.intro', { topic: t('topic.' + topic) })) + '</p><ol class="steps">' +
      steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol></div>' +
      '<div class="row">' + narrateBtn('act-result') +
      '<button class="secondary" data-act="save-act">' + esc(t('common.save')) + '</button>' +
      '<button class="primary" data-act="act-complaint">' + esc(t('act.prepareComplaint')) + '</button></div></section>';
  };
  screens.act.speech = function () { return document.getElementById('act-result').innerText; };
  function actSteps(topic) {
    return [t('act.domain.' + topic), t('act.step.documents'), t('act.step.receipt'), t('act.step.escalate')];
  }
  function capitalise(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  screens.cases = function () {
    var cases = loadCases();
    var list = cases.length ? '<ul class="cases">' + cases.map(function (c) {
      return '<li><div><strong>' + esc(t('cases.kind.' + c.kind)) + '</strong> · ' + esc(t('topic.' + (c.topic || 'general'))) +
        '<small>' + esc(t('cases.savedOn', { date: formatDate(new Date(c.createdAt)) })) + '</small></div>' +
        '<div class="row"><button class="secondary" data-act="open-case" data-id="' + c.id + '">' + esc(t('cases.open')) + '</button>' +
        '<button class="link danger" data-act="delete-case" data-id="' + c.id + '">' + esc(t('cases.delete')) + '</button></div></li>';
    }).join('') + '</ul>' : '<p class="empty">' + esc(t('cases.empty')) + '</p>';
    return '<section class="screen">' + backBtn() + '<h1>' + esc(t('cases.title')) + '</h1>' + list +
      '<p class="note">' + esc(t('storage.note')) + '</p></section>';
  };

  screens['case'] = function () {
    var c = state.ctx.item;
    return '<section class="screen">' + '<button class="link" data-act="cases">' + esc(t('cases.title')) + '</button>' +
      '<h1>' + esc(t('cases.kind.' + c.kind)) + '</h1>' +
      '<pre class="result" id="case-body">' + esc(c.content) + '</pre>' +
      '<div class="row">' + narrateBtn('case-body') +
      '<button class="secondary" data-act="download-case">' + esc(t('common.download')) + '</button>' +
      '<button class="link danger" data-act="delete-case" data-id="' + c.id + '">' + esc(t('cases.delete')) + '</button></div></section>';
  };

  /* ---------- render ---------- */
  function render() {
    // During onboarding the whole screen is shown in the language being offered.
    if ((state.screen === 'onboarding' || state.screen === 'languages' || state.screen === 'start') && state.ctx.candidate) state.lang = state.ctx.candidate;
    var lang = state.lang;
    document.documentElement.lang = HTML_LANG[lang];
    document.title = t('page.title');
    document.getElementById('brand-name').textContent = L.BRAND.name;
    document.getElementById('brand-tagline').textContent = L.BRAND.tagline;
    document.getElementById('safety').textContent = t('safety.notGovernment');
    var langBtn = document.getElementById('lang-btn');
    langBtn.textContent = t('language.name');
    langBtn.setAttribute('aria-label', t('home.changeLanguage'));
    langBtn.hidden = ['start', 'onboarding', 'languages', 'confirmed', 'guide'].indexOf(state.screen) !== -1;
    app.innerHTML = screens[state.screen]();
    var s = screens[state.screen].speech;
    if (s) speak(s());
  }

  /* ---------- actions ---------- */
  function handleUtterance(text) {
    var intent = Logic.detectIntent(text);
    var topic = Logic.detectTopic(text);
    if (intent === 'express') go('express', { problem: text, topic: topic });
    else if (intent === 'understand') go('understand', { topic: topic });
    // A known topic with no clear intent ("pension help") opens next steps for it, instead of a menu.
    else if (intent === 'act' || topic !== 'general') go('act', { topic: topic });
    else go('clarify', { text: text, topic: topic });
  }

  /* Spoken forms of facts. The screen shows facts exactly as written on the paper;
     the voice says them the way a person would, in the chosen language. */
  function sayDigit(ch) { var n = Logic.normaliseDigits(ch); return /\d/.test(n) ? formatNumber(Number(n)) : ch; }
  // "RC-7781234" is read character by character ("R C, 7 7 8 1 2 3 4"), never as one large number.
  function sayRef(v) {
    return v.split(/[\/\-\s]+/).filter(Boolean).map(function (part) {
      return part.split('').map(function (ch) { return /[A-Za-z]/.test(ch) ? ch.toUpperCase() : sayDigit(ch); }).join(' ');
    }).join(', ');
  }
  // "10 January 2027" or "15/12/2026" is said with the month name in the chosen language.
  function sayDate(v) {
    var p = Logic.parseDate(v);
    return p ? formatDate(new Date(p.y, p.m - 1, p.d)) : v;
  }
  function sayAmount(v) {
    var n = Logic.amountValue(v);
    return n === null ? v : formatNumber(n) + ' ' + t('speech.rupees');
  }
  function daysLine(deadline) {
    var p = Logic.parseDate(deadline);
    if (!p) return null;
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var days = Math.round((new Date(p.y, p.m - 1, p.d) - today) / 86400000);
    if (days < 0) return t('document.deadlinePassed');
    if (days === 0) return t('document.dueToday');
    return t('document.daysLeft', { days: formatNumber(days) });
  }

  function explainDoc(spokenPrefix) {
    var text = (state.ctx.docText || '').trim();
    if (!text) { toast(t('document.empty')); return; }
    var f = Logic.extractFacts(text);
    var topic = Logic.detectTopic(text);
    if (topic === 'general' && state.ctx.topic) topic = state.ctx.topic;
    var shown = [], said = [];
    var add = function (screenText, spokenText) { shown.push(screenText); said.push(spokenText === undefined ? screenText : spokenText); };
    add(t('document.summaryTopic', { topic: t('topic.' + topic) }));
    if (f.dates.length) add(t('document.dates', { list: formatList(f.dates) }), t('document.dates', { list: formatList(f.dates.map(sayDate)) }));
    if (f.amounts.length) add(t('document.amounts', { list: formatList(f.amounts) }), t('document.amounts', { list: formatList(f.amounts.map(sayAmount)) }));
    if (f.refs.length) add(t('document.refs', { list: formatList(f.refs) }), t('document.refs', { list: formatList(f.refs.map(sayRef)) }));
    if (f.deadline) {
      var left = daysLine(f.deadline);
      add(t('document.deadline', { date: f.deadline }) + (left ? ' ' + left : ''), t('document.deadline', { date: sayDate(f.deadline) }) + (left ? ' ' + left : ''));
    }
    if (!f.dates.length && !f.amounts.length && !f.refs.length) add(t('document.noFacts'));
    // What it means and what to do, for the situations the paper mentions.
    var sits = Logic.detectSituations(text);
    if (sits.length) {
      add(t('document.meaningHeading'));
      sits.forEach(function (s) { add(t('situation.' + s)); });
    }
    add(t('document.todoHeading'));
    var todos = sits.filter(function (s) { return s !== 'suspend'; }).concat(sits.indexOf('suspend') !== -1 ? ['suspend'] : []).concat(['always']);
    todos.forEach(function (s, i) { add(formatNumber(i + 1) + '. ' + t('todo.' + s)); });
    add(t('document.verify'));
    state.ctx.result = shown;
    state.ctx.spoken = said.join(' ');
    state.ctx.topic = topic;
    rerenderKeepingFocus();
    speak((typeof spokenPrefix === 'string' && spokenPrefix ? spokenPrefix + ' ' : '') + state.ctx.spoken);
  }

  function buildLetter() {
    var c = state.ctx;
    var topic = c.topic && c.topic !== 'general' ? c.topic : Logic.detectTopic(c.problem);
    c.topic = topic;
    // Name, area and ward said inside the complaint go to the name and place lines (and fill the boxes, for editing).
    var d = Logic.extractDetails(c.problem);
    if (!(c.name || '').trim() && d.name) c.name = d.name;
    if (!(c.place || '').trim() && (d.place || d.ward)) {
      c.place = [d.place, d.ward ? t('letter.ward', { ward: formatNumber(Number(d.ward)) }) : null].filter(Boolean).join(', ');
    }
    var parts = [
      t('letter.to'), '',
      t('letter.subject', { topic: t('topic.' + topic) }), '',
      t('letter.greeting'), '',
      t('letter.body'), '',
      d.body, '',
      t('letter.request'), '',
      t('letter.closing'),
      (c.name || '').trim() || t('letter.unnamed')
    ];
    if ((c.place || '').trim()) parts.push(t('letter.place', { place: c.place.trim() }));
    parts.push(t('letter.date', { date: formatDate(new Date()) }));
    return parts.join('\n');
  }

  function rerenderKeepingFocus() {
    app.innerHTML = screens[state.screen]();
  }

  function appendModel(field, text) {
    state.ctx[field] = ((state.ctx[field] || '') + ' ' + text).trim();
    var el = app.querySelector('[data-model="' + field + '"]');
    if (el) el.value = state.ctx[field];
  }

  app.addEventListener('input', function (e) {
    var m = e.target.getAttribute('data-model');
    if (m) state.ctx[m] = e.target.value;
  });

  app.addEventListener('change', function (e) {
    if (e.target.getAttribute('data-act-change') !== 'photo') return;
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () { state.ctx.photo = reader.result; state.ctx.result = null; readPhoto(reader.result); };
    reader.readAsDataURL(file);
  });

  app.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-act]');
    if (!btn) return;
    var act = btn.getAttribute('data-act');
    var c = state.ctx;
    switch (act) {
      case 'replay': render(); break;
      case 'start': if (c.returning) go('home', {}); else go('onboarding', { candidate: c.candidate }); break;
      case 'languages': go('languages', { candidate: c.candidate }); break;
      case 'lang-back': go('onboarding', { candidate: c.candidate }); break;
      case 'pick-lang':
        c.candidate = btn.getAttribute('data-lang');
        render();
        break;
      case 'hear-lang': {
        var hl = btn.getAttribute('data-lang');
        speak(t('onboarding.askLanguage', null, hl), hl);
        break;
      }
      case 'pick-confirm':
        state.lang = c.candidate;
        store.set(LANG_KEY, state.lang);
        go('confirmed', {});
        break;
      case 'guide-start': go('guide', { step: 0 }); break;
      case 'guide-next': go('guide', { step: (c.step || 0) + 1 }); break;
      case 'guide-prev': go('guide', { step: Math.max(0, (c.step || 0) - 1) }); break;
      case 'guide-back': go('confirmed', {}); break;
      case 'change-lang': go('onboarding', { candidate: state.lang }); break;
      case 'home': go('home', {}); break;
      case 'cases': go('cases', {}); break;
      // Mouse and touch presses are handled by pointer events above; this path is for keyboard (Enter or Space).
      case 'mic-home': case 'mic-clarify': case 'mic-doc': case 'mic-problem': case 'mic-practice':
        if (Date.now() - lastPointerMic < 1500) break;
        listen(micHandler(act), 'tap');
        if (rec) armSilenceTimer(8000);
        break;
      case 'send-typed': if ((c.typed || '').trim()) handleUtterance(c.typed.trim()); break;
      case 'intent': {
        var kind = btn.getAttribute('data-kind');
        var carry = c.text || '';
        if (kind === 'express') go('express', { problem: carry, topic: Logic.detectTopic(carry) });
        else go(kind, { topic: Logic.detectTopic(carry) });
        break;
      }
      case 'explain': explainDoc(''); break;
      case 'doc-next': go('act', { topic: c.topic }); break;
      case 'save-doc': saveCase('understand', c.topic, (c.docText || '') + '\n\n' + c.result.join('\n')); break;
      case 'make-draft':
        if (!(c.problem || '').trim()) { toast(t('express.needProblem')); speak(t('express.needProblem')); break; }
        c.draft = buildLetter();
        rerenderKeepingFocus();
        speak(t('express.draftReady'));
        var d = document.getElementById('draft'); if (d) d.scrollIntoView({ behavior: 'smooth', block: 'center' });
        break;
      case 'save-draft': saveCase('express', c.topic, c.draft); break;
      case 'download-draft': download('apni-awaaz-complaint.txt', c.draft); break;
      case 'topic': c.topic = btn.getAttribute('data-topic'); rerenderKeepingFocus(); speak(screens.act.speech()); break;
      case 'save-act': saveCase('act', c.topic || 'general', document.getElementById('act-result').innerText); break;
      case 'act-complaint': go('express', { topic: c.topic || 'general', problem: '' }); break;
      case 'open-case': {
        var item = loadCases().filter(function (x) { return x.id === btn.getAttribute('data-id'); })[0];
        if (item) go('case', { item: item });
        break;
      }
      case 'download-case': download('apni-awaaz-' + c.item.kind + '.txt', c.item.content); break;
      case 'delete-case':
        if (window.confirm(t('cases.deleteConfirm'))) {
          var id = btn.getAttribute('data-id');
          store.set(CASES_KEY, loadCases().filter(function (x) { return x.id !== id; }));
          go('cases', {});
        }
        break;
      case 'narrate': {
        if (document.body.classList.contains('is-speaking')) { stopNarration(); break; }
        var targetId = btn.getAttribute('data-target');
        if (targetId === 'doc-result' && c.spoken) { speak(c.spoken); break; }
        var target = document.getElementById(targetId);
        if (target) speak(target.value || target.innerText);
        break;
      }
    }
  });

  document.getElementById('lang-btn').addEventListener('click', function () { go('onboarding', { candidate: state.lang }); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) { stopNarration(); stopListening(false); } });

  /* ---------- start ---------- */
  var saved = store.get(LANG_KEY, null);
  // Every visit starts with one tap, so the spoken greeting is never blocked by the browser.
  if (saved && L[saved]) { state.lang = saved; state.screen = 'start'; state.ctx = { candidate: saved, returning: true }; }
  else { state.screen = 'start'; state.ctx = { candidate: recommendLang() }; }
  render();
})();
