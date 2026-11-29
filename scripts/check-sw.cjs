// Controllo manuale: il service worker si registra quando l'app è servita via http (PWA).
// Uso: avvia un server su src/ (npm run serve) e poi: npx electron scripts/check-sw.cjs http://127.0.0.1:5173/
const { app, BrowserWindow } = require("electron");
const url = process.argv[process.argv.length - 1];
app.setPath("userData", require("node:fs").mkdtempSync(require("node:path").join(require("node:os").tmpdir(), "fc-sw-")));
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false });
  await win.loadURL(url);
  const res = await win.webContents.executeJavaScript(`navigator.serviceWorker.ready.then(async r => ({ active: !!r.active, cached: (await (await caches.open((await caches.keys())[0])).keys()).length }))`);
  console.log("service worker:", JSON.stringify(res));
  app.quit();
});
