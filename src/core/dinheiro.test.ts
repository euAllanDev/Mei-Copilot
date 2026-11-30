import { test } from "node:test";
import assert from "node:assert/strict";
import { formatarReais, paraCentavos } from "./dinheiro.ts";

const n = (s: string) => s.replace(/ /g, " ");

test("formatarReais", () => {
  assert.equal(n(formatarReais(3000)), "R$ 30,00");
  assert.equal(n(formatarReais(125050)), "R$ 1.250,50");
  assert.equal(n(formatarReais(5)), "R$ 0,05");
});

test("paraCentavos aceita números e textos em reais", () => {
  assert.equal(paraCentavos(30), 3000);
  assert.equal(paraCentavos(12.5), 1250);
  assert.equal(paraCentavos("1.250,50"), 125050);
  assert.equal(paraCentavos("R$ 50"), 5000);
  assert.equal(paraCentavos("50,5"), 5050);
  assert.equal(paraCentavos(0.1 + 0.2), 30);
});

test("paraCentavos recusa zero, negativo e lixo", () => {
  assert.equal(paraCentavos("0"), null);
  assert.equal(paraCentavos(-5), null);
  assert.equal(paraCentavos("abc"), null);
  assert.equal(paraCentavos(""), null);
  assert.equal(paraCentavos(Number.NaN), null);
});
