import { test } from "node:test";
import assert from "node:assert/strict";
import { crc16, gerarPixCopiaECola } from "./pix.ts";

const chave = "123e4567-e89b-12d3-a456-426614174000"; // 36 chars (chave aleatória)

test("crc16 CCITT-FALSE", () => {
  assert.equal(crc16("123456789"), "29B1");
});

test("estrutura do BR Code com valor", () => {
  const pix = gerarPixCopiaECola({ chave, nome: "Mercearia do Zé", cidade: "Esperança", valorCentavos: 1050 });
  assert.ok(pix.startsWith("000201"));
  assert.ok(pix.includes("0014br.gov.bcb.pix" + "0136" + chave));
  assert.ok(pix.includes("52040000"));
  assert.ok(pix.includes("5303986"));
  assert.ok(pix.includes("540510.50"));
  assert.ok(pix.includes("5802BR"));
  assert.ok(pix.includes("62070503***"));
  const corpo = pix.slice(0, -4);
  assert.ok(corpo.endsWith("6304"));
  assert.equal(pix.slice(-4), crc16(corpo));
});

test("sem valor não tem campo 54", () => {
  const pix = gerarPixCopiaECola({ chave, nome: "Zé", cidade: "Esperança" });
  assert.ok(!pix.includes("530398654"));
  assert.ok(pix.includes("53039865802BR"));
});

test("nome e cidade sem acento, maiúsculos e cortados", () => {
  const pix = gerarPixCopiaECola({ chave, nome: "Padaria São João da Esperança Ltda", cidade: "São José do Rio Preto" });
  assert.ok(pix.includes("5925PADARIA SAO JOAO DA ESPER"));
  assert.ok(pix.includes("6015SAO JOSE DO RIO62"));
});

test("tamanho do campo 26 bate com o conteúdo", () => {
  const pix = gerarPixCopiaECola({ chave: "+5583999990000", nome: "Zé", cidade: "Esperança" });
  const i = pix.indexOf("26");
  const len = Number(pix.slice(i + 2, i + 4));
  assert.equal(pix.slice(i + 4, i + 4 + len), "0014br.gov.bcb.pix0114+5583999990000");
});
