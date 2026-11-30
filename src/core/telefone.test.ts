import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizarTelefone } from "./telefone.ts";

test("normaliza formatos variados para 55DDD...", () => {
  assert.equal(normalizarTelefone("+55 (83) 9 9999-0000"), "5583999990000");
  assert.equal(normalizarTelefone("83999990000"), "5583999990000");
  assert.equal(normalizarTelefone("(83) 3333-4444"), "558333334444");
  assert.equal(normalizarTelefone("5583999990000"), "5583999990000");
});

test("recusa números curtos ou estranhos", () => {
  assert.equal(normalizarTelefone("123"), null);
  assert.equal(normalizarTelefone(""), null);
  assert.equal(normalizarTelefone("4483999990000"), null);
});
