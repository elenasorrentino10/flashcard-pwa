// Parser dei mazzi: formato a righe "fronte|retro|nota" e CSV.
// Modulo puro, senza DOM: gira nel browser, in Electron e in Node (test).

/** Hash FNV-1a a 32 bit, in base 36. Serve per dare alle carte un id stabile. */
export function hashString(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/** Id della carta: dipende solo da fronte e retro, così reimportare un mazzo non perde i progressi. */
export function cardId(front, back) {
  return "c" + hashString(front.trim() + "\u0000" + back.trim());
}

function makeCard(front, back, note) {
  front = (front || "").trim();
  back = (back || "").trim();
  note = (note || "").trim();
  return { id: cardId(front, back), front, back, note };
}

/** Toglie i duplicati (stesso fronte e retro), tenendo la prima carta. */
function dedupe(cards, warnings) {
  const seen = new Set();
  const out = [];
  for (const c of cards) {
    if (seen.has(c.id)) {
      warnings.push({ line: c._line, text: `Carta doppia: "${c.front}"` });
      continue;
    }
    seen.add(c.id);
    out.push(c);
  }
  return out.map(({ _line, ...c }) => c);
}

/**
 * Legge un mazzo scritto come righe "fronte|retro|nota".
 * - le righe vuote e quelle che iniziano con # sono ignorate;
 * - la nota è facoltativa; altri "|" dopo il terzo finiscono nella nota;
 * - una riga senza retro è un errore (riportato, non blocca le altre).
 * @returns {{cards: Array<{id,front,back,note}>, errors: Array<{line,text}>, warnings: Array<{line,text}>}}
 */
export function parseDeck(text) {
  const cards = [];
  const errors = [];
  const warnings = [];
  const lines = String(text ?? "").replace(/^﻿/, "").split(/\r?\n/);
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith("#")) return;
    const parts = line.split("|");
    const front = parts[0].trim();
    const back = (parts[1] ?? "").trim();
    const note = parts.slice(2).join("|").trim();
    if (!front || !back) {
      errors.push({ line: i + 1, text: line });
      return;
    }
    cards.push({ ...makeCard(front, back, note), _line: i + 1 });
  });
  return { cards: dedupe(cards, warnings), errors, warnings };
}

/** Scrive le carte nel formato a righe. Un "|" dentro un campo diventa "/" per non rompere il formato. */
export function serializeDeck(cards) {
  const clean = (s) => String(s ?? "").replace(/\|/g, "/").replace(/\r?\n/g, " ").trim();
  return cards
    .map((c) => {
      const f = [clean(c.front), clean(c.back)];
      if (clean(c.note)) f.push(clean(c.note));
      return f.join("|");
    })
    .join("\n");
}

/** Sceglie il separatore CSV guardando la prima riga non vuota: tab, punto e virgola o virgola. */
export function detectDelimiter(text) {
  const first = String(text ?? "").split(/\r?\n/).find((l) => l.trim()) || "";
  const count = (ch) => first.split(ch).length - 1;
  const candidates = [["\t", count("\t")], [";", count(";")], [",", count(",")]];
  candidates.sort((a, b) => b[1] - a[1]);
  return candidates[0][1] > 0 ? candidates[0][0] : ",";
}

/** Divide un testo CSV in righe di campi (RFC 4180: virgolette, "" come virgoletta, a capo dentro le virgolette). */
export function splitCSV(text, delimiter) {
  const s = String(text ?? "").replace(/^﻿/, "");
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inQuotes) {
      if (ch === '"') {
        if (s[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += ch;
    } else if (ch === '"' && field === "") {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field); field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && s[i + 1] === "\n") i++;
      row.push(field); rows.push(row);
      row = []; field = "";
    } else field += ch;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows;
}

const HEADER_WORDS = new Set(["front", "back", "note", "notes", "fronte", "retro", "nota", "note", "domanda", "risposta", "question", "answer", "term", "definition", "termine", "definizione"]);

/**
 * Legge un CSV con colonne fronte, retro, nota (la terza è facoltativa).
 * Il separatore si riconosce da solo; una riga di intestazione (es. "fronte,retro") viene saltata.
 */
export function parseCSV(text, delimiter = detectDelimiter(text)) {
  const rows = splitCSV(text, delimiter);
  const cards = [];
  const errors = [];
  const warnings = [];
  rows.forEach((r, i) => {
    if (r.every((f) => !f.trim())) return;
    if (i === 0 && r.slice(0, 2).every((f) => HEADER_WORDS.has(f.trim().toLowerCase()))) return;
    const [front = "", back = "", ...rest] = r;
    if (!front.trim() || !back.trim()) {
      errors.push({ line: i + 1, text: r.join(delimiter) });
      return;
    }
    cards.push({ ...makeCard(front, back, rest.join(" ").trim()), _line: i + 1 });
  });
  return { cards: dedupe(cards, warnings), errors, warnings };
}

/** Scrive le carte in CSV (virgola, intestazione fronte,retro,nota). */
export function toCSV(cards) {
  const q = (s) => {
    s = String(s ?? "");
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  return ["fronte,retro,nota", ...cards.map((c) => [c.front, c.back, c.note].map(q).join(","))].join("\n");
}

/** Sceglie il parser dal nome del file: .csv/.tsv → CSV, tutto il resto → formato a righe. */
export function parseFile(name, text) {
  return /\.(csv|tsv)$/i.test(name || "") ? parseCSV(text) : parseDeck(text);
}
