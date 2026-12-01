import { test } from "node:test";
import assert from "node:assert/strict";
import { gerarDemo } from "./demo.ts";
import { cobrarHoje } from "./cobrar-hoje.ts";
import { saldoCliente } from "./saldos.ts";
import type { Cliente, Lancamento } from "./tipos.ts";

const hoje = "2026-12-01";

function montar() {
  const demo = gerarDemo(hoje);
  const clientes: Cliente[] = demo.clientes.map((c, i) => ({ id: String(i), ...c }));
  const lancs: Lancamento[] = demo.lancamentos.map((l, i) => ({
    id: "l" + i, tipo: l.tipo, valorCentavos: l.valorCentavos, clienteId: l.cliente === null ? null : String(l.cliente),
    forma: l.forma, descricao: l.descricao, data: l.data, criadoEm: new Date(i),
  }));
  const promessas = demo.promessas.map((p, i) => ({ id: "p" + i, clienteId: String(p.cliente), dataPrometida: p.data, status: p.status }));
  return { demo, clientes, lancs, promessas };
}

test("demo: valores válidos e datas dentro dos últimos 30 dias", () => {
  const { demo } = montar();
  assert.equal(demo.clientes.length, 8);
  for (const l of demo.lancamentos) {
    assert.ok(Number.isInteger(l.valorCentavos) && l.valorCentavos > 0);
    assert.ok(l.data >= "2026-11-02" && l.data <= hoje, l.data);
  }
  assert.deepEqual(gerarDemo(hoje), demo);
});

test("demo: saldos e lista Cobrar hoje mostram todos os casos", () => {
  const { clientes, lancs, promessas } = montar();
  assert.equal(saldoCliente("0", lancs), 8200);
  assert.equal(saldoCliente("2", lancs), 0);
  assert.equal(saldoCliente("5", lancs), 0);
  const lista = cobrarHoje({ clientes, lancs, promessas, hoje });
  const motivos = Object.fromEntries(lista.map((i) => [i.cliente.nome, i.motivos]));
  assert.deepEqual(motivos["Dona Maria Souza"], ["prometeu_hoje"]);
  assert.ok(motivos["Seu João Batista"].includes("parado"));
  assert.ok(motivos["Zé do Bar"].includes("acima_limite"));
  assert.ok(motivos["Dona Lúcia"].includes("promessa_vencida"));
  assert.equal(motivos["Ana Paula"], undefined);
  assert.equal(lista[0].cliente.nome, "Dona Maria Souza");
});
