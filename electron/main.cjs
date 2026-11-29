// Guscio desktop: apre la stessa app web (cartella src/) in una finestra.
// I file sono serviti con un protocollo interno "app://", così i moduli JS funzionano
// e localStorage resta sempre nello stesso posto tra un avvio e l'altro.
const { app, BrowserWindow, protocol, net, shell } = require("electron");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const SRC = path.join(__dirname, "..", "src");

protocol.registerSchemesAsPrivileged([
  { scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

function createWindow() {
  const win = new BrowserWindow({
    width: 1000,
    height: 780,
    minWidth: 420,
    minHeight: 560,
    title: "Flashcard",
    backgroundColor: "#f6f4ef",
    autoHideMenuBar: true,
    icon: path.join(SRC, "icons", "icon-512.png"),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.loadURL("app://flashcard/index.html");

  // I link esterni si aprono nel browser, non dentro l'app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    if (!url.startsWith("app://")) e.preventDefault();
  });
  return win;
}

app.whenReady().then(() => {
  protocol.handle("app", (request) => {
    const { pathname } = new URL(request.url);
    const file = path.normalize(path.join(SRC, decodeURIComponent(pathname)));
    // niente accesso a file fuori da src/
    if (!file.startsWith(SRC + path.sep)) return new Response("Not found", { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

module.exports = { createWindow };
