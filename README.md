<div align="center">
  <img src="public/assets/logo.svg" alt="Apni Awaaz icon" width="96" />
  <h1>Apni Awaaz</h1>
  <p><strong>Understand. Express. Act.</strong></p>
  <p>A voice-first civic companion that helps Indian citizens understand official papers, report problems and know the next step, in their own language.</p>
  <p>
    <img alt="Node.js 18+" src="https://img.shields.io/badge/Node.js-18%2B-339933?logo=nodedotjs&logoColor=white">
    <img alt="Vanilla JavaScript" src="https://img.shields.io/badge/JavaScript-vanilla-F7DF1E?logo=javascript&logoColor=black">
    <img alt="Web Speech API" src="https://img.shields.io/badge/Web%20Speech%20API-voice%20in%20%26%20out-0B6E99">
    <img alt="Tesseract.js" src="https://img.shields.io/badge/Tesseract.js-on--device%20OCR-5A4FCF">
    <img alt="espeak-ng" src="https://img.shields.io/badge/espeak--ng-fallback%20voice-555555">
    <img alt="Docker" src="https://img.shields.io/badge/Docker-compose-2496ED?logo=docker&logoColor=white">
    <br>
    <img alt="No dependencies" src="https://img.shields.io/badge/npm%20dependencies-0-brightgreen">
    <img alt="No API keys" src="https://img.shields.io/badge/API%20keys-none-brightgreen">
    <img alt="Tests: node:test" src="https://img.shields.io/badge/tests-node%3Atest-339933">
    <img alt="Languages" src="https://img.shields.io/badge/languages-Bengali%20%7C%20Hindi%20%7C%20English%20%7C%20Hinglish-123E44">
    <a href="LICENSE"><img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-blue"></a>
  </p>
  <p>
    <a href="#demo">Demo video</a> •
    <a href="#quick-start">Quick start</a> •
    <a href="#how-it-works">How it works</a> •
    <a href="#languages">Languages</a> •
    <a href="#limitations-honest">Limitations</a> •
    <a href="#roadmap">Roadmap</a>
  </p>
</div>

<a id="demo"></a>

