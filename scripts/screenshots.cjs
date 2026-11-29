// Fa gli screenshot per il README aprendo la vera app in Electron (finestra nascosta).
// Uso: npm run screenshots  → docs/home.png, docs/study.png, docs/editor.png
const { app, BrowserWindow, protocol, net } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");

const SRC = path.join(__dirname, "..", "src");
const OUT = path.join(__dirname, "..", "docs");
protocol.registerSchemesAsPrivileged([{ scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
// profilo temporaneo, per non toccare i dati veri dell'app
app.setPath("userData", fs.mkdtempSync(path.join(require("node:os").tmpdir(), "fc-shots-")));

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

app.whenReady().then(async () => {
  protocol.handle("app", (req) => net.fetch(pathToFileURL(path.join(SRC, decodeURIComponent(new URL(req.url).pathname))).toString()));
  const win = new BrowserWindow({ width: 760, height: 720, show: false, webPreferences: { sandbox: true, backgroundThrottling: false } });
  await win.loadURL("app://flashcard/index.html");
  await win.webContents.insertCSS(".card { transition: none !important; }");
  fs.mkdirSync(OUT, { recursive: true });
  const js = (code) => win.webContents.executeJavaScript(code);
  const shot = async (name) => {
    await wait(700);
    const img = await win.webContents.capturePage();
    fs.writeFileSync(path.join(OUT, name), img.toPNG());
    console.log("salvato docs/" + name);
  };

  await shot("home.png");

  // Studio: mazzo capitali, modalità Scrivi; si scrive la risposta giusta in minuscolo
  await js(`document.querySelector('[data-action=study]').click()`);
  await js(`document.querySelector('[data-key=mode][data-value=write]').click()`);
  await wait(200);
  await js(`(() => {
    const answer = document.querySelector('.face.b .big').textContent;
    document.getElementById('inp').value = answer.toLowerCase();
    document.querySelector('[data-form=answer]').requestSubmit();
  })()`);
  await shot("study.png");
  await js(`document.querySelector('[data-key=mode][data-value=flip]').click()`);

  // Editor
  await js(`document.getElementById('back').click()`);
  await js(`document.querySelector('[data-action=edit]').click()`);
  await shot("editor.png");
  app.quit();
});
