// Archivio di mazzi, progressi e impostazioni su localStorage (o su qualunque oggetto con getItem/setItem).
import { parseDeck } from "./parser.js";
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
  };
  return api;
}

/** Archivio in memoria, per i test o se localStorage non è disponibile. */
export function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}
