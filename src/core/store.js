// Archivio di mazzi, progressi e impostazioni su localStorage (o su qualunque oggetto con getItem/setItem).
import { parseDeck, serializeDeck } from "./parser.js";
import { review } from "./leitner.js";

const K = { decks: "fc.decks", progress: "fc.progress", settings: "fc.settings", seeded: "fc.seeded" };

export const DEFAULT_SETTINGS = { mode: "flip", dir: "fb", filter: "all" };

function newId() {
  return "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/**
 * Crea l'archivio.
 * @param {{getItem(k:string):string|null, setItem(k:string,v:string):void}} storage
 */
export function createStore(storage) {
  const read = (k, fallback) => {
    try {
      const v = storage.getItem(k);
      return v == null ? fallback : JSON.parse(v);
    } catch {
      return fallback;
    }
  };
  const write = (k, v) => {
    try {
      storage.setItem(k, JSON.stringify(v));
      return true;
    } catch {
      return false;
    }
  };

  let decks = read(K.decks, []);
  let progress = read(K.progress, {});
  let settings = { ...DEFAULT_SETTINGS, ...read(K.settings, {}) };

  const api = {
    /** Al primo avvio carica i mazzi d'esempio (una volta sola: se li cancelli non tornano). */
    seed(samples) {
      if (read(K.seeded, false)) return false;
      for (const s of samples) api.saveDeck({ name: s.name, description: s.description, text: s.text });
      write(K.seeded, true);
      return true;
    },

    listDecks: () => decks,
    getDeck: (id) => decks.find((d) => d.id === id),

    /**
     * Crea o aggiorna un mazzo dal testo "fronte|retro|nota".
     * @returns {{deck, errors, warnings}}
     */
    saveDeck({ id, name, description = "", text }) {
      const { cards, errors, warnings } = parseDeck(text);
      let deck = id && api.getDeck(id);
      if (deck) {
        Object.assign(deck, { name: name.trim() || deck.name, description, cards, updatedAt: Date.now() });
        // i progressi delle carte tolte dal mazzo non servono più
        const keep = new Set(cards.map((c) => c.id));
        const p = progress[deck.id] || {};
        for (const cid of Object.keys(p)) if (!keep.has(cid)) delete p[cid];
      } else {
        deck = { id: newId(), name: name.trim() || "Mazzo senza nome", description, cards, createdAt: Date.now(), updatedAt: Date.now() };
        decks.push(deck);
      }
      write(K.decks, decks);
      write(K.progress, progress);
      return { deck, errors, warnings };
    },

    deleteDeck(id) {
      decks = decks.filter((d) => d.id !== id);
      delete progress[id];
      write(K.decks, decks);
      write(K.progress, progress);
    },

    getState: (deckId, cardId) => progress[deckId]?.[cardId],

    /** Registra una risposta (giusta o sbagliata) e aggiorna la scatola di Leitner. */
    record(deckId, cardId, correct, now = Date.now()) {
      const p = (progress[deckId] ||= {});
      p[cardId] = review(p[cardId], correct, now);
      write(K.progress, progress);
      return p[cardId];
    },

    resetProgress(deckId) {
      if (deckId) delete progress[deckId];
      else progress = {};
      write(K.progress, progress);
    },

    getSettings: () => settings,
    setSettings(patch) {
      settings = { ...settings, ...patch };
      write(K.settings, settings);
      return settings;
    },

    /** Copia di sicurezza di tutto: mazzi, progressi e impostazioni. */
    exportBackup(now = Date.now()) {
      return { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: new Date(now).toISOString(), decks, progress, settings };
    },

    /**
     * Ripristina un backup. Sostituisce tutti i dati attuali.
     * Prima controlla il file: se non è valido lancia un errore e non tocca nulla.
     * @returns {{decks:number, cards:number}}
     */
    importBackup(data) {
      const b = validateBackup(data);
      decks = b.decks;
      progress = b.progress;
      settings = { ...DEFAULT_SETTINGS, ...b.settings };
      write(K.decks, decks);
      write(K.progress, progress);
      write(K.settings, settings);
      write(K.seeded, true);
      return { decks: decks.length, cards: decks.reduce((n, d) => n + d.cards.length, 0) };
    },
  };
  return api;
}

export const BACKUP_APP = "flashcard-pwa";
export const BACKUP_VERSION = 1;

/**
 * Controlla un backup e lo ripulisce. Lancia un Error con un messaggio in italiano se non è valido.
 * Le carte vengono rilette dal testo, così id e campi sono sempre coerenti.
 */
export function validateBackup(data) {
  if (typeof data === "string") {
    try { data = JSON.parse(data); } catch { throw new Error("Il file non è un backup valido (non è JSON)."); }
  }
  if (!data || typeof data !== "object" || data.app !== BACKUP_APP) throw new Error("Il file non è un backup di Flashcard.");
  if (data.version > BACKUP_VERSION) throw new Error("Il backup viene da una versione più nuova dell'app: aggiorna l'app.");
  if (!Array.isArray(data.decks)) throw new Error("Nel backup mancano i mazzi.");
  const seen = new Set();
  const decks = data.decks.map((d, i) => {
    if (!d || typeof d.id !== "string" || !d.id || seen.has(d.id) || !Array.isArray(d.cards)) throw new Error(`Il mazzo n. ${i + 1} del backup non è valido.`);
    seen.add(d.id);
    const { cards } = parseDeck(serializeDeck(d.cards));
    return {
      id: d.id,
      name: String(d.name || "Mazzo senza nome").slice(0, 80),
      description: String(d.description || "").slice(0, 160),
      cards,
      createdAt: Number(d.createdAt) || Date.now(),
      updatedAt: Number(d.updatedAt) || Date.now(),
    };
  });
  const progress = {};
  const src = data.progress && typeof data.progress === "object" ? data.progress : {};
  for (const d of decks) {
    const ids = new Set(d.cards.map((c) => c.id));
    for (const [cid, s] of Object.entries(src[d.id] || {})) {
      if (ids.has(cid) && s && Number.isFinite(s.box) && Number.isFinite(s.due)) {
        (progress[d.id] ||= {})[cid] = { box: Math.min(Math.max(1, Math.round(s.box)), 5), due: s.due, last: !!s.last };
      }
    }
  }
  const settings = {};
  const st = data.settings || {};
  if (["flip", "write"].includes(st.mode)) settings.mode = st.mode;
  if (["fb", "bf", "random"].includes(st.dir)) settings.dir = st.dir;
  if (["all", "unknown", "due"].includes(st.filter)) settings.filter = st.filter;
  return { decks, progress, settings };
}

/** Archivio in memoria, per i test o se localStorage non è disponibile. */
export function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}
