import { test } from "node:test";
import assert from "node:assert/strict";
import { shuffle, buildSession, orient, MIX_SIZE } from "../src/core/session.js";
import { review, isDue, isKnown, startOfDay, DAY, MAX_BOX } from "../src/core/leitner.js";
import { createStore, memoryStorage } from "../src/core/store.js";
import { SAMPLES } from "../src/samples.js";
import { parseDeck } from "../src/core/parser.js";

// rng deterministico
function seeded(seed = 1) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}
const items = (n, deckId = "d") => Array.from({ length: n }, (_, i) => ({ deckId, card: { id: "c" + i, front: "f" + i, back: "b" + i, note: "" } }));
const NOW = new Date(2026, 10, 29, 15, 0).getTime();

test("shuffle: stessi elementi, array originale intatto", () => {
  const a = [1, 2, 3, 4, 5, 6];
  const s = shuffle(a, seeded(7));
  assert.deepEqual([...s].sort(), a);
  assert.deepEqual(a, [1, 2, 3, 4, 5, 6]);
});

test("buildSession: mix limitato a 30 carte, senza ripetizioni", () => {
  const q = buildSession(items(100), { getState: () => undefined, limit: MIX_SIZE, rng: seeded(3) });
  assert.equal(q.length, 30);
  assert.equal(new Set(q.map((x) => x.card.id)).size, 30);
});

test("buildSession: \"solo da ripassare\" esclude le carte sapute", () => {
  const states = { c0: { last: true }, c1: { last: false } };
  const q = buildSession(items(3), { getState: (_, id) => states[id], filter: "unknown" });
  assert.deepEqual(q.map((x) => x.card.id).sort(), ["c1", "c2"]);
});

test("buildSession: \"scadute oggi\" usa le scadenze Leitner", () => {
  const states = { c0: { due: NOW + DAY }, c1: { due: NOW - 1 } };
  const q = buildSession(items(3), { getState: (_, id) => states[id], filter: "due", now: NOW });
  assert.deepEqual(q.map((x) => x.card.id).sort(), ["c1", "c2"]);
});

test("orient: direzioni fronte→retro, retro→fronte, a caso", () => {
  const c = { front: "cane", back: "dog", note: "n" };
  assert.deepEqual(orient(c, "fb"), { prompt: "cane", answer: "dog", note: "n", reversed: false });
  assert.deepEqual(orient(c, "bf"), { prompt: "dog", answer: "cane", note: "n", reversed: true });
  assert.equal(orient(c, "random", () => 0.1).reversed, true);
  assert.equal(orient(c, "random", () => 0.9).reversed, false);
});

test("leitner: giusta sale di scatola e scade più tardi, sbagliata torna alla 1", () => {
  let s = review(undefined, true, NOW);
  assert.equal(s.box, 1);
  assert.equal(s.due, startOfDay(NOW));
  s = review(s, true, NOW);
  assert.equal(s.box, 2);
  assert.equal(s.due, startOfDay(NOW) + DAY);
  s = review(s, true, NOW);
  assert.equal(s.due, startOfDay(NOW) + 3 * DAY);
  s = review(s, false, NOW);
  assert.deepEqual(s, { box: 1, due: startOfDay(NOW), last: false });
});

test("leitner: la scatola non supera la massima", () => {
  let s;
  for (let i = 0; i < 10; i++) s = review(s, true, NOW);
  assert.equal(s.box, MAX_BOX);
});

test("leitner: isDue e isKnown", () => {
  assert.ok(isDue(undefined, NOW));
  assert.ok(!isDue({ due: NOW + 1 }, NOW));
  assert.ok(!isKnown(undefined));
  assert.ok(isKnown({ last: true }));
});

test("store: mazzi d'esempio caricati una volta sola", () => {
  const storage = memoryStorage();
  const s = createStore(storage);
  assert.equal(s.seed(SAMPLES), true);
  assert.equal(s.listDecks().length, SAMPLES.length);
  s.deleteDeck(s.listDecks()[0].id);
  const s2 = createStore(storage);
  assert.equal(s2.seed(SAMPLES), false);
  assert.equal(s2.listDecks().length, SAMPLES.length - 1);
});

test("store: crea, modifica, salva progressi e li ritrova dopo il riavvio", () => {
  const storage = memoryStorage();
  const s = createStore(storage);
  const { deck } = s.saveDeck({ name: "Prova", text: "a|1\nb|2" });
  const [ca, cb] = deck.cards;
  s.record(deck.id, ca.id, true, NOW);
  s.record(deck.id, cb.id, false, NOW);
  // modifico il mazzo: tolgo b, correggo la nota di a, aggiungo c
  s.saveDeck({ id: deck.id, name: "Prova 2", text: "a|1|nota\nc|3" });
  const again = createStore(storage);
  const d = again.getDeck(deck.id);
  assert.equal(d.name, "Prova 2");
  assert.equal(d.cards.length, 2);
  assert.equal(again.getState(deck.id, ca.id).last, true, "il progresso di a resta");
  assert.equal(again.getState(deck.id, cb.id), undefined, "il progresso di b sparisce");
});

test("store: impostazioni e azzeramento progressi", () => {
  const storage = memoryStorage();
  const s = createStore(storage);
  s.setSettings({ mode: "write" });
  assert.equal(createStore(storage).getSettings().mode, "write");
  assert.equal(createStore(storage).getSettings().dir, "fb");
  const { deck } = s.saveDeck({ name: "X", text: "a|1" });
  s.record(deck.id, deck.cards[0].id, true);
  s.resetProgress();
  assert.equal(s.getState(deck.id, deck.cards[0].id), undefined);
});

test("store: dati rovinati in localStorage non bloccano l'app", () => {
  const storage = memoryStorage();
  storage.setItem("fc.decks", "{non è json");
  const s = createStore(storage);
  assert.deepEqual(s.listDecks(), []);
});

test("mazzi d'esempio: tutte le righe sono valide", () => {
  for (const sample of SAMPLES) {
    const { cards, errors, warnings } = parseDeck(sample.text);
    assert.equal(errors.length, 0, sample.name);
    assert.equal(warnings.length, 0, sample.name);
    assert.ok(cards.length >= 10, sample.name);
  }
});
