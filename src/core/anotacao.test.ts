import { test } from "node:test";
import assert from "node:assert/strict";
import { avisoLimite, interpretarQuando, rascunhoCompleto, rascunhoDaIA, rascunhoParaFormulario, resumoRascunho, validarAnotacao } from "./anotacao.ts";
import type { Cliente } from "./tipos.ts";

const n = (s: string) => s.replace(/ /g, " ");
const c = (id: string, nome: string, limiteCentavos: number | null = null): Cliente => ({ id, nome, telefone: null, limiteCentavos });
const clientes = [c("1", "Maria do Bar"), c("2", "Maria Silva"), c("3", "João", 10000)];
const hoje = "2026-11-27"; // sexta

test("interpretarQuando", () => {
  assert.equal(interpretarQuando("2026-12-10", hoje), "2026-12-10");
  assert.equal(interpretarQuando("hoje", hoje), "2026-11-27");
  assert.equal(interpretarQuando("amanhã", hoje), "2026-11-28");
  assert.equal(interpretarQuando("sexta", hoje), "2026-12-04");
  assert.equal(interpretarQuando("segunda-feira", hoje), "2026-11-30");
  assert.equal(interpretarQuando("Sábado", hoje), "2026-11-28");
  assert.equal(interpretarQuando("dia 10", hoje), "2026-12-10");
  assert.equal(interpretarQuando("dia 30", hoje), "2026-11-30");
  assert.equal(interpretarQuando("dia 31", "2026-02-10"), "2026-02-28");
  assert.equal(interpretarQuando("um dia aí", hoje), null);
  assert.equal(interpretarQuando(null, hoje), null);
});

test("rascunho com homônimos não escolhe sozinho", () => {
  const r = rascunhoDaIA({ tipo: "fiado", cliente: "maria", valor: 50, quando: "sexta" }, clientes, hoje);
  assert.equal(r.tipo, "fiado");
  assert.equal(r.clienteId, null);
  assert.equal(r.clienteNome, "maria");
  assert.deepEqual(r.opcoesCliente.map((x) => x.id), ["1", "2"]);
  assert.equal(r.valorCentavos, 5000);
  assert.equal(r.prometeuPara, "2026-12-04");
  assert.equal(rascunhoCompleto(r), false);
});

test("rascunho com cliente único, novo e lixo", () => {
  const r = rascunhoDaIA({ tipo: "pagamento", cliente: "joao", valor: "20", forma: "dinheiro" }, clientes, hoje);
  assert.equal(r.clienteId, "3");
  assert.equal(r.forma, "dinheiro");
  assert.equal(rascunhoCompleto(r), true);

  const novo = rascunhoDaIA({ tipo: "fiado", cliente: "Pedro", valor: 10 }, clientes, hoje);
  assert.equal(novo.clienteId, null);
  assert.deepEqual(novo.opcoesCliente, []);
  assert.equal(rascunhoCompleto(novo), true);

  assert.equal(rascunhoDaIA({ tipo: "xyz", valor: 10 }, clientes, hoje).tipo, null);
  const vazio = rascunhoDaIA("texto", clientes, hoje);
  assert.equal(vazio.tipo, null);
  assert.ok(vazio.avisos.length > 0);
  assert.equal(rascunhoDaIA(null, clientes, hoje).valorCentavos, null);
  const semValor = rascunhoDaIA({ tipo: "venda", valor: 0 }, clientes, hoje);
  assert.equal(semValor.valorCentavos, null);
  assert.equal(rascunhoCompleto(semValor), false);
});

