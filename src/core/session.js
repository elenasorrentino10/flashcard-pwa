// Costruzione della sessione di studio: filtro, mescolamento, limite e direzione.
import { isDue, isKnown } from "./leitner.js";

export const MIX_SIZE = 30;

/** Mescola una copia dell'array (Fisher–Yates). rng è iniettabile per i test. */
export function shuffle(arr, rng = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Prepara la coda di carte da studiare.
 * @param {Array<{deckId:string, card:{id,front,back,note}}>} items carte con il loro mazzo
 * @param {object} opts
 * @param {(deckId:string, cardId:string) => any} opts.getState stato Leitner della carta
 * @param {"all"|"unknown"|"due"} [opts.filter] all = tutte; unknown = solo da ripassare (sbagliate o mai viste); due = scadute oggi
 * @param {number} [opts.limit] massimo di carte (es. 30 per il mix); 0 = nessun limite
 * @param {number} [opts.now]
 * @param {() => number} [opts.rng]
 */
export function buildSession(items, { getState, filter = "all", limit = 0, now = Date.now(), rng = Math.random } = {}) {
  let pool = items;
  if (filter === "unknown") pool = pool.filter((it) => !isKnown(getState(it.deckId, it.card.id)));
  else if (filter === "due") pool = pool.filter((it) => isDue(getState(it.deckId, it.card.id), now));
  pool = shuffle(pool, rng);
  if (limit > 0) pool = pool.slice(0, limit);
  return pool;
}

/**
 * Orienta la carta secondo la direzione scelta.
 * @param {{front,back,note}} card
 * @param {"fb"|"bf"|"random"} dir fb = fronte→retro, bf = retro→fronte, random = a caso per ogni carta
 */
export function orient(card, dir = "fb", rng = Math.random) {
  const reversed = dir === "bf" || (dir === "random" && rng() < 0.5);
  return reversed
    ? { prompt: card.back, answer: card.front, note: card.note, reversed }
    : { prompt: card.front, answer: card.back, note: card.note, reversed };
}
