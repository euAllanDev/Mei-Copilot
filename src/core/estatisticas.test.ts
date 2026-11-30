import { test } from "node:test";
import assert from "node:assert/strict";
import { aReceber, caixa, funilCobrancas, inicioPeriodo, promessasResumo, recuperadoNoPeriodo, tempoMedioAtePagar } from "./estatisticas.ts";
import type { Cliente, Lancamento, TipoLancamento } from "./tipos.ts";

let seq = 0;
const l = (tipo: TipoLancamento, valorCentavos: number, data: string, clienteId: string | null = null): Lancamento => ({
  id: String(++seq), tipo, valorCentavos, clienteId, forma: null, descricao: null, data, criadoEm: new Date(seq),
});
const cli = (id: string): Cliente => ({ id, nome: id, telefone: null, limiteCentavos: null });

test("inicioPeriodo", () => {
  assert.equal(inicioPeriodo("hoje", "2026-11-27"), "2026-11-27");
  assert.equal(inicioPeriodo("semana", "2026-11-27"), "2026-11-23");
  assert.equal(inicioPeriodo("semana", "2026-11-29"), "2026-11-23");
  assert.equal(inicioPeriodo("semana", "2026-11-23"), "2026-11-23");
  assert.equal(inicioPeriodo("mes", "2026-11-27"), "2026-11-01");
});

test("caixa", () => {
  const ls = [
    l("venda", 10000, "2026-11-27"), l("venda", 999, "2026-11-20"), l("despesa", 3000, "2026-11-27"),
    l("fiado", 5000, "2026-11-27", "m"), l("pagamento", 2000, "2026-11-27", "m"),
  ];
  assert.deepEqual(caixa(ls, "2026-11-27"), { vendas: 10000, despesas: 3000, recebidoFiado: 2000, saldo: 9000 });
});

test("aReceber e atrasado", () => {
  const ls = [
    l("fiado", 2500, "2026-11-01", "a"), l("pagamento", 1000, "2026-11-20", "a"), l("fiado", 4000, "2026-11-25", "a"),
    l("fiado", 3000, "2026-10-01", "b"), l("pagamento", 5000, "2026-10-02", "b"),
  ];
  assert.deepEqual(aReceber([cli("a"), cli("b")], ls, "2026-11-27"), { totalCentavos: 5500, atrasadoCentavos: 1500 });
});

test("recuperadoNoPeriodo", () => {
  const ls = [l("pagamento", 2000, "2026-11-02", "a"), l("pagamento", 500, "2026-10-30", "a"), l("venda", 100, "2026-11-03")];
  assert.equal(recuperadoNoPeriodo(ls, "2026-11-01"), 2000);
});

test("tempoMedioAtePagar", () => {
  const ls = [
    l("fiado", 1000, "2026-11-01", "a"), l("pagamento", 1000, "2026-11-09", "a"),
    l("fiado", 1000, "2026-11-10", "b"), l("pagamento", 1000, "2026-11-20", "b"),
    l("fiado", 1000, "2026-11-10", "c"),
  ];
  assert.equal(tempoMedioAtePagar(ls), 9);
  assert.equal(tempoMedioAtePagar([l("fiado", 1000, "2026-11-10", "c")]), null);
});

test("promessasResumo", () => {
  const ps = (["cumprida", "cumprida", "quebrada", "aberta"] as const).map((status, i) => ({ id: String(i), clienteId: "a", dataPrometida: "2026-11-01", status }));
  assert.deepEqual(promessasResumo(ps), { cumpridas: 2, quebradas: 1, abertas: 1 });
});

test("funilCobrancas", () => {
  const d = new Date();
  const cs = [
    { enviadaEm: d, abertaEm: d, pixCopiadoEm: d, jaPagueiEm: d, confirmadaEm: d },
    { enviadaEm: d, abertaEm: d, pixCopiadoEm: null, jaPagueiEm: null, confirmadaEm: null },
    { enviadaEm: d, abertaEm: null, pixCopiadoEm: null, jaPagueiEm: null, confirmadaEm: null },
    { enviadaEm: null, abertaEm: null, pixCopiadoEm: null, jaPagueiEm: null, confirmadaEm: null },
  ];
  assert.deepEqual(funilCobrancas(cs), { enviadas: 3, abertas: 2, pixCopiado: 1, pagas: 1 });
});
