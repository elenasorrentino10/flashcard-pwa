# Flashcard

![status: work in progress](https://img.shields.io/badge/status-work%20in%20progress-orange) [![test](https://github.com/elenasorrentino10/flashcard-pwa/actions/workflows/test.yml/badge.svg)](https://github.com/elenasorrentino10/flashcard-pwa/actions/workflows/test.yml) ![license: MIT](https://img.shields.io/badge/license-MIT-blue)

> **Work in progress.** This repository is public while it is still being built, so features and docs may change.

**The problem:** reviewing any subject with flashcards, using your own decks, offline and without an account.

**Try it online:** https://elenasorrentino10.github.io/flashcard-pwa/ (works in the browser; in Chrome or Edge you can also install it as an app).

![Home screen with the decks](docs/home.png)

| Review in Type mode | Deck editor |
|---|---|
| ![Card flipped after a typed answer](docs/study.png) | ![Editor with cards written as front\|back\|note](docs/editor.png) |

It started as a small page I built to study English vocabulary. This version is generic: you create the decks. The interface is in Italian.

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

## License

[MIT](LICENSE)
