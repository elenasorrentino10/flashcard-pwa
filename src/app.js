// Interfaccia dell'app. La logica sta in core/ (testata); qui solo DOM ed eventi.
import { createStore, memoryStorage, validateBackup } from "./core/store.js";
import { parseDeck, parseFile, serializeDeck, toCSV } from "./core/parser.js";
import { checkAnswer } from "./core/checker.js";
import { buildSession, orient, MIX_SIZE } from "./core/session.js";
import { isDue, isKnown } from "./core/leitner.js";
import { SAMPLES } from "./samples.js";

let storage;
try {
  storage = window.localStorage;
  storage.setItem("fc.test", "1");
} catch {
  storage = memoryStorage();
}
const store = createStore(storage);
store.seed(SAMPLES);

const app = document.getElementById("app");
const titleEl = document.getElementById("htitle");
const subEl = document.getElementById("hsub");
const backBtn = document.getElementById("back");

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const pl = (n, one, many) => `${n} ${n === 1 ? one : many}`;

let view = "home";
let cur = null; // sessione in corso

function setHeader(title, sub, back) {
  titleEl.textContent = title;
  subEl.textContent = sub;
  backBtn.hidden = !back;
}

// ---------- DIALOGO ----------
const dlg = document.getElementById("dlg");
let dlgResolve = null;
function confirmBox(title, text, okLabel = "Conferma") {
  dlg.querySelector("[data-title]").textContent = title;
  dlg.querySelector("[data-text]").textContent = text;
  dlg.querySelector("[data-ok]").textContent = okLabel;
  dlg.classList.add("show");
  dlg.querySelector("[data-cancel]").focus();
  return new Promise((r) => (dlgResolve = r));
}
dlg.addEventListener("click", (e) => {
  const ok = e.target.closest("[data-ok]");
  const cancel = e.target.closest("[data-cancel]") || e.target === dlg;
  if (!ok && !cancel) return;
  dlg.classList.remove("show");
  dlgResolve?.(!!ok);
  dlgResolve = null;
});

function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove("show"), 2600);
}

// ---------- HOME ----------
function deckStats(deck, now = Date.now()) {
  let known = 0, due = 0;
  for (const c of deck.cards) {
    const s = store.getState(deck.id, c.id);
    if (isKnown(s)) known++;
    if (isDue(s, now)) due++;
  }
  return { known, due, total: deck.cards.length };
}

function home() {
  view = "home";
  cur = null;
  setHeader("Flashcard", "I tuoi mazzi, su qualunque argomento", false);
  const decks = store.listDecks();
  let h = `<div class="actions">
    <button class="btn" data-action="new">+ Nuovo mazzo</button>
    <label class="btn alt">Importa file (.txt, .csv)<input type="file" accept=".txt,.csv,.tsv,text/plain,text/csv" data-action="import" hidden></label>
  </div>`;
  if (!decks.length) {
    h += `<div class="tip">Non hai ancora mazzi. Creane uno con <b>+ Nuovo mazzo</b> o importa un file di testo con righe <code>fronte|retro|nota</code>.</div>`;
  } else {
    h += `<h2>I tuoi mazzi</h2>`;
    decks.forEach((d, i) => {
      const s = deckStats(d);
      const pct = s.total ? Math.round((s.known / s.total) * 100) : 0;
      h += `<div class="deck">
        <button class="deck-main" data-action="study" data-id="${d.id}">
          <span class="num">${i + 1}</span>
          <span class="info">
            <span class="t">${esc(d.name)}</span>
            <span class="m">${pl(s.total, "carta", "carte")} · ${s.known} le sai · ${s.due} da ripassare oggi</span>
            <span class="bar"><i style="width:${pct}%"></i></span>
          </span>
        </button>
        <button class="icon" data-action="edit" data-id="${d.id}" title="Modifica mazzo" aria-label="Modifica ${esc(d.name)}">✎</button>
      </div>`;
    });
    const all = decks.reduce((n, d) => n + d.cards.length, 0);
    const dueAll = decks.reduce((n, d) => n + deckStats(d).due, 0);
    h += `<h2>Ripasso generale</h2>
      <div class="deck"><button class="deck-main" data-action="study" data-id="MIX"><span class="num star">★</span><span class="info"><span class="t">Mix di tutto (${MIX_SIZE} carte a caso)</span><span class="m">${all} carte in tutto</span></span></button></div>
      <div class="deck"><button class="deck-main" data-action="study" data-id="DUE"><span class="num due">⏰</span><span class="info"><span class="t">Da ripassare oggi (tutti i mazzi)</span><span class="m">${dueAll} carte scadute o nuove · scatole di Leitner</span></span></button></div>
      <button class="link" data-action="reset-all">Azzera tutti i progressi</button>`;
  }
  h += `<h2>Backup</h2>
    <p class="m">Mazzi, progressi e impostazioni in un solo file .json. Salvalo ogni tanto: i dati stanno solo su questo computer.</p>
    <div class="actions">
      <button class="btn ghost" data-action="backup">Salva backup</button>
      <label class="btn ghost">Ripristina backup<input type="file" accept=".json,application/json" data-action="restore" hidden></label>
    </div>`;
  app.innerHTML = h;
  window.scrollTo(0, 0);
}