test("validarAnotacao", () => {
  const semCliente = validarAnotacao({ tipo: "fiado", valor: "50" }, clientes, hoje);
  assert.equal(semCliente.ok, false);
  if (!semCliente.ok) assert.ok(semCliente.erros.cliente);

  const zero = validarAnotacao({ tipo: "venda", valor: "0" }, clientes, hoje);
  assert.equal(zero.ok, false);
  if (!zero.ok) assert.ok(zero.erros.valor);

  const novo = validarAnotacao({ tipo: "fiado", valor: "37,00", clienteNome: " Ana Lima ", telefone: "(83) 99999-0000", prometeuPara: "2026-12-04" }, clientes, hoje);
  assert.equal(novo.ok, true);
  if (novo.ok) {
    assert.deepEqual(novo.anotacao.clienteNovo, { nome: "Ana Lima", telefone: "5583999990000" });
    assert.equal(novo.anotacao.valorCentavos, 3700);
    assert.equal(novo.anotacao.data, hoje);
    assert.equal(novo.anotacao.prometeuPara, "2026-12-04");
  }

  const existentePorNome = validarAnotacao({ tipo: "fiado", valor: "10", clienteNome: "joão" }, clientes, hoje);
  assert.ok(existentePorNome.ok && existentePorNome.anotacao.clienteId === "3" && existentePorNome.anotacao.clienteNovo === null);

  const venda = validarAnotacao({ tipo: "venda", valor: "30", descricao: "bolo", forma: "pix" }, clientes, hoje);
  assert.ok(venda.ok && venda.anotacao.clienteId === null && venda.anotacao.forma === "pix");

  const promessaPassada = validarAnotacao({ tipo: "fiado", valor: "10", clienteId: "3", prometeuPara: "2026-11-01" }, clientes, hoje);
  assert.equal(promessaPassada.ok, false);

  const telRuim = validarAnotacao({ tipo: "fiado", valor: "10", clienteNome: "Bia", telefone: "123" }, clientes, hoje);
  assert.equal(telRuim.ok, false);

  const idInexistente = validarAnotacao({ tipo: "fiado", valor: "10", clienteId: "999" }, clientes, hoje);
  assert.equal(idInexistente.ok, false);
});

test("rascunhoParaFormulario volta a validar", () => {
  const r = rascunhoDaIA({ tipo: "pagamento", cliente: "joao", valor: 20, forma: "pix" }, clientes, hoje);
  const v = validarAnotacao(rascunhoParaFormulario(r), clientes, hoje);
  assert.ok(v.ok && v.anotacao.clienteId === "3" && v.anotacao.valorCentavos === 2000);
});

test("avisoLimite", () => {
  const v = validarAnotacao({ tipo: "fiado", valor: "30", clienteId: "3" }, clientes, hoje);
  assert.ok(v.ok);
  if (v.ok) {
    const aviso = avisoLimite(v.anotacao, clientes, 8000);
    assert.ok(aviso && n(aviso).includes("R$ 100,00"));
    assert.equal(avisoLimite(v.anotacao, clientes, 1000), null);
  }
});

test("resumoRascunho", () => {
  const amb = n(resumoRascunho(rascunhoDaIA({ tipo: "fiado", cliente: "maria", valor: 50 }, clientes, hoje)));
  assert.ok(amb.includes("Maria do Bar") && amb.includes("Maria Silva"));
  const ok = n(resumoRascunho(rascunhoDaIA({ tipo: "fiado", cliente: "joao", valor: 50, quando: "sexta" }, clientes, hoje)));
  assert.ok(ok.includes("R$ 50,00") && ok.includes("João") && ok.includes("04/12"));
  assert.ok(n(resumoRascunho(rascunhoDaIA({ tipo: "venda" }, clientes, hoje))).toLowerCase().includes("valor"));
});

test("formulário com nome sem 'Seu' usa o cliente que já existe", () => {
  const cs = [c("9", "Seu Severino")];
  const v = validarAnotacao({ tipo: "fiado", valor: "28", clienteNome: "severino" }, cs, hoje);
  assert.ok(v.ok && v.anotacao.clienteId === "9" && v.anotacao.clienteNovo === null);
  const r = rascunhoDaIA({ tipo: "fiado", cliente: "Severino", valor: 28 }, cs, hoje);
  assert.equal(r.clienteId, "9");
});
