import { test } from "node:test";
import assert from "node:assert/strict";
import { caderno, saldoCliente } from "./saldos.ts";
import type { Lancamento, TipoLancamento } from "./tipos.ts";

let seq = 0;
const l = (tipo: TipoLancamento, valorCentavos: number, data: string, clienteId = "m"): Lancamento => ({
  id: String(++seq), tipo, valorCentavos, clienteId, forma: null, descricao: null, data, criadoEm: new Date(seq),
});

test("saldo soma fiados e desconta pagamentos", () => {
  const ls = [l("fiado", 5000, "2026-11-01"), l("fiado", 2000, "2026-11-02"), l("pagamento", 3000, "2026-11-03"), l("venda", 9999, "2026-11-03", "")];
  assert.equal(saldoCliente("m", ls), 4000);
  assert.equal(saldoCliente("m", [l("fiado", 5000, "2026-11-01"), l("pagamento", 6000, "2026-11-02")]), -1000);
  assert.equal(saldoCliente("x", ls), 0);
});

test("caderno quita fiados mais antigos primeiro", () => {
  const ls = [l("fiado", 4500, "2026-11-21"), l("pagamento", 2500, "2026-11-09"), l("fiado", 2500, "2026-11-01")];
  const cad = caderno("m", ls);
  assert.deepEqual(cad.linhas.map((x) => x.lancamento.data), ["2026-11-01", "2026-11-09", "2026-11-21"]);
  assert.deepEqual(cad.linhas.map((x) => [x.quitado, x.quitadoEm]), [[true, "2026-11-09"], [false, null], [false, null]]);
  assert.equal(cad.saldoCentavos, 4500);
});

test("pagamento parcial não quita", () => {
  const cad = caderno("m", [l("fiado", 2500, "2026-11-01"), l("pagamento", 1000, "2026-11-02")]);
  assert.equal(cad.linhas[0].quitado, false);
  assert.equal(cad.linhas[0].restaCentavos, 1500);
  assert.equal(cad.saldoCentavos, 1500);
});

test("dois pagamentos parciais quitam na data do segundo", () => {
  const cad = caderno("m", [l("fiado", 2500, "2026-11-01"), l("pagamento", 1000, "2026-11-02"), l("pagamento", 1500, "2026-11-05")]);
  assert.equal(cad.linhas[0].quitadoEm, "2026-11-05");
});

test("crédito sobra e quita fiado futuro na data dele", () => {
  const cad = caderno("m", [l("fiado", 5000, "2026-11-01"), l("pagamento", 6000, "2026-11-02"), l("fiado", 800, "2026-11-04")]);
  assert.deepEqual(cad.linhas.filter((x) => x.lancamento.tipo === "fiado").map((x) => x.quitadoEm), ["2026-11-02", "2026-11-04"]);
  assert.equal(cad.saldoCentavos, -200);
});
