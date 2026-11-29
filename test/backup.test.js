import { test } from "node:test";
import assert from "node:assert/strict";
import { createStore, memoryStorage, validateBackup, BACKUP_APP } from "../src/core/store.js";

const NOW = new Date(2026, 10, 29, 15, 0).getTime();

function filledStore() {
  const s = createStore(memoryStorage());
  const { deck } = s.saveDeck({ name: "Spagnolo", description: "base", text: "perro|cane\ngato|gatto|nota" });
  s.record(deck.id, deck.cards[0].id, true, NOW);
  s.setSettings({ mode: "write", dir: "bf" });
  return { s, deck };
}

test("backup: esporta e ripristina mazzi, progressi e impostazioni su un altro computer", () => {
  const { s, deck } = filledStore();
  const json = JSON.stringify(s.exportBackup(NOW));
  const other = createStore(memoryStorage());
  other.saveDeck({ name: "Da sostituire", text: "x|y" });
  const res = other.importBackup(json);
  assert.deepEqual(res, { decks: 1, cards: 2 });
  assert.deepEqual(other.listDecks().map((d) => d.name), ["Spagnolo"]);
  assert.equal(other.getState(deck.id, deck.cards[0].id).last, true);
  assert.equal(other.getSettings().mode, "write");
  assert.equal(other.getSettings().dir, "bf");
});

test("backup: dopo il ripristino i mazzi d'esempio non tornano", () => {
  const { s } = filledStore();
  const storage = memoryStorage();
  createStore(storage).importBackup(s.exportBackup());
  assert.equal(createStore(storage).seed([{ name: "Esempio", text: "a|b" }]), false);
});

test("backup: il file contiene nome dell'app, versione e data", () => {
  const b = createStore(memoryStorage()).exportBackup(NOW);
  assert.equal(b.app, BACKUP_APP);
  assert.equal(b.version, 1);
  assert.equal(b.exportedAt, new Date(NOW).toISOString());
});

test("backup: file non validi vengono rifiutati senza toccare i dati", () => {
  const { s } = filledStore();
  const before = JSON.stringify(s.exportBackup(NOW));
  for (const bad of ["non json", "{}", JSON.stringify({ app: "altro", decks: [] }), JSON.stringify({ app: BACKUP_APP, version: 99, decks: [] }), JSON.stringify({ app: BACKUP_APP, version: 1 }), JSON.stringify({ app: BACKUP_APP, version: 1, decks: [{ id: "a", cards: [] }, { id: "a", cards: [] }] })]) {
    assert.throws(() => s.importBackup(bad), Error, bad);
  }
  assert.equal(JSON.stringify(s.exportBackup(NOW)), before);
});

test("backup: ripulisce campi strani e progressi di carte che non esistono", () => {
  const b = validateBackup({
    app: BACKUP_APP,
    version: 1,
    decks: [{ id: "d1", name: "X", cards: [{ front: "a", back: "b", note: "", id: "falso" }, { front: "", back: "senza fronte" }] }],
    progress: { d1: { nonEsiste: { box: 2, due: 0, last: true } }, d2: { x: { box: 1, due: 0 } } },
    settings: { mode: "volare", dir: "bf" },
  });
  assert.equal(b.decks[0].cards.length, 1);
  assert.notEqual(b.decks[0].cards[0].id, "falso");
  assert.deepEqual(b.progress, {});
  assert.deepEqual(b.settings, { dir: "bf" });
});

test("backup: la scatola di Leitner resta tra 1 e 5", () => {
  const { s, deck } = filledStore();
  const raw = s.exportBackup();
  raw.progress[deck.id][deck.cards[0].id].box = 42;
  const b = validateBackup(raw);
  assert.equal(b.progress[deck.id][deck.cards[0].id].box, 5);
});
