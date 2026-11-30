# Apni Awaaz localisation style guide and glossary

Status: written by the team. **Not yet reviewed by native speakers.** Treat every string as a draft until reviewed.

## Architecture

- All user-facing text lives in `public/locales.js`, one table per language: `en`, `bn` (Bengali, India, `bn-IN`), `hi` (Hindi, India, `hi-IN`) and `hinglish` (app-specific code-switching mode, written in Roman script; there is no standard speech locale for it, so speech uses `en-IN`).
- Keys describe intent and context (`voice.startSpeaking`, `grievance.describeByVoice`), never English wording.
- Full sentences are stored with `{variables}`. Sentences are never built by joining separately translated fragments.
- Dates and lists use `Intl.DateTimeFormat` and `Intl.ListFormat` for the active locale.
- Facts from a paper (dates, amounts, reference numbers) are shown exactly as written, including Bengali and Devanagari digits.
- A missing key renders as `⟦key⟧` and logs a warning. The app never silently substitutes English.
- The same message is used for screen text and narration.
- `public/logic.js` returns language-neutral identifiers only (`express`, `pension`), never wording.

## Product name and tagline

The product name **Apni Awaaz** and the tagline **Understand. Express. Act.** are brand marks. They stay in English in every language, on screen and in narration, the way most apps keep their name. They are never translated.

### How this is enforced

- The name and tagline live in one place: `BRAND` in `public/locales.js`. No language table has its own copy.
- Any sentence that mentions the product uses the `{brand}` variable, so the English name is inserted automatically.
- `npm test` checks **every** language in `locales.js`, including any added later. It fails if a language defines its own name, writes the name directly, or uses a known translated form (আপনার আওয়াজ, अपनी आवाज़, and similar).

## Adding a new language (for example Tamil or Marathi)

1. Copy the `en` table in `public/locales.js` under a new code (`ta`, `mr`) and translate every message. Keep every `{variable}` exactly as it is, including `{brand}`.
2. Do not translate or transliterate the product name or tagline.
3. Add the speech and formatting locales (`ta-IN`, `mr-IN`) to `SPEECH`, `HTML_LANG` and `INTL` in `public/app.js`, and the espeak-ng voice to `VOICES` in `server.js`.
4. Add the language code to `LANGS` in `public/app.js` so it appears in onboarding.
5. Run `npm test`. The key, variable and brand checks cover the new language automatically.
6. Get a native speaker to review it before claiming support.

## Tone, register and address

| Language | Rules |
|---|---|
| Bengali | Everyday West Bengal Bengali. Always আপনি / আপনার. Short sentences. Avoid bookish words where an everyday one exists (কাগজপত্র, not নথি). |
| Hindi | Everyday Hindi with आप and the polite imperative (बोलिए, बताइए). Avoid heavy Sanskritised words. Interface lines avoid gendered first person (“आपकी बात सुनी जा रही है” rather than “सुन रहा/रही हूँ”). The complaint letter uses चाहता/चाहती because the citizen is the writer. |
| English | Plain, short, warm. Indian English spelling. |
| Hinglish | Roman script, Hindi grammar, common English nouns (problem, paper, draft, office). Polite forms (bataiye, kijiye). |

## Voice versus touch instructions (mandatory)

- If the user must speak, say speak: বলুন, बोलिए, boliye.
- If typing is offered, say type or write explicitly and present it as an alternative: লিখে জানাতে চাই, लिखकर बताएँ.
- Never put a writing instruction inside a voice prompt. This is checked by `tests/i18n.test.js`.
- Photo instructions name the actual camera action: কাগজটার একটা ছবি তুলুন।
- Button labels say exactly what happens when pressed.

## Glossary

| Concept | English | Bengali | Hindi | Hinglish |
|---|---|---|---|---|
| Understand (intent) | I want to understand a paper | কাগজপত্র বুঝতে চাই | काग़ज़ समझना है | Paper samajhna hai |
| Express (intent) | I want to report my problem | আমার সমস্যার কথা জানাতে চাই | अपनी समस्या बतानी है | Apni problem batani hai |
| Act (intent) | I want to know what to do next | এবার কী করতে হবে, জানতে চাই | आगे क्या करना है, जानना है | Aage kya karna hai, jaanna hai |
| Saved work | Saved work | আগের কাজগুলো | पिछले काम | Pichhle kaam |
| Change language | Change language | ভাষা বদলান | भाषा बदलें | Language badlein |
| Complaint | complaint | অভিযোগ | शिकायत | complaint |
| Draft | draft | খসড়া | मसौदा | draft |
| Acknowledgement number | acknowledgement number | প্রাপ্তিস্বীকার নম্বর | पावती नंबर | acknowledgement number |
| Listening | Go ahead, I am listening. | বলুন, আমি শুনছি। | बोलिए, आपकी बात सुनी जा रही है। | Boliye, aapki baat suni ja rahi hai. |
| Retry | Could you say that again? | আর একবার বলবেন? | क्या आप एक बार फिर बोलेंगे? | Kya aap ek baar phir bolenge? |

## Do not use

| Wrong | Why | Use instead |
|---|---|---|
| আপনি আওয়াজ | Wrong, and the name is never translated | Apni Awaaz |
| বলুন … নিজের কথা লিখুন | Voice prompt followed by a writing instruction | বোতামটা চাপ দিয়ে কথা বলুন। |
| কাগজের কথা পড়ুন | Unnatural and unclear | কাগজটা পড়ে শোনান |
| এগিয়ে যান | Generic navigation, not a civic action | Name the action, for example এটাই জানাতে চাই |
| কেসের ইতিহাস | Technical | আগের কাজগুলো |
| প্রস্তুত (as a status word) | Machine-like | খসড়া তৈরি। পাঠানোর আগে একবার পড়ে নিন… |

## Quality gates (adapted from MQM)

Defects are classified as critical, major or minor. Critical: wrong civic guidance, wrong dates or amounts, misleading submission status, contradictory voice/typing instructions, anything that blocks a task. A release with a known critical defect does not pass.

| Check | How | Status |
|---|---|---|
| Same keys and variables in all locales | `npm test` | Automated |
| Forbidden phrases absent | `npm test` | Automated |
| No voice prompt contains a writing instruction (bn, hi) | `npm test` | Automated |
| No hard-coded regional text in `app.js` | `npm test` | Automated |
| Facts preserved exactly (Bengali and Devanagari digits) | `npm test` | Automated |
| Intent and topic detection beyond pensions | `npm test` | Automated |
| Grammar, fluency and naturalness | Native-speaker review | **Not yet done** |
| Pronunciation of browser and espeak-ng voices | Listening test per language | **Not yet done** |
| Real microphone dictation accuracy and accents | Manual test | **Not yet done** |
