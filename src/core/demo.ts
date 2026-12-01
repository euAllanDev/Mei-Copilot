// Dados de exemplo para demonstrar o app (gravação do pitch, testes com comerciantes).
import { somarDias } from "./datas.ts";
import type { Forma, TipoLancamento } from "./tipos.ts";

export type DemoCliente = { nome: string; telefone: string | null; limiteCentavos: number | null };
export type DemoLancamento = { cliente: number | null; tipo: TipoLancamento; valorCentavos: number; forma: Forma | null; descricao: string | null; data: string };
export type DemoPromessa = { cliente: number; data: string; status: "aberta" | "cumprida" | "quebrada" };
export type DemoCobranca = {
  cliente: number; valorCentavos: number; tom: "gentil" | "firme";
  enviada: string; aberta: string | null; pixCopiado: string | null; jaPaguei: string | null; confirmada: string | null;
};
export type Demo = { clientes: DemoCliente[]; lancamentos: DemoLancamento[]; promessas: DemoPromessa[]; cobrancas: DemoCobranca[] };

const R = (reais: number) => Math.round(reais * 100);

/** Gera um caderninho de exemplo com 30 dias de histórico terminando em `hoje`. Sempre o mesmo resultado para o mesmo dia. */
export function gerarDemo(hoje: string): Demo {
  const d = (n: number) => somarDias(hoje, n);
  const clientes: DemoCliente[] = [
    { nome: "Dona Maria Souza", telefone: "5583999990001", limiteCentavos: null },
    { nome: "Seu João Batista", telefone: "5583999990002", limiteCentavos: null },
    { nome: "Bia Lima", telefone: null, limiteCentavos: null },
    { nome: "Zé do Bar", telefone: "5583999990004", limiteCentavos: R(100) },
    { nome: "Dona Lúcia", telefone: null, limiteCentavos: null },
    { nome: "Carlos Mecânico", telefone: "5583999990006", limiteCentavos: null },
    { nome: "Ana Paula", telefone: null, limiteCentavos: null },
    { nome: "Seu Severino", telefone: null, limiteCentavos: null },
  ];
  const f = (cliente: number, reais: number, dia: number, descricao: string): DemoLancamento =>
    ({ cliente, tipo: "fiado", valorCentavos: R(reais), forma: null, descricao, data: d(dia) });
  const p = (cliente: number, reais: number, dia: number, forma: Forma): DemoLancamento =>
    ({ cliente, tipo: "pagamento", valorCentavos: R(reais), forma, descricao: null, data: d(dia) });

  const lancamentos: DemoLancamento[] = [
    f(0, 45, -20, "feira"), p(0, 45, -12, "pix"), f(0, 37, -5, "bolo"), f(0, 45, -2, "pão e leite"),
    f(1, 120, -28, "gás"), f(1, 35, -21, "arroz e feijão"),
    f(2, 37, -15, "bolo"), p(2, 37, -9, "pix"),
    f(3, 80, -10, "bebidas"), f(3, 40, -3, "bebidas"),
    f(4, 60, -25, "mercado"), p(4, 30, -18, "dinheiro"),
    f(5, 150, -14, "material"), p(5, 150, -4, "pix"),
    f(6, 25, -1, "café e pão"),
    f(7, 90, -17, "compras do mês"), p(7, 40, -8, "dinheiro"),
  ];
  const vendas = [182, 240, 96, 310, 205, 150, 0, 268, 199, 175, 322, 140, 210, 260, 185, 230, 0, 290, 160, 215, 245, 120, 280, 195, 170, 300, 0, 255, 220, 140];
  vendas.forEach((v, i) => {
    if (v > 0) lancamentos.push({ cliente: null, tipo: "venda", valorCentavos: R(v), forma: i % 3 === 0 ? "pix" : "dinheiro", descricao: "vendas do dia", data: d(i - 29) });
  });
  lancamentos.push(
    { cliente: null, tipo: "despesa", valorCentavos: R(320), forma: "pix", descricao: "mercadoria", data: d(-13) },
    { cliente: null, tipo: "despesa", valorCentavos: R(180), forma: "pix", descricao: "energia", data: d(-6) },
    { cliente: null, tipo: "despesa", valorCentavos: R(120), forma: "dinheiro", descricao: "gás", data: d(-2) },
  );

  const promessas: DemoPromessa[] = [
    { cliente: 0, data: d(0), status: "aberta" },
    { cliente: 4, data: d(-4), status: "quebrada" },
    { cliente: 6, data: d(5), status: "aberta" },
    { cliente: 2, data: d(-10), status: "cumprida" },
  ];

  const cobrancas: DemoCobranca[] = [
    { cliente: 1, valorCentavos: R(155), tom: "gentil", enviada: d(-3), aberta: d(-3), pixCopiado: null, jaPaguei: null, confirmada: null },
    { cliente: 5, valorCentavos: R(150), tom: "gentil", enviada: d(-6), aberta: d(-6), pixCopiado: d(-5), jaPaguei: d(-4), confirmada: d(-4) },
    { cliente: 2, valorCentavos: R(37), tom: "gentil", enviada: d(-11), aberta: d(-10), pixCopiado: d(-9), jaPaguei: d(-9), confirmada: d(-9) },
    { cliente: 4, valorCentavos: R(30), tom: "firme", enviada: d(-2), aberta: null, pixCopiado: null, jaPaguei: null, confirmada: null },
  ];
  return { clientes, lancamentos, promessas, cobrancas };
}
