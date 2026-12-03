import { test } from "node:test";
import assert from "node:assert/strict";
import { cobrancaAtiva, gerarToken, linkWhatsApp, mensagemCobranca, primeiroNome } from "./cobranca.ts";

const base = { primeiroNome: "Maria", negocio: "Mercearia do Zé", valorCentavos: 5000, linkPagina: "https://copiloto.app/c/abc" };
const n = (s: string) => s.replace(/ /g, " ");

test("mensagem gentil", () => {
  const m = n(mensagemCobranca({ ...base, tom: "gentil" }));
  for (const parte of ["Maria", "R$ 50,00", "Mercearia do Zé", "https://copiloto.app/c/abc"]) assert.ok(m.includes(parte), parte);
  assert.ok(!/atrasad/i.test(m));
});

test("mensagem firme", () => {
  const m = n(mensagemCobranca({ ...base, tom: "firme" }));
  assert.ok(m.includes("em aberto"));
  assert.ok(m.includes("https://copiloto.app/c/abc"));
  assert.ok(m.includes("R$ 50,00"));
});

test("linkWhatsApp com e sem telefone", () => {
  const t = "Oi, Maria! Tudo bem? R$ 50,00 & mais";
  const com = linkWhatsApp(t, "5583999990000");
  assert.ok(com.startsWith("https://wa.me/5583999990000?text="));
  assert.equal(decodeURIComponent(com.split("text=")[1]), t);
  assert.ok(linkWhatsApp(t).startsWith("https://wa.me/?text="));
  assert.ok(linkWhatsApp(t, null).startsWith("https://wa.me/?text="));
});

test("gerarToken é longo e não repete", () => {
  const vistos = new Set<string>();
  for (let i = 0; i < 1000; i++) {
    const t = gerarToken();
    assert.match(t, /^[A-Za-z0-9_-]{22,}$/);
    vistos.add(t);
  }
  assert.equal(vistos.size, 1000);
});

test("cobrancaAtiva", () => {
  const agora = new Date("2026-12-31T12:00:00Z");
  const dias = (d: number) => new Date(agora.getTime() - d * 86_400_000);
  assert.equal(cobrancaAtiva({ criadaEm: dias(29), confirmadaEm: null }, agora), true);
  assert.equal(cobrancaAtiva({ criadaEm: dias(31), confirmadaEm: null }, agora), false);
  assert.equal(cobrancaAtiva({ criadaEm: dias(1), confirmadaEm: dias(0) }, agora), false);
});

test("primeiroNome", () => {
  assert.equal(primeiroNome("  maria souza "), "Maria");
  assert.equal(primeiroNome("ZÉ"), "Zé");
  assert.equal(primeiroNome(""), "");
  assert.equal(primeiroNome("Seu João Batista"), "Seu João");
  assert.equal(primeiroNome("dona maria souza"), "Dona Maria");
  assert.equal(primeiroNome("Seu"), "Seu");
});
