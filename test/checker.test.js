import { test } from "node:test";
import assert from "node:assert/strict";
import { normalize, alternatives, checkAnswer, isAccepted } from "../src/core/checker.js";

test("normalize: maiuscole, punteggiatura, spazi, apostrofi tipografici", () => {
  assert.equal(normalize("  Hello,   WORLD! "), "hello world");
  assert.equal(normalize("I’ve sprained my ankle."), "ive sprained my ankle");
  assert.equal(normalize("I've sprained my ankle"), "ive sprained my ankle");
});

test("normalize: il testo tra parentesi non conta", () => {
  assert.equal(normalize("fare (do)"), "fare");
});

test("normalize: toglie l'articolo iniziale inglese e italiano", () => {
  for (const [a, b] of [["the cat", "cat"], ["a bruise", "bruise"], ["an allergy", "allergy"], ["il cane", "cane"], ["gli amici", "amici"], ["l'acqua", "acqua"], ["un'amica", "amica"], ["uno zaino", "zaino"]]) {
    assert.equal(normalize(a), b, a);
  }
  assert.equal(normalize("the cat", { articles: false }), "the cat");
});

test("isAccepted: risposta esatta, maiuscole e punto finale", () => {
  assert.ok(isAccepted("waist", "Waist"));
  assert.ok(isAccepted("I've sprained my ankle.", "i've sprained my ankle"));
});

test("isAccepted: articolo presente o assente da entrambe le parti", () => {
  assert.ok(isAccepted("a bruise", "bruise"));
  assert.ok(isAccepted("bruise", "a bruise"));
  assert.ok(isAccepted("an allergy", "the allergy"));
  assert.ok(isAccepted("La Valletta", "Valletta"));
});

test("isAccepted: \"to\" davanti al verbo inglese è facoltativo", () => {
  assert.ok(isAccepted("give up", "to give up"));
});

test("isAccepted: alternative separate da / , ;", () => {
  assert.ok(isAccepted("rainy / wet", "wet"));
  assert.ok(isAccepted("rainy / wet", "rainy"));
  assert.ok(isAccepted("turn off / switch off", "switch off"));
  assert.ok(isAccepted("dipinto, quadro", "quadro"));
  assert.ok(isAccepted("cashpoint / ATM", "atm"));
  assert.ok(isAccepted("rainy / wet", "rainy / wet"));
});

test("isAccepted: le frasi con virgola non si spezzano in alternative", () => {
  const ans = "If you study, you'll pass the exam.";
  assert.equal(alternatives(ans).length, 1);
  assert.ok(!isAccepted(ans, "if you study"));
  assert.ok(isAccepted(ans, "if you study you'll pass the exam"));
});

test("isAccepted: alternativa con aiuto tra parentesi", () => {
  assert.ok(isAccepted("science fiction (sci-fi)", "science fiction"));
});

test("isAccepted: risposte sbagliate o vuote", () => {
  assert.ok(!isAccepted("waist", "waste"));
  assert.ok(!isAccepted("taught", "teached"));
  assert.ok(!isAccepted("waist", ""));
  assert.ok(!isAccepted("waist", "   "));
  assert.ok(!isAccepted("rainy / wet", "rain"));
});

test("checkAnswer: senza accenti è \"quasi\", non giusta", () => {
  assert.deepEqual(checkAnswer("perché", "perche"), { ok: false, almost: true });
  assert.deepEqual(checkAnswer("perché", "perché"), { ok: true, almost: false });
  assert.deepEqual(checkAnswer("città / paese", "citta"), { ok: false, almost: true });
  assert.deepEqual(checkAnswer("perché", "quando"), { ok: false, almost: false });
});
