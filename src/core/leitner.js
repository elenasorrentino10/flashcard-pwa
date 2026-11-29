// Ripetizione dilazionata con 5 scatole di Leitner.
// Risposta giusta: la carta sale di una scatola e torna dopo più giorni.
// Risposta sbagliata: la carta torna nella scatola 1 ed è subito da ripassare.

export const DAY = 24 * 60 * 60 * 1000;
/** Giorni di attesa per scatola: scatola 1 → 0 giorni, 2 → 1, 3 → 3, 4 → 7, 5 → 14. */
export const INTERVALS = [0, 1, 3, 7, 14];
export const MAX_BOX = INTERVALS.length;

/** Inizio del giorno locale: le scadenze valgono "da quel giorno", non da quell'ora. */
export function startOfDay(ts) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/**
 * Nuovo stato della carta dopo una risposta.
 * @param {{box:number,due:number,last:boolean}|undefined} state stato precedente (undefined = carta nuova)
 * @param {boolean} correct
 * @param {number} now timestamp in ms
 */
export function review(state, correct, now = Date.now()) {
  const prevBox = state?.box ?? 0;
  const box = correct ? Math.min(MAX_BOX, prevBox + 1) : 1;
  const due = startOfDay(now) + INTERVALS[box - 1] * DAY;
  return { box, due, last: !!correct };
}

/** Una carta è da ripassare oggi se è nuova o se la sua scadenza è arrivata. */
export function isDue(state, now = Date.now()) {
  return !state || state.due <= now;
}

/** "La sai" = l'ultima risposta era giusta (come nell'artefatto originale). */
export function isKnown(state) {
  return !!state?.last;
}
