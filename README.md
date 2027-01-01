# Flashcard

![version: v0.1](https://img.shields.io/badge/version-v0.1-blue) [![test](https://github.com/elenasorrentino10/flashcard-pwa/actions/workflows/test.yml/badge.svg)](https://github.com/elenasorrentino10/flashcard-pwa/actions/workflows/test.yml) ![license: MIT](https://img.shields.io/badge/license-MIT-blue)

> **Status: v0.1.** Complete and tested for this version. Limits and next steps are listed below.

**Review any subject with your own flashcard decks, offline and without an account.** In Type mode the answer check ignores case, punctuation, a leading article or "to", and accepts either form of "a / b", but a wrong word is still wrong.

![Type mode on the phrasal-verbs sample deck: "to turn off" and "CALL OFF" are accepted, "grow in" is not](docs/type-mode.gif)

*Recorded from the app in `src/` by [`scripts/record_demo.py`](scripts/record_demo.py), with a fixed random seed; what is typed follows fixed rules, not hand-picked cards.*

**Try it online:** https://elenasorrentino10.github.io/flashcard-pwa/ (works in the browser; in Chrome or Edge you can also install it as an app).

| Home: your decks and today's reviews | Deck editor: one card per line, front\|back\|note |
|---|---|
| ![Home screen with the decks](docs/home.png) | ![Editor with cards written as front\|back\|note](docs/editor.png) |

It started as a small page I built to study English vocabulary. This version is generic: you create the decks. The interface is in Italian.

## Words used in this README

| Term | What it means here |
|---|---|
| **PWA** (progressive web app) | A web page that can be installed like an app and works offline after the first visit. |
| **Service worker** | A small script the browser keeps in the background; it caches the app files so they load without a network (`sw.js`). |
| **localStorage** | Storage inside the browser (or the Electron window) on your computer. No server, no account. |
| **Electron** | A desktop shell that bundles a browser engine (Chromium) to run a web app as a Windows program. |
| **Tauri** | An alternative shell that uses the browser engine already in the system, so installers are much smaller. |
| **Spaced repetition** | Reviewing a card just before you would forget it, with growing intervals. |
| **Leitner system** | The simplest spaced-repetition scheme: cards move between boxes, and each box has a fixed review interval. |
| **Tolerant check** | Comparing the typed answer with the card after normalising case, punctuation, articles and hints, instead of requiring an exact match. |
| **Pure core modules** | Logic with no access to the page (DOM), so it can be tested in Node without a browser. |

## What exists, what is partial, what is not claimed

| Part | Status | Note |
|---|---|---|
| Own decks, import/export (`.txt`, `.csv`, `.tsv`), backup and restore | done | tested in Node |
| Flip and Type modes, tolerant check, Leitner boxes, filters, mix | done | tested in Node |
| PWA with offline use; Windows installer (Electron) | done | installer not signed |
| Interface | partial | checked by hand on Windows only; no automated UI tests |
| macOS / Linux installer | planned | for now `npm start` or the PWA |
| Sync between devices, statistics over time | not built | see [Future work](#future-work) |
| Language understanding (synonyms, typos) | not claimed | the check uses simple rules; you give the final grade |

There are no learning metrics: the app has not been measured on retention or study time. Tests check correctness of the logic, not learning outcomes.

## How it works

- **Your own decks.** You create, edit and delete them inside the app. Each card is one line, `front|back|note`, and the note is optional.
- **Import and export.**
  - Import a `.txt` file in the same format, or a `.csv`/`.tsv` with front, back and note columns. The delimiter (comma, semicolon or tab) and a header row are detected automatically.
  - You can also drag a file into the window.
  - Each deck can be exported as `.txt` or `.csv`.
- **Backup and restore.** One `.json` file holds all decks, progress and settings. Restoring checks the file first and replaces the current data only after you confirm.
- **Two modes.**
  - **Flip:** click or press the space bar to turn the card.
  - **Type:** type the answer and the app checks it tolerantly:
    - case, punctuation and extra spaces are ignored;
    - text in brackets is only a hint: for `fare (do)` typing `fare` is enough;
    - a leading article is ignored (English and Italian: a, an, the, il, lo, la, gli, l', un…), and so is `to` before English verbs;
    - if the answer lists short alternatives separated by `/`, `,` or `;`, any one of them is accepted: for `turn off / switch off`, `switch off` is fine;
    - an answer that is right except for accents is marked "almost".

  In both modes you decide whether you knew the card or need to review it (keys `1` and `2`).
- **Direction:** front → back, back → front, or random for each card.
- **Filters:** all cards, *to review only* (wrong or never seen), or *due today*.
- **Spaced repetition (Leitner, 5 boxes).** A correct answer moves the card up one box and it comes back after 0, 1, 3, 7 or 14 days. A wrong answer sends it back to box 1. "Due today" collects due cards from all decks.
- **Mix:** 30 random cards from all decks.
- **Progress is saved** on the computer. A card is identified by its front and back, so if you only fix the note or re-import a deck, progress is kept.

On first launch there are three sample decks written for this project (European capitals, English phrasal verbs, basic statistics). You can delete them.

### Structure

```
src/
  core/parser.js    front|back|note format and CSV (read and write)
  core/checker.js   tolerant answer check
  core/session.js   shuffling, filters, 30-card mix, direction
  core/leitner.js   Leitner boxes and due dates
  core/store.js     decks, progress, settings and backup on localStorage
  app.js            user interface (home, editor, study)
  sw.js, manifest.webmanifest   offline use and install as a PWA
electron/main.cjs   desktop shell that opens src/ in a window
test/               tests with node:test, no libraries
```

All the logic lives in `src/core/`: plain modules with no DOM, tested in Node. The same code runs as a PWA in the browser and as a desktop app in Electron.

## Trade-offs

| Choice | What it buys | What it costs |
|---|---|---|
| No account, data in localStorage | private, works offline, nothing to host | no sync; clearing browser data deletes decks unless you keep a backup |
| Plain JavaScript, no framework, tests with `node:test` | no dependencies to update, fast to load | more hand-written UI code |
| One codebase for PWA and Electron | the same tested logic everywhere | the Electron installer is about 80 MB because it bundles Chromium |
| Leitner with fixed intervals (0, 1, 3, 7, 14 days) | easy to understand and predict | less efficient than adaptive schedulers such as SM-2 or FSRS |
| Rule-based tolerant check, final grade by you | transparent and predictable | typos and synonyms count as wrong unless you override |
| Card identity = front + back | fixing a note or re-importing keeps progress | editing the front or back starts that card from scratch |

<details>
<summary><b>Why these design choices (deeper dive)</b></summary>

- **Offline-first and local-first.** For a study tool the network is a failure point, and personal decks are personal data. Keeping everything local removes a backend, accounts and a privacy policy; backup and restore covers the main risk (data loss).
- **Logic separated from the interface.** `src/core/` has no DOM access, so the parts that can be quietly wrong (parsing, checking, scheduling, backup validation) are unit-tested on three operating systems in CI, while the UI stays thin.
- **Leitner before an adaptive algorithm.** Fixed boxes make the behaviour easy to explain and test. Adaptive schedulers (SM-2, FSRS) need a review history and parameter fitting to pay off; they are a natural later step once statistics exist.
- **Human grade after an automatic check.** A rule-based checker will always miss some right answers. Letting the learner confirm keeps the schedule honest without a language model.
- **Electron now, Tauri next.** Electron is the most mature path to a working Windows installer; Tauri would cut size and memory with the same `src/`, at the cost of depending on the system WebView.
</details>

## Install

**In the browser (any system):** open the [live demo](https://elenasorrentino10.github.io/flashcard-pwa/) and choose "Install app" in Chrome or Edge. After the first load it works offline.

**Windows:** download `Flashcard-Setup-<version>.exe` from the [latest release](../../releases/latest) and run it. The installer is not signed, so Windows SmartScreen may show a warning: choose "More info" → "Run anyway".

## Run from source

You need [Node.js](https://nodejs.org/) 22 or later.

```bash
npm install          # downloads Electron and electron-builder
npm test             # parser, answer check, sessions, Leitner, storage and backup
npm start            # opens the desktop app
npm run dist         # builds the Windows installer in dist/
```

**As a PWA (no installer):**

```bash
npm run serve        # serves src/ on http://localhost:5173
```

Open the address in Chrome or Edge and choose "Install app" from the address bar. After the first load the app also works offline.

## Known limits

- **Data stays on your computer only**, in the app's (or browser's) localStorage. There is no sync between devices. If you clear browser data (PWA) or uninstall the app together with its data, decks and progress are lost: save a backup now and then.
- **The installer is not signed** and weighs about 80 MB, because Electron bundles Chromium. A lighter version is planned (see below).
- **The installer is Windows only for now.** On macOS and Linux you can use `npm start` or the PWA.
- **Tests cover the logic, not the interface.** They run on Windows, macOS and Linux with GitHub Actions; the user interface was checked by hand on Windows only.
- **The tolerant check uses simple rules**, not language analysis:
  - alternatives are split only if every piece has at most 3 words, so a sentence with a comma is not broken up;
  - only Italian and English articles are recognised;
  - typos and synonyms not written on the card count as wrong. That is why you always give the final grade.
- **Line format:** a `|` inside a field becomes `/` when the deck is saved.
- **Simplified Leitner:** fixed intervals, no daily limit on new cards.
- **No statistics over time:** the app shows no charts or history.

## Future work

Not done yet, in order of priority:

1. **Lighter version with Tauri.** Tauri uses the browser already in the system (WebView2 on Windows), so the installer would be a few MB and use less memory. The code in `src/` stays the same; only the shell changes.
2. **macOS (and Linux) installer.**
3. **Signed installer**, only if the app is distributed to others, to remove the SmartScreen warning.
4. Statistics over time, deck sync, decks generated from notes with an LLM.

## How to cite

If you reuse the code or the answer-checking rules (for a talk, a report or a paper), please cite this repository. GitHub's **"Cite this repository"** button (from [`CITATION.cff`](CITATION.cff)) gives APA and BibTeX; the plain form is:

> Sorrentino, E. (2026). *flashcard-pwa* (Version 0.1.1) [Computer software]. https://github.com/elenasorrentino10/flashcard-pwa

```bibtex
@software{sorrentino_flashcard_pwa_2026,
  author  = {Sorrentino, Elena},
  title   = {Flashcard (flashcard-pwa): offline flashcards with your own decks, tolerant answer checking and Leitner spaced repetition, as a PWA and a desktop app},
  year    = {2026},
  version = {0.1.1},
  url     = {https://github.com/elenasorrentino10/flashcard-pwa}
}
```

The MIT licence already requires attribution: keep the copyright and licence notice when you reuse the code.

## License

[MIT](LICENSE)
