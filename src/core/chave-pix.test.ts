import { test } from "node:test";
import assert from "node:assert/strict";
import { detectarChave } from "./chave-pix.ts";

test("CPF com ou sem pontuação", () => {
  assert.deepEqual(pick(detectarChave("529.982.247-25")), { tipo: "cpf", valida: true, chave: "52998224725" });
  assert.deepEqual(pick(detectarChave("52998224725")), { tipo: "cpf", valida: true, chave: "52998224725" });
  assert.equal(detectarChave("529.982.247-25").exibicao, "529.982.247-25");
});

test("CPF com pontuação mas dígito errado é inválido", () => {
  const r = detectarChave("529.982.247-26");
  assert.equal(r.tipo, "cpf");
  assert.equal(r.valida, false);
});

test("CNPJ", () => {
  assert.deepEqual(pick(detectarChave("11.222.333/0001-81")), { tipo: "cnpj", valida: true, chave: "11222333000181" });
  assert.equal(detectarChave("11222333000181").exibicao, "11.222.333/0001-81");
  assert.equal(detectarChave("11.222.333/0001-80").valida, false);
});

test("celular vira +55 com DDD", () => {
  assert.deepEqual(pick(detectarChave("(83) 98672-3802")), { tipo: "celular", valida: true, chave: "+5583986723802" });
  assert.deepEqual(pick(detectarChave("+55 83 98672-3802")), { tipo: "celular", valida: true, chave: "+5583986723802" });
  assert.deepEqual(pick(detectarChave("83986723802")), { tipo: "celular", valida: true, chave: "+5583986723802" });
  assert.equal(detectarChave("83986723802").exibicao, "(83) 98672-3802");
});

test("e-mail em minúsculas", () => {
  assert.deepEqual(pick(detectarChave(" Allan@Exemplo.com ")), { tipo: "email", valida: true, chave: "allan@exemplo.com" });
  assert.equal(detectarChave("allan@").valida, false);
});

test("chave aleatória", () => {
  const evp = "123E4567-E89B-12D3-A456-426614174000";
  assert.deepEqual(pick(detectarChave(evp)), { tipo: "aleatoria", valida: true, chave: evp.toLowerCase() });
});

test("vazio e texto solto", () => {
  assert.equal(detectarChave("   ").tipo, "vazia");
  assert.equal(detectarChave("abc").valida, false);
  assert.equal(detectarChave("8398").valida, false);
});

function pick(r: { tipo: string; valida: boolean; chave: string }) {
  return { tipo: r.tipo, valida: r.valida, chave: r.chave };
}
