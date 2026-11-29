# Flashcard

**Il problema:** ripassare con le flashcard qualunque argomento, con mazzi propri, offline e senza account.

![Home dell'app con i mazzi](docs/home.png)

| Ripasso in modalità Scrivi | Editor del mazzo |
|---|---|
| ![Carta girata dopo una risposta scritta](docs/study.png) | ![Editor con le carte in formato fronte\|retro\|nota](docs/editor.png) |

È nata da un artefatto che avevo fatto per studiare il vocabolario d'inglese. Questa versione è generica: i mazzi li crei tu.

## Come funziona

- **Mazzi tuoi.** Li crei, modifichi ed elimini dentro l'app. Ogni carta è una riga `fronte|retro|nota`, e la nota è facoltativa.
- **Import ed export.** Puoi importare un file `.txt` nello stesso formato, oppure un `.csv`/`.tsv` con le colonne fronte, retro e nota. Il separatore (virgola, punto e virgola o tab) e l'intestazione vengono riconosciuti da soli, e puoi anche trascinare il file nella finestra. Ogni mazzo si esporta in `.txt` o `.csv`.
- **Due modalità.**
  - **Gira:** clicchi o premi la barra spaziatrice e la carta si gira.
  - **Scrivi:** scrivi la risposta e l'app la controlla in modo tollerante:
    - maiuscole, punteggiatura e spazi in più non contano;
    - il testo tra parentesi nella risposta è solo un aiuto: per `fare (do)` basta scrivere `fare`;
    - l'articolo iniziale non conta (a, an, the, il, lo, la, gli, l', un…), e nemmeno `to` davanti ai verbi inglesi;
    - se la risposta ha alternative brevi separate da `/`, `,` o `;`, ne basta una: per `turn off / switch off` va bene `switch off`;
    - una risposta giusta a parte gli accenti viene segnata come "quasi".

  In tutte e due le modalità decidi tu se la carta "la sai" o è "da ripassare" (tasti `1` e `2`).
- **Direzione:** fronte → retro, retro → fronte, oppure a caso per ogni carta.
- **Filtri:** tutte le carte, *solo da ripassare* (le sbagliate e quelle mai viste) oppure *scadute oggi*.
- **Ripetizione dilazionata (Leitner, 5 scatole).** Una carta giusta sale di scatola e torna dopo 0, 1, 3, 7 o 14 giorni. Una sbagliata torna nella prima scatola. "Da ripassare oggi" raccoglie le carte scadute di tutti i mazzi.
- **Mix di tutto:** 30 carte a caso da tutti i mazzi.
- **Progressi salvati** sul computer. Una carta è identificata da fronte e retro: se correggi solo la nota o reimporti il mazzo, i progressi restano.

Al primo avvio ci sono tre mazzi d'esempio scritti per questo progetto (capitali d'Europa, phrasal verbs inglesi, statistica di base). Si possono eliminare.

### Struttura

```
src/
  core/parser.js    formato fronte|retro|nota e CSV (lettura e scrittura)
  core/checker.js   controllo tollerante della risposta
  core/session.js   mescolamento, filtri, mix di 30, direzione
  core/leitner.js   scatole di Leitner e scadenze
  core/store.js     mazzi, progressi e impostazioni su localStorage
  app.js            interfaccia (home, editor, studio)
  sw.js, manifest.webmanifest   offline e installazione come PWA
electron/main.cjs   guscio desktop che apre src/ in una finestra
test/               test con node:test, senza librerie
```

La logica sta tutta in `src/core/`: sono moduli senza DOM, testati in Node. Lo stesso codice gira come PWA nel browser e come app desktop in Electron.

## Come farlo girare

Serve [Node.js](https://nodejs.org/) 20 o superiore.

```bash
npm install          # scarica Electron ed electron-builder
npm test             # test di parser, controllo tollerante, sessioni, Leitner e archivio
npm start            # apre l'app desktop
npm run dist         # crea l'installer Windows in dist/Flashcard-Setup-0.1.0.exe
```

**Come PWA (senza installer):**

```bash
npm run serve        # serve src/ su http://localhost:5173
```

Poi in Chrome o Edge apri l'indirizzo e scegli "Installa app" dalla barra degli indirizzi. Dopo il primo caricamento l'app funziona anche offline.

**Installer:** il file `Flashcard-Setup-0.1.0.exe` si trova nelle [Release](../../releases) del repository.

## Limiti dichiarati

- **I dati stanno solo sul tuo computer**, nel localStorage dell'app o del browser. Non c'è sincronizzazione tra dispositivi. Se cancelli i dati del browser (PWA) o disinstalli l'app con i suoi dati, perdi mazzi e progressi: per avere una copia usa *Esporta*.
- **L'installer non è firmato.** Windows SmartScreen può mostrare un avviso: si va avanti con "Ulteriori informazioni" → "Esegui comunque". L'installer pesa circa 80 MB, perché Electron include Chromium.
- **Per ora l'installer c'è solo per Windows.** Su macOS e Linux puoi usare `npm start` o la PWA.
- **Il controllo tollerante ha regole semplici**, non un'analisi della lingua:
  - le alternative valgono solo se ogni pezzo ha al massimo 3 parole, così una frase con una virgola non si spezza;
  - gli articoli riconosciuti sono solo quelli italiani e inglesi;
  - errori di battitura e sinonimi non scritti nella carta contano come sbagliati. Per questo il voto finale lo dai sempre tu.
- **Formato a righe:** un `|` dentro un campo diventa `/` quando il mazzo viene salvato.
- **Leitner semplificato:** gli intervalli sono fissi e non c'è un limite di carte nuove al giorno.
- **Niente statistiche nel tempo:** l'app non mostra grafici o storico.

## Sviluppi futuri

Non ancora fatti, in ordine di priorità:

1. **Versione leggera con Tauri.** Oggi l'installer pesa circa 80 MB perché Electron include un browser intero. Tauri usa il browser già presente nel sistema (WebView2 su Windows): installer di pochi MB e meno memoria occupata. Il codice in `src/` resta lo stesso, cambia solo il guscio.
2. **Test automatici su Windows, macOS e Linux** con GitHub Actions a ogni push. Oggi i test girano solo in locale su Windows; la logica non dipende dal sistema operativo, ma su macOS e Linux non è ancora verificata.
3. **Installer per macOS** (e Linux).
4. **Firma digitale dell'installer**, solo se l'app verrà distribuita ad altri, per togliere l'avviso di Windows SmartScreen.
5. Statistiche nel tempo, backup o sincronizzazione dei mazzi, creazione dei mazzi dagli appunti con un LLM.
