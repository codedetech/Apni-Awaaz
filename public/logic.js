/*
 * Language-neutral logic: intent routing, topic detection and fact extraction.
 * Returns identifiers and raw facts only. All user-facing wording lives in locales.js.
 * This is keyword matching, not AI. Unclear requests return null so the UI asks to clarify.
 */
(function (root) {
  'use strict';

  var INTENT_WORDS = {
    understand: ['notice', 'letter', 'document', 'paper', 'form', 'explain', 'meaning', 'read this', 'what does it say', 'photo',
      'samajh', 'samjha', 'kagaz', 'kaagaz', 'chitthi', 'patra', 'matlab', 'padh',
      'नोटिस', 'चिट्ठी', 'काग़ज़', 'कागज', 'काग़ज', 'पत्र', 'समझ', 'मतलब', 'पढ़',
      'কাগজ', 'চিঠি', 'নোটিস', 'বুঝ', 'মানে', 'ফর্ম', 'পড়ে'],
    // Everyday ways of saying something is wrong ("not coming", "stopped"), not only the word "complaint".
    express: ['complain', 'problem', 'issue', 'grievance', 'not working', 'broken', 'not received', 'not getting', 'stopped',
      'not coming', 'not come', 'did not get', "didn't get", "haven't got", 'have not got', "hasn't", 'has not', 'no water', 'no electricity', 'no power', 'stuck', 'pending', 'delayed', 'overflowing',
      'shikayat', 'samasya', 'dikkat', 'pareshani', 'nahi mila', 'nahi mil', 'band ho', 'nahi aa', 'nahi aaya', 'nahi aayi', 'nahi hua', 'nahi ho raha', 'ruk gay', 'kharab', 'atka',
      'शिकायत', 'समस्या', 'दिक्कत', 'दिक़्क़त', 'परेशानी', 'नहीं मिल', 'बंद हो', 'खराब', 'ख़राब', 'नहीं आ', 'नहीं आई', 'नहीं आया', 'नहीं हुआ', 'नहीं हो रहा', 'रुक गई', 'रुक गया', 'अटका',
      'অভিযোগ', 'সমস্যা', 'পাচ্ছি না', 'পাইনি', 'হয়নি', 'খারাপ', 'বন্ধ হয়ে', 'আসছে না', 'আসেনি', 'দিচ্ছে না', 'হচ্ছে না', 'পাচ্ছে না', 'আটকে', 'বন্ধ'],
    act: ['how to', 'how do', 'apply', 'next step', 'what should', 'where should', 'where do', 'which office',
      'kaise', 'kya karun', 'kya karein', 'kahan', 'aavedan', 'apply kaise',
      'कैसे', 'आवेदन', 'कहाँ', 'कहां', 'क्या करूँ', 'क्या करें', 'आगे क्या',
      'কীভাবে', 'কিভাবে', 'কোথায়', 'আবেদন', 'কী করব', 'কী করতে', 'কি করব']
  };

  var TOPIC_WORDS = {
    pension: ['pension', 'old age', 'widow', 'vridha', 'bhatta', 'पेंशन', 'वृद्धा', 'भत्ता', 'পেনশন', 'ভাতা', 'বার্ধক্য'],
    ration: ['ration', 'pds', 'राशन', 'রেশন'],
    municipal: ['water', 'road', 'drain', 'garbage', 'street light', 'sewer', 'paani', 'pani', 'sadak', 'naali', 'nali', 'kachra',
      'पानी', 'सड़क', 'नाली', 'कचरा', 'স্ট্রিট লাইট', 'জল', 'রাস্তা', 'নর্দমা', 'ড্রেন', 'আবর্জনা', 'ময়লা'],
    electricity: ['electricity', 'power cut', 'power supply', 'bijli', 'meter', 'electric bill', 'बिजली', 'मीटर', 'বিদ্যুৎ', 'কারেন্ট', 'ইলেকট্রিক', 'মিটার']
  };

  var DEADLINE_WORDS = ['last date', 'deadline', 'before', 'within', 'on or before', 'due',
    'antim tithi', 'aakhri tareekh', 'akhri tarikh',
    'अंतिम तिथि', 'आख़िरी तारीख़', 'आखिरी तारीख', 'अंतिम तारीख', 'से पहले', 'तक',
    'শেষ তারিখ', 'এর মধ্যে', 'মধ্যে', 'আগে'];

  // Map Bengali and Devanagari digits to ASCII one-for-one, so match positions stay identical.
  function normaliseDigits(text) {
    return text.replace(/[\u09E6-\u09EF]/g, function (d) { return String(d.charCodeAt(0) - 0x09E6); })
      .replace(/[\u0966-\u096F]/g, function (d) { return String(d.charCodeAt(0) - 0x0966); });
  }

  function count(text, words) {
    var lower = text.toLowerCase();
    var n = 0;
    for (var i = 0; i < words.length; i++) if (lower.indexOf(words[i].toLowerCase()) !== -1) n++;
    return n;
  }

  function best(text, table) {
    var winner = null, top = 0, tie = false;
    Object.keys(table).forEach(function (key) {
      var c = count(text, table[key]);
      if (c > top) { top = c; winner = key; tie = false; }
      else if (c === top && c > 0) tie = true;
    });
    return tie ? null : winner;
  }

  function detectIntent(text) {
    if (!text || !text.trim()) return null;
    return best(text, INTENT_WORDS);
  }

  function detectTopic(text) {
    if (!text || !text.trim()) return 'general';
    return best(text, TOPIC_WORDS) || 'general';
  }

  var MONTHS = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
  var DATE_RE = new RegExp('\\b\\d{1,2}[\\/\\-.]\\d{1,2}[\\/\\-.]\\d{2,4}\\b|\\b\\d{1,2}\\s+' + MONTHS + ',?\\s+\\d{4}\\b|\\b' + MONTHS + '\\s+\\d{1,2},?\\s+\\d{4}\\b', 'gi');
  var AMOUNT_RE = /(?:₹|rs\.?|inr|रु\.?)\s?\d[\d,]*(?:\.\d+)?|\d[\d,]*(?:\.\d+)?\s?(?:rupees|rupaye|रुपये|रुपए|টাকা)/gi;
  var REF_RE = /\b(?=[A-Za-z0-9\/-]*\d)(?=[A-Za-z0-9\/-]*[A-Za-z])[A-Za-z0-9][A-Za-z0-9\/-]{5,}\b/g;

  function collect(original, normalised, re) {
    var out = [];
    var m;
    re.lastIndex = 0;
    while ((m = re.exec(normalised)) !== null) {
      // Slice the ORIGINAL text so facts are shown exactly as written in the paper.
      out.push({ value: original.slice(m.index, m.index + m[0].length).trim(), index: m.index });
    }
    return out;
  }

  function unique(items) {
    var seen = {};
    return items.filter(function (it) { if (seen[it.value]) return false; seen[it.value] = true; return true; });
  }

  function extractFacts(text) {
    var original = String(text || '');
    var norm = normaliseDigits(original);
    var dates = unique(collect(original, norm, DATE_RE));
    var amounts = unique(collect(original, norm, AMOUNT_RE));
    var refs = unique(collect(original, norm, REF_RE)).filter(function (r) {
      return !/^\d/.test(r.value) || /[A-Za-z]/.test(r.value);
    });

    var lowerNorm = norm.toLowerCase();
    var deadlineIndex = -1;
    DEADLINE_WORDS.forEach(function (w) {
      var i = lowerNorm.indexOf(w.toLowerCase());
      if (i !== -1 && (deadlineIndex === -1 || i < deadlineIndex)) deadlineIndex = i;
    });
    var deadline = null;
    if (deadlineIndex !== -1 && dates.length) {
      var after = dates.filter(function (d) { return d.index > deadlineIndex; });
      var before = dates.filter(function (d) { return d.index < deadlineIndex; });
      deadline = (after[0] || before[before.length - 1] || dates[0]).value;
    }

    return {
      dates: dates.map(function (d) { return d.value; }),
      amounts: amounts.map(function (a) { return a.value; }),
      refs: refs.map(function (r) { return r.value; }),
      deadline: deadline
    };
  }

  // What a notice is asking for. Each id has a plain explanation and next steps in locales.js.
  var SITUATION_WORDS = {
    suspend: ['suspend', 'cancel', 'deactivat', 'will be stopped', 'discontinu', 'on hold',
      'radd', 'nilambit', 'रद्द', 'निलंबित', 'निरस्त', 'रोक', 'বাতিল', 'স্থগিত', 'বন্ধ করা হবে', 'বন্ধ হয়ে যাবে'],
    aadhaar: ['aadhaar', 'aadhar', 'adhaar', 'e-kyc', 'ekyc', 'kyc', 'आधार', 'আধার'],
    fee: ['fee', 'fine', 'penalty', 'dues', 'arrear', 'jurmana', 'shulk', 'bakaya',
      'शुल्क', 'जुर्माना', 'बकाया', 'फ़ीस', 'फीस', 'জরিমানা', 'বকেয়া', 'ফি দিতে', 'লেট ফি'],
    documents: ['document', 'submit', 'certificate', 'appear', 'visit this office', 'dastavez', 'jama kar',
      'दस्तावेज', 'दस्तावेज़', 'कागजात', 'जमा कर', 'उपस्थित', 'নথি', 'জমা দিন', 'জমা দিতে', 'কাগজপত্র', 'হাজির']
  };
  function detectSituations(text) {
    var lower = String(text || '').toLowerCase();
    return Object.keys(SITUATION_WORDS).filter(function (id) {
      return SITUATION_WORDS[id].some(function (w) { return lower.indexOf(w.toLowerCase()) !== -1; });
    });
  }

  // People often say who and where they are inside their complaint ("My name is …, I live in …, ward 31").
  // Pull those details out so they go in the letter's name and place lines, not in the complaint text.
  var NAME_RE = /(?:আমার নাম|my name is|i am called|मेरा नाम|mera naam)\s*(?:হল|হলো|হচ্ছে|is)?\s*([^।.,!?\n]+)/i;
  var NAME_TAIL = /\s+(?:আমি|হল|হলো|হ্যাঁ|है|hai|hoon|हूँ|हूं)$/;
  var WARD_RE = /(?:ওয়ার্ড|ওয়ার্ড|ward|वार्ड)\D{0,20}?([0-9০-৯०-९]{1,3})(?![0-9০-৯०-९])/gi;
  var PLACE_RES = [
    /([ঀ-৿]{2,})(?:\s*-?\s*(?:এ|তে))?\s+থাকি/,
    /([ऀ-ॿ]{2,})\s+में\s+रह(?:ता|ती|ते)/,
    /\b([a-z]{3,})\s+mein\s+reh(?:ta|ti|te)/i,
    /\bi live (?:in|at) ([a-z][a-z ]{1,30}?)(?=[,.!?]|$|\s+and\b)/i
  ];
  var NOT_PLACE = /^(?:আমি|আমরা|मैं|हम|main|hum)$/i;
  function extractDetails(text) {
    var src = String(text || '');
    var out = { name: null, ward: null, place: null, body: src.trim() };
    var m = src.match(NAME_RE);
    if (m) {
      var name = m[1].trim();
      while (NAME_TAIL.test(name)) name = name.replace(NAME_TAIL, '').trim();
      if (name && name.split(/\s+/).length <= 4) out.name = name;
    }
    var w, lastWard = null;
    WARD_RE.lastIndex = 0;
    while ((w = WARD_RE.exec(src)) !== null) lastWard = normaliseDigits(w[1]); // the last one said is usually the correction
    out.ward = lastWard;
    for (var i = 0; i < PLACE_RES.length && !out.place; i++) {
      var p = src.match(PLACE_RES[i]);
      if (p && !NOT_PLACE.test(p[1].trim())) out.place = p[1].trim();
    }
    // Drop the sentences that only gave these details; keep everything else exactly as said.
    var sentences = src.split(/(?<=[।.!?])\s+/);
    var kept = sentences.filter(function (s) {
      return !((out.name && NAME_RE.test(s)) || (out.ward && /(?:ওয়ার্ড|ওয়ার্ড|ward|वार्ड)/i.test(s) && /(?:আমার|আমাদের|\bmy\b|\bour\b|मेरा|मेरे|हमारा|\bmera\b|\bmere\b)/i.test(s)) ||
        (out.place && PLACE_RES.some(function (re) { return re.test(s); })));
    });
    var body = kept.join(' ').trim();
    if (body) out.body = body;
    return out;
  }

  // Read a date written on a notice (day first, as in India) into numbers. Returns null if unsure.
  var MONTH_NAMES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  function parseDate(value) {
    var v = normaliseDigits(String(value || '')).toLowerCase();
    var d, m, y, r;
    if ((r = v.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/))) { d = +r[1]; m = +r[2]; y = +r[3]; }
    else if ((r = v.match(/^(\d{1,2})\s+([a-z]+),?\s+(\d{4})$/))) { d = +r[1]; m = MONTH_NAMES.indexOf(r[2].slice(0, 3)) + 1; y = +r[3]; }
    else if ((r = v.match(/^([a-z]+)\s+(\d{1,2}),?\s+(\d{4})$/))) { d = +r[2]; m = MONTH_NAMES.indexOf(r[1].slice(0, 3)) + 1; y = +r[3]; }
    else return null;
    if (y < 100) y += 2000;
    if (m < 1 || m > 12 || d < 1 || d > 31) return null;
    var date = new Date(y, m - 1, d);
    return date.getMonth() === m - 1 ? { y: y, m: m, d: d } : null;
  }

  // The number in an amount such as "Rs. 1,000" or "১,০০০ টাকা", as plain digits.
  function amountValue(value) {
    var r = normaliseDigits(String(value || '')).match(/\d[\d,]*(?:\.\d+)?/);
    return r ? Number(r[0].replace(/,/g, '')) : null;
  }

  // Tidy text read from a photo: drop stray symbol-only lines and extra blank lines. Words are never changed.
  function cleanOcrText(text) {
    return String(text || '').replace(/\r/g, '').split('\n')
      .map(function (l) { return l.replace(/[ \t]+/g, ' ').trim(); })
      .filter(function (l, i, all) {
        if (!l) return i > 0 && all[i - 1] !== '';
        return /[0-9A-Za-zঀ-৿ऀ-ॿ]/.test(l);
      })
      .join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  // Tesseract language packs to try for each app language. English is added because notices mix scripts.
  var OCR_LANGS = { bn: 'ben+eng', hi: 'hin+eng', en: 'eng', hinglish: 'eng+hin' };

  var api = { detectIntent: detectIntent, detectTopic: detectTopic, extractFacts: extractFacts, normaliseDigits: normaliseDigits, cleanOcrText: cleanOcrText, detectSituations: detectSituations, extractDetails: extractDetails, parseDate: parseDate, amountValue: amountValue, SITUATIONS: Object.keys(SITUATION_WORDS), OCR_LANGS: OCR_LANGS, TOPICS: ['pension', 'ration', 'municipal', 'electricity', 'general'] };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ApniLogic = api;
})(this);