async function restoreFile(file) {
  let data;
  const text = await file.text();
  try {
    data = validateBackup(text);
  } catch (err) {
    toast(err.message);
    return;
  }
  const cards = data.decks.reduce((n, d) => n + d.cards.length, 0);
  const ok = await confirmBox("Ripristinare il backup?", `Il backup contiene ${pl(data.decks.length, "mazzo", "mazzi")} e ${pl(cards, "carta", "carte")}. Sostituirà tutti i mazzi e i progressi di adesso.`, "Ripristina");
  if (!ok) return;
  store.importBackup(text);
  toast("Backup ripristinato.");
  home();
}

// ---------- EDITOR ----------
function editor(deckId, prefill) {
  view = "editor";
  const deck = deckId ? store.getDeck(deckId) : null;
  const name = prefill?.name ?? deck?.name ?? "";
  const description = prefill?.description ?? deck?.description ?? "";
  const text = prefill?.text ?? (deck ? serializeDeck(deck.cards) : "");
  setHeader(deck ? "Modifica mazzo" : "Nuovo mazzo", "Una carta per riga: fronte|retro|nota", true);
  app.innerHTML = `<form class="editor" data-form="deck" data-id="${deck?.id ?? ""}">
    <label>Nome del mazzo<input name="name" required maxlength="80" value="${esc(name)}" placeholder="Es. Verbi spagnoli"></label>
    <label>Descrizione (facoltativa)<input name="description" maxlength="160" value="${esc(description)}"></label>
    <label>Carte<textarea name="text" rows="14" spellcheck="false" placeholder="cane|dog\ngatto|cat|nota facoltativa\n# le righe con # sono commenti">${esc(text)}</textarea></label>
    <div class="parse-info" id="pinfo"></div>
    <details class="help"><summary>Come scrivere le carte</summary>
      <ul>
        <li>Una carta per riga: <code>fronte|retro</code> oppure <code>fronte|retro|nota</code>.</li>
        <li>Più risposte giuste: separale con <code>/</code>, per esempio <code>spegnere|turn off / switch off</code>.</li>
        <li>Il testo tra parentesi è un aiuto e non va scritto nella modalità Scrivi.</li>
        <li>Le righe che iniziano con <code>#</code> sono commenti.</li>
      </ul></details>
    <div class="actions">
      <button class="btn" type="submit">Salva</button>
      <button class="btn grey" type="button" data-action="home">Annulla</button>
    </div>
    ${deck ? `<h2>Altre azioni</h2><div class="actions">
      <button class="btn ghost" type="button" data-action="export-txt" data-id="${deck.id}">Esporta .txt</button>
      <button class="btn ghost" type="button" data-action="export-csv" data-id="${deck.id}">Esporta .csv</button>
      <button class="btn ghost" type="button" data-action="reset-deck" data-id="${deck.id}">Azzera progressi</button>
      <button class="btn danger" type="button" data-action="delete" data-id="${deck.id}">Elimina mazzo</button>
    </div>` : ""}
  </form>`;
  const ta = app.querySelector("textarea");
  const upd = () => {
    const { cards, errors, warnings } = parseDeck(ta.value);
    let msg = `<b>${cards.length}</b> carte`;
    if (errors.length) msg += ` · <span class="bad">${pl(errors.length, "riga", "righe")} senza "|" o senza retro (riga ${errors.slice(0, 5).map((e) => e.line).join(", ")}${errors.length > 5 ? "…" : ""}): non verranno salvate</span>`;
    if (warnings.length) msg += ` · ${pl(warnings.length, "carta doppia ignorata", "carte doppie ignorate")}`;
    document.getElementById("pinfo").innerHTML = msg;
  };
  ta.addEventListener("input", upd);
  upd();
  window.scrollTo(0, 0);
  if (!name) app.querySelector("input[name=name]").focus();
}

