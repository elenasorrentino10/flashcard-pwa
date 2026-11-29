import { test } from "node:test";
import assert from "node:assert/strict";
import { parseDeck, serializeDeck, parseCSV, splitCSV, detectDelimiter, toCSV, parseFile, cardId } from "../src/core/parser.js";

test("parseDeck: fronte|retro|nota, con nota facoltativa", () => {
  const { cards, errors } = parseDeck("cane|dog\ngatto|cat|animale domestico");
  assert.equal(errors.length, 0);
  assert.deepEqual(cards.map(({ front, back, note }) => [front, back, note]), [
    ["cane", "dog", ""],
    ["gatto", "cat", "animale domestico"],
  ]);
});

test("parseDeck: ignora righe vuote, commenti, spazi e BOM", () => {
  const { cards } = parseDeck("﻿# titolo\n\n   uno | one  \r\n\n# altro commento\ndue|two\n");
  assert.deepEqual(cards.map((c) => [c.front, c.back]), [["uno", "one"], ["due", "two"]]);
});

test("parseDeck: righe senza retro sono errori con il numero di riga, le altre si salvano", () => {
  const { cards, errors } = parseDeck("ok|fine\nsenza separatore\nvuoto|\n|solo retro");
  assert.equal(cards.length, 1);
  assert.deepEqual(errors.map((e) => e.line), [2, 3, 4]);
});

test("parseDeck: i | in più finiscono nella nota", () => {
  const { cards } = parseDeck("a|b|nota|con|barre");
  assert.equal(cards[0].note, "nota|con|barre");
});

test("parseDeck: carte doppie ignorate con avviso", () => {
  const { cards, warnings } = parseDeck("a|b\na|b|altra nota\na|c");
  assert.equal(cards.length, 2);
  assert.equal(warnings.length, 1);
});

test("cardId: stabile e dipende solo da fronte e retro", () => {
  assert.equal(cardId("cane", "dog"), cardId(" cane ", "dog "));
  assert.notEqual(cardId("cane", "dog"), cardId("dog", "cane"));
  const [a] = parseDeck("cane|dog|nota 1").cards;
  const [b] = parseDeck("cane|dog|nota 2").cards;
  assert.equal(a.id, b.id);
});

test("serializeDeck: andata e ritorno senza perdite", () => {
  const text = "cane|dog\ngatto|cat|nota";
  assert.equal(serializeDeck(parseDeck(text).cards), text);
});

test("serializeDeck: | e a capo dentro un campo non rompono il formato", () => {
  const out = serializeDeck([{ front: "a|b", back: "c\nd", note: "" }]);
  assert.equal(out, "a/b|c d");
  assert.equal(parseDeck(out).cards.length, 1);
});

test("detectDelimiter: virgola, punto e virgola, tab", () => {
  assert.equal(detectDelimiter("a,b,c"), ",");
  assert.equal(detectDelimiter("a;b;c"), ";");
  assert.equal(detectDelimiter("a\tb"), "\t");
  assert.equal(detectDelimiter("solo testo"), ",");
});

test("splitCSV: virgolette, virgolette doppie, a capo dentro un campo", () => {
  const rows = splitCSV('a,"b, c"\n"d ""e""","riga 1\nriga 2"\r\nf,g', ",");
  assert.deepEqual(rows, [["a", "b, c"], ['d "e"', "riga 1\nriga 2"], ["f", "g"]]);
});

test("parseCSV: salta l'intestazione e legge la nota", () => {
  const { cards } = parseCSV("fronte,retro,nota\ncane,dog,\ngatto,cat,miao");
  assert.deepEqual(cards.map((c) => [c.front, c.back, c.note]), [["cane", "dog", ""], ["gatto", "cat", "miao"]]);
});

test("parseCSV: separatore punto e virgola (Excel italiano)", () => {
  const { cards } = parseCSV("Domanda;Risposta\n2+2;4\nCapitale d'Italia;Roma");
  assert.equal(cards.length, 2);
  assert.equal(cards[1].back, "Roma");
});

test("parseCSV: righe senza seconda colonna sono errori", () => {
  const { cards, errors } = parseCSV("a,b\nsolo\n,x\n");
  assert.equal(cards.length, 1);
  assert.deepEqual(errors.map((e) => e.line), [2, 3]);
});

test("toCSV → parseCSV: andata e ritorno con virgole e virgolette", () => {
  const cards = parseDeck('ciao, mondo|hello, world|dice "ciao"\nx|y').cards;
  assert.deepEqual(parseCSV(toCSV(cards)).cards, cards);
});

test("parseFile: sceglie il parser dall'estensione", () => {
  assert.equal(parseFile("mazzo.csv", "a,b").cards.length, 1);
  assert.equal(parseFile("mazzo.TSV", "a\tb").cards.length, 1);
  assert.equal(parseFile("mazzo.txt", "a|b").cards.length, 1);
  assert.equal(parseFile("mazzo.txt", "a,b").cards.length, 0);
});