| Resource | Link |
|---|---|
| Demo video | [Watch on YouTube](https://youtu.be/TWHCRNi-hes) |
| Pitch deck | [docs/Apni-Awaaz-Pitch.pdf](docs/Apni-Awaaz-Pitch.pdf) |
| Live link | Not deployed |

## The problem

A pensioner in rural West Bengal can explain her situation clearly in Bengali.
She cannot read the official letter that says her pension is on hold, or what to do before the last date.
Most public-service tools assume she can read, type and know the process. Apni Awaaz lets her speak instead.

## See it in action

1. **Tap to hear.** One tap unlocks sound, and the app greets her out loud.
2. **Choose the language.** The app asks “Can you speak in Bengali?” aloud, in Bengali. She confirms with one big button, or hears the other languages and picks one.
3. **Speak the problem.** She holds the microphone and says what is wrong, or taps it once and speaks. Typing is always possible too.
4. **Hear the answer.** The app explains a paper, lists next steps, or prepares a complaint letter for her to review, and reads it aloud.
5. **Save it.** The explanation, steps or draft is saved on her own phone, or downloaded as a text file.

<p align="center">
  <img src="docs/screenshots/02-language-question.png" alt="The app asks in Bengali: can you speak in Bengali?" width="230">
  &nbsp;&nbsp;
  <img src="docs/screenshots/06-home.png" alt="Home screen in Bengali with a large microphone button" width="230">
  &nbsp;&nbsp;
  <img src="docs/screenshots/08-paper-explained.png" alt="A Bengali pension notice explained: date, amount and reference number" width="230">
</p>
<p align="center"><sub>Language question &nbsp;•&nbsp; Speak your need &nbsp;•&nbsp; A notice explained &nbsp;(all in Bengali)</sub></p>

<details>
<summary><strong>See all 10 screens</strong> (real screenshots from this build, Microsoft Edge, 400 × 860)</summary>
<br>

| Step | Screen | Language |
|---|---|---|
| 1. Tap to hear | <img src="docs/screenshots/01-tap-to-hear.png" alt="Start screen" width="200"> | Bengali |
| 2. “Can you speak in Bengali?” | <img src="docs/screenshots/02-language-question.png" alt="Language question" width="200"> | Bengali, with an English line |
| 3. Choose a language | <img src="docs/screenshots/03-choose-language.png" alt="Choose a language" width="200"> | Each language in its own script |
| 4. Language confirmed | <img src="docs/screenshots/04-language-confirmed.png" alt="Language confirmed" width="200"> | Bengali |
| 5. Spoken guide with a practice mic | <img src="docs/screenshots/05-guide-speak.png" alt="Guide" width="200"> | Bengali |
| 6. Home: hold the mic and speak | <img src="docs/screenshots/06-home.png" alt="Home" width="200"> | Bengali |
| 7. Complaint letter draft | <img src="docs/screenshots/07-complaint-draft.png" alt="Complaint draft" width="200"> | Bengali |
| 8. A notice explained | <img src="docs/screenshots/08-paper-explained.png" alt="Paper explained" width="200"> | Bengali |
| 9. Next steps for pension | <img src="docs/screenshots/09-next-steps.png" alt="Next steps" width="200"> | Bengali |
| 10. Saved work | <img src="docs/screenshots/10-saved-work-hindi.png" alt="Saved work" width="200"> | Hindi |

Regenerate them with `scripts/take-screenshots.js`.
</details>

### How a citizen uses it

```mermaid
flowchart TD
    A([Tap to hear]) --> B[Hear the intro and the language question]
    B --> C{Is this language right?}
    C -- Yes --> D[Language confirmed]
    C -- No --> C2[Hear and choose another language] --> D
    D --> E[Short spoken guide, can be skipped]
    E --> F[Home: hold the mic and speak, or type]
    F --> G{Request understood?}
    G -- Paper --> U[Understand a paper:<br>photo is read on the device,<br>dates, amounts and last date explained]
    G -- Problem --> X[Report a problem:<br>complaint letter draft]
    G -- Next step --> N[Next steps for the topic]
    G -- Only the topic is clear --> N
    G -- Not clear --> Q[“I did not fully understand”:<br>say it again, or tap one of three choices]
    Q --> G
    U --> R[Result shown and read aloud]
    X --> R
    N --> R
    R --> S([Save on this device or download])
```

## Quick start

No API keys and no `.env` are needed. Every variable in `.env.example` is optional.

### Option 1: Docker (recommended, includes espeak-ng for spoken Bengali)

```bash
docker compose up --build
```

Open http://localhost:3000. Stop with `docker compose down`.

### Option 2: Node.js 18 or newer

There are no dependencies to install.

```bash
npm start
```

Open http://localhost:3000 in Chrome or Edge (best voice support). On Windows PowerShell, use `npm.cmd start` if script settings block `npm`.

### Run the tests

```bash
npm test
```

## How it works

![Architecture: voice or touch input, intent routing, task workflow, localised output and review](docs/architecture.svg)

```mermaid
flowchart LR
    subgraph Browser
        M[Web Speech API<br>mic in, voice out]
        APP[app.js + logic.js + locales.js]
        LS[(Local storage<br>saved work)]
        OCR[Tesseract.js<br>reads photos on the device]
    end
    SRV[Node server: server.js<br>serves the app<br>POST /narration with espeak-ng]
    APP <--> M
    APP <--> LS
    APP <--> OCR
    APP <-- app files / spoken audio --> SRV
```

No app-owned cloud, no accounts and no API keys. The browser's own speech service may use its vendor's servers (Chrome uses Google's), and the photo reader is downloaded once from cdn.jsdelivr.net.

| Part | File |
|---|---|
| Language resources (4 languages, same keys) | `public/locales.js` |
| Intent, topic and fact extraction, photo text cleanup (language-neutral) | `public/logic.js` |
| Screens, voice input, narration, photo reading, saved work | `public/app.js` |
| Static server and `POST /narration` (espeak-ng) | `server.js` |
| README screenshots | `scripts/take-screenshots.js` |
| Localisation style guide and glossary | `docs/localisation-style-guide.md` |

## Languages

| Language | Speech locale | Greeting on the home screen |
|---|---|---|
| Bengali (বাংলা) | `bn-IN` | বলুন, কীভাবে আপনাকে সাহায্য করতে পারি? |
| Hindi (हिन्दी) | `hi-IN` | बताइए, आपकी क्या मदद करूँ? |
| English | `en-IN` | Tell me, how can I help you? |
| Hinglish (Roman script) | `en-IN` | Bataiye, aapki kya help karun? |

The name **Apni Awaaz** and the tagline **Understand. Express. Act.** stay in English in every language. They are defined once in `public/locales.js` and tests check that no language translates them.

## What it depends on

| Dependency | Used for | If it fails |
|---|---|---|
| Browser Web Speech API | Voice input and reading aloud | Typing is always available. Firefox has no speech input. A blocked or missing microphone shows a clear message. |
| espeak-ng (included in Docker) | Reading aloud when the browser has no voice for the language | The app says spoken audio is not available instead of using a wrong-language voice. Text stays on screen. |
| Tesseract.js 5.1.1 (cdn.jsdelivr.net) | Reading text from a photo, inside the browser | Needs internet the first time. If reading fails, the app says so and the citizen can read the lines aloud or type them. |
| Google Fonts (Noto) | Bengali and Devanagari text | Falls back to system fonts (Nirmala UI, Mangal, Vrinda). |
| Local storage | Saved work | Cleared with browser data, and visible to others on a shared device. This is stated on screen, and each item can be deleted. |

## Limitations (honest)

- **Keyword routing, not AI.** Requests are matched against word lists in four languages. Unusual wording falls back to “say it again” or three choices.
- **Photo reading is basic.** It works well on clear printed text in our tests, which used generated images, not real crumpled or handwritten notices.
- **No native-speaker review yet** of the Bengali, Hindi and Hinglish text.
- **Real dictation accuracy is not yet tested** with real users, accents or noisy places.

## Roadmap

1. Native-speaker review and real-user voice testing in Bengali and Hindi.
2. Optional better engines: Gnani AI for Indian-language speech and Gemini for reading photographed notices, only with the citizen's consent. Free browser voices and on-device photo reading stay as the fallback.
3. Proposed assisted pilot: 100 citizens across five villages, subject to partner and participant consent.

## Safety and privacy

Apni Awaaz is an independent prototype, not a government service. Explanations and next steps are general guidance, not official decisions, and every result tells the citizen to confirm important details with the concerned office.

- Photos are read inside the browser and are never uploaded or saved. Only the photo reader and its language files are downloaded.
- Spoken words are processed by the browser's speech service (Chrome may use Google's servers).
- Text sent to `POST /narration` is turned into audio and not stored.
- Saved work stays in this browser's local storage on this device only.

## Research

- [PIB, 21 July 2026: social pension coverage](https://www.pib.gov.in/PressReleaseIframePage.aspx?PRID=2287305&lang=2&reg=48): around 9 crore beneficiaries across central and state schemes. Context, not a count of app users.
- [J-PAL: social pension application assistance in India](https://www.povertyactionlab.org/evaluation/providing-information-and-application-assistance-improve-social-pension-enrollment-india): application completion rose by 6.2 percentage points (41% relative) with assistance. Not an Apni Awaaz result.

## Licence

MIT. See [LICENSE](LICENSE).