function download(filename, text, type) {
  const blob = new Blob([text], { type: type + ";charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
const fileSafe = (s) => s.replace(/[\\/:*?"<>|]+/g, "_").trim() || "mazzo";

async function importFile(file) {
  const text = await file.text();
  const { cards, errors } = parseFile(file.name, text);
  if (!cards.length) {
    toast(`Nessuna carta trovata in ${file.name}. Servono righe fronte|retro o un CSV con due colonne.`);
    return;
  }
  editor(null, { name: file.name.replace(/\.[^.]+$/, ""), text: serializeDeck(cards) });
  toast(`${pl(cards.length, "carta letta", "carte lette")}${errors.length ? `, ${pl(errors.length, "riga scartata", "righe scartate")}` : ""}. Controlla e salva.`);
}

// ---------- STUDIO ----------
function itemsFor(id) {
  const decks = id === "MIX" || id === "DUE" ? store.listDecks() : [store.getDeck(id)].filter(Boolean);
  return decks.flatMap((d) => d.cards.map((card) => ({ deckId: d.id, card })));
}

function openStudy(id) {
  const deck = store.getDeck(id);
  const title = id === "MIX" ? "Mix di tutto" : id === "DUE" ? "Da ripassare oggi" : deck?.name;
  if (!title) return home();
  cur = { id, title };
  view = "study";
  setHeader(title, id === "DUE" ? "Carte nuove o scadute secondo le scatole di Leitner" : "Gira la carta o scrivi la risposta", true);
  start();
}

function start() {
  const st = store.getSettings();
  const filter = cur.id === "DUE" ? "due" : st.filter;
  cur.q = buildSession(itemsFor(cur.id), { getState: store.getState, filter, limit: cur.id === "MIX" ? MIX_SIZE : 0 });
  cur.i = 0; cur.ok = 0; cur.wrong = []; cur.total = cur.q.length;
  render();
}

function chip(key, value, label) {
  const on = store.getSettings()[key] === value;
  return `<button class="chip ${on ? "on" : ""}" data-action="opt" data-key="${key}" data-value="${value}" aria-pressed="${on}">${label}</button>`;
}
function opts() {
  return `<div class="opts">
    <span class="grp">${chip("mode", "flip", "Gira")}${chip("mode", "write", "Scrivi")}</span>
    <span class="grp">${chip("dir", "fb", "Fronte → retro")}${chip("dir", "bf", "Retro → fronte")}${chip("dir", "random", "A caso")}</span>
    ${cur.id === "DUE" ? "" : `<span class="grp">${chip("filter", "all", "Tutte")}${chip("filter", "unknown", "Solo da ripassare")}${chip("filter", "due", "Scadute oggi")}</span>`}
  </div>`;
}

function render() {
  const it = cur.q[cur.i];
  if (!it) return finish();
  const st = store.getSettings();
  const c = orient(it.card, st.dir);
  cur.c = c;
  cur.flipped = false;
  const write = st.mode === "write";
  let h = opts() + `<div class="prog"><span>Carta ${cur.i + 1} di ${cur.q.length}</span><span>✓ ${cur.ok}</span></div>`;
  h += `<div class="scene"><div class="card" id="card" ${write ? "" : 'data-action="flip" role="button" tabindex="0" aria-label="Gira la carta"'}>
    <div class="face"><span class="lab">${c.reversed ? "Retro" : "Fronte"}</span><div class="big ${c.prompt.length > 40 ? "s" : ""}">${esc(c.prompt)}</div>${write ? "" : '<span class="hint">clic o barra spaziatrice per girare</span>'}</div>
    <div class="face b"><span class="lab">Risposta</span><div class="big ${c.answer.length > 40 ? "s" : ""}">${esc(c.answer)}</div>${c.note ? `<div class="note">${esc(c.note)}</div>` : ""}<div id="vd"></div></div>
  </div></div>`;
  if (write) h += `<form class="write" data-form="answer"><input id="inp" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Scrivi la risposta…" aria-label="La tua risposta"><button class="btn">OK</button></form>`;
  h += `<div class="grade" id="gr" hidden><button class="g-no" data-action="grade" data-ok="0">Da ripassare <kbd>1</kbd></button><button class="g-ok" data-action="grade" data-ok="1">Lo so ✓ <kbd>2</kbd></button></div>`;
  app.innerHTML = h;
  if (write) setTimeout(() => document.getElementById("inp")?.focus(), 30);
}

function reveal() {
  document.getElementById("card").classList.add("flip");
  document.getElementById("gr").hidden = false;
  cur.flipped = true;
}

function checkWritten(value) {
  const inp = document.getElementById("inp");
  if (!value.trim()) {
    inp.placeholder = "Scrivi qualcosa, anche a metà!";
    return;
  }
  const r = checkAnswer(cur.c.answer, value);
  document.getElementById("vd").innerHTML = r.ok
    ? `<div class="verdict ok">Giusto! ✓</div>`
    : `<div class="verdict ${r.almost ? "almost" : "no"}">${r.almost ? "Quasi: controlla gli accenti" : "Confronta con la tua risposta"}</div><div class="yours">Hai scritto: <b>${esc(value)}</b></div>`;
  document.querySelector("[data-form=answer]").hidden = true;
  reveal();
  document.querySelector(r.ok ? ".g-ok" : ".g-no").focus();
}

function grade(ok) {
  const it = cur.q[cur.i];
  store.record(it.deckId, it.card.id, ok);
  if (ok) cur.ok++;
  else cur.wrong.push(it);
  cur.i++;
  render();
}

function finish() {
  const n = cur.total;
  if (!n) {
    app.innerHTML = opts() + `<div class="done"><div class="big">Niente da ripassare 🎉</div><p>Con questo filtro non ci sono carte.</p>
      <button class="btn" data-action="opt" data-key="filter" data-value="all">Ripassa tutto</button><button class="btn grey" data-action="home">Altri mazzi</button></div>`;
    return;
  }
  const w = cur.wrong.length;
  app.innerHTML = `<div class="done"><div class="big">${cur.ok} / ${n}</div><p>${w ? `Ti restano <b>${w}</b> carte da ripassare.` : "Perfetto, tutte giuste!"}</p>
    ${w ? `<button class="btn alt" data-action="again">Ripassa le ${w} sbagliate</button>` : ""}
    <button class="btn" data-action="restart">Ricomincia</button><button class="btn grey" data-action="home">Altri mazzi</button></div>`;
}

function again() {
  cur.q = cur.wrong.slice().sort(() => Math.random() - 0.5);
  cur.wrong = []; cur.i = 0; cur.ok = 0; cur.total = cur.q.length;
  render();
}

// ---------- EVENTI ----------
backBtn.addEventListener("click", home);

app.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-action]");
  if (!el || el.tagName === "INPUT") return;
  const { action, id } = el.dataset;
  switch (action) {
    case "home": return home();
    case "new": return editor(null);
    case "edit": return editor(id);
    case "study": return openStudy(id);
    case "flip": if (!cur.flipped) reveal(); else { el.classList.toggle("flip"); } return;
    case "grade": return grade(el.dataset.ok === "1");
    case "again": return again();
    case "restart": return start();
    case "opt": {
      store.setSettings({ [el.dataset.key]: el.dataset.value });
      return start();
    }
    case "export-txt": {
      const d = store.getDeck(id);
      return download(fileSafe(d.name) + ".txt", `# ${d.name}\n` + serializeDeck(d.cards) + "\n", "text/plain");
    }
    case "export-csv": {
      const d = store.getDeck(id);
      return download(fileSafe(d.name) + ".csv", toCSV(d.cards) + "\n", "text/csv");
    }
    case "backup": {
      const day = new Date().toISOString().slice(0, 10);
      download(`flashcard-backup-${day}.json`, JSON.stringify(store.exportBackup(), null, 1), "application/json");
      return toast("Backup salvato.");
    }
    case "reset-deck":
      if (await confirmBox("Azzerare i progressi del mazzo?", "Tutte le carte torneranno nuove.", "Azzera")) {
        store.resetProgress(id);
        toast("Progressi azzerati.");
      }
      return;
    case "reset-all":
      if (await confirmBox("Azzerare tutti i progressi?", "Tutte le carte di tutti i mazzi torneranno nuove. I mazzi restano.", "Azzera")) {
        store.resetProgress();
        home();
      }
      return;
    case "delete": {
      const d = store.getDeck(id);
      if (await confirmBox(`Eliminare "${d.name}"?`, "Il mazzo e i suoi progressi verranno cancellati. Se ti serve, prima esportalo.", "Elimina")) {
        store.deleteDeck(id);
        toast("Mazzo eliminato.");
        home();
      }
      return;
    }
  }
});

app.addEventListener("change", (e) => {
  if (e.target.matches("[data-action=restore]") && e.target.files[0]) {
    restoreFile(e.target.files[0]);
    e.target.value = "";
  }
  if (e.target.matches("[data-action=import]") && e.target.files[0]) {
    importFile(e.target.files[0]);
    e.target.value = "";
  }
});

app.addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.target;
  if (f.dataset.form === "answer") return checkWritten(f.querySelector("input").value);
  if (f.dataset.form === "deck") {
    const data = new FormData(f);
    const { deck, errors } = store.saveDeck({ id: f.dataset.id || undefined, name: data.get("name"), description: data.get("description"), text: data.get("text") });
    toast(`"${deck.name}" salvato: ${pl(deck.cards.length, "carta", "carte")}${errors.length ? `, ${pl(errors.length, "riga scartata", "righe scartate")}` : ""}.`);
    home();
  }
});

document.addEventListener("keydown", (e) => {
  if (dlg.classList.contains("show")) {
    if (e.key === "Escape") dlg.querySelector("[data-cancel]").click();
    return;
  }
  if (view !== "study" || !cur?.c) return;
  const typing = e.target instanceof Element && e.target.matches("input, textarea");
  if (typing) return;
  if (!cur.flipped && store.getSettings().mode === "flip" && (e.key === " " || e.key === "Enter")) {
    e.preventDefault();
    reveal();
  } else if (cur.flipped && (e.key === "1" || e.key === "2")) {
    e.preventDefault();
    grade(e.key === "2");
  } else if (e.key === "Escape") home();
});

// Drag & drop di un file sulla home = importa.
document.addEventListener("dragover", (e) => e.preventDefault());
document.addEventListener("drop", (e) => {
  e.preventDefault();
  const file = e.dataTransfer?.files?.[0];
  if (!file) return;
  if (/\.json$/i.test(file.name)) restoreFile(file);
  else importFile(file);
});

// Offline e installazione (solo quando servita via http/https; in Electron non serve).
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}

home();
