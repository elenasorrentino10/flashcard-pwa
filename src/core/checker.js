// Controllo tollerante della risposta scritta (modalità Scrivi).
// Regole:
// - maiuscole, punteggiatura e spazi in più non contano;
// - il testo tra parentesi nella risposta attesa è un aiuto, non va scritto: "fare (do)" → "fare";
// - l'articolo iniziale non conta (a, an, the, il, lo, la, i, gli, le, un, uno, una, l', un') e nemmeno "to" davanti ai verbi inglesi;
// - se la risposta ha alternative separate da "/", "," o ";" basta una di esse;
// - gli accenti: una risposta giusta a parte gli accenti è "quasi giusta" (almost), non giusta.

const ARTICLE = /^(?:(?:the|an|a|il|lo|la|i|gli|le|un|uno|una|to)\s+|(?:l|un)'\s*)/;

/** Toglie accenti e segni diacritici: "perché" → "perche". */
export function stripAccents(s) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "");
}

/**
 * Normalizza una risposta per il confronto.
 * @param {string} s
 * @param {{articles?: boolean, accents?: boolean}} [opts] articles: togli l'articolo iniziale (default true); accents: togli gli accenti (default false)
 */
export function normalize(s, opts = {}) {
  const { articles = true, accents = false } = opts;
  let t = String(s ?? "").toLowerCase().replace(/[’‘`´]/g, "'");
  t = t.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
  if (articles) t = t.replace(ARTICLE, "");
  t = t.replace(/'/g, "");
  t = t.replace(/[.,!?;:¡¿"«»–—\-_]/g, " ").replace(/\s+/g, " ").trim();
  if (accents) t = stripAccents(t);
  return t;
}

/** Numero massimo di parole per considerare i pezzi come alternative (evita di spezzare le frasi). */
export const MAX_ALT_WORDS = 3;

/**
 * Le forme accettate di una risposta: la risposta intera e, se sono brevi, le alternative.
 * "rainy / wet" → ["rainy / wet", "rainy", "wet"].
 * "If you study, you'll pass." → solo la frase intera: i pezzi sono troppo lunghi per essere alternative.
 */
export function alternatives(expected) {
  const full = String(expected ?? "");
  const noParens = full.replace(/\([^)]*\)/g, " ");
  const parts = noParens.split(/\s*[\/,;]\s*/).map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) return [full];
  const short = parts.every((p) => p.split(/\s+/).length <= MAX_ALT_WORDS);
  return short ? [full, ...parts] : [full];
}

/**
 * Confronta la risposta data con quella attesa.
 * @returns {{ok: boolean, almost: boolean}} ok: accettata; almost: giusta solo togliendo gli accenti
 */
export function checkAnswer(expected, given) {
  const g = normalize(given);
  if (!g) return { ok: false, almost: false };
  const alts = alternatives(expected);
  if (alts.some((a) => normalize(a) === g)) return { ok: true, almost: false };
  const gA = normalize(given, { accents: true });
  const almost = alts.some((a) => normalize(a, { accents: true }) === gA);
  return { ok: false, almost };
}

/** Scorciatoia: true se la risposta è accettata. */
export function isAccepted(expected, given) {
  return checkAnswer(expected, given).ok;
}
