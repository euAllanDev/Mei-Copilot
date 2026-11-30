import { diaDaSemana, diasEntre, somarDias } from "./datas.ts";
import type { Promessa } from "./promessas.ts";
import { caderno } from "./saldos.ts";
import type { Cliente, Lancamento } from "./tipos.ts";

export type Periodo = "hoje" | "semana" | "mes";

/** Primeiro dia do período (semana começa na segunda). */
export function inicioPeriodo(periodo: Periodo, hoje: string): string {
  if (periodo === "hoje") return hoje;
  if (periodo === "mes") return hoje.slice(0, 8) + "01";
  const desdeSegunda = (diaDaSemana(hoje) + 6) % 7;
  return somarDias(hoje, -desdeSegunda);
}

export function caixa(lancs: Lancamento[], desde: string) {
  let vendas = 0;
  let despesas = 0;
  let recebidoFiado = 0;
  for (const l of lancs) {
    if (l.data < desde) continue;
    if (l.tipo === "venda") vendas += l.valorCentavos;
    else if (l.tipo === "despesa") despesas += l.valorCentavos;
    else if (l.tipo === "pagamento") recebidoFiado += l.valorCentavos;
  }
  return { vendas, despesas, recebidoFiado, saldo: vendas + recebidoFiado - despesas };
}

/** Total a receber (saldos positivos) e quanto disso vem de fiados abertos há `diasAtraso` dias ou mais. */
export function aReceber(clientes: Cliente[], lancs: Lancamento[], hoje: string, diasAtraso = 15) {
  let totalCentavos = 0;
  let atrasadoCentavos = 0;
  for (const c of clientes) {
    const cad = caderno(c.id, lancs);
    if (cad.saldoCentavos <= 0) continue;
    totalCentavos += cad.saldoCentavos;
    for (const linha of cad.linhas) {
      if (linha.lancamento.tipo === "fiado" && !linha.quitado && diasEntre(linha.lancamento.data, hoje) >= diasAtraso) {
        atrasadoCentavos += linha.restaCentavos;
      }
    }
  }
  return { totalCentavos, atrasadoCentavos };
}

export function recuperadoNoPeriodo(lancs: Lancamento[], desde: string): number {
  return lancs.filter((l) => l.tipo === "pagamento" && l.data >= desde).reduce((s, l) => s + l.valorCentavos, 0);
}

/** Média de dias entre o fiado e sua quitação (FIFO). null se nenhum fiado foi quitado. */
export function tempoMedioAtePagar(lancs: Lancamento[]): number | null {
  const ids = new Set(lancs.map((l) => l.clienteId).filter((x): x is string => x !== null));
  const dias: number[] = [];
  for (const id of ids) {
    for (const linha of caderno(id, lancs).linhas) {
      if (linha.lancamento.tipo === "fiado" && linha.quitadoEm) dias.push(diasEntre(linha.lancamento.data, linha.quitadoEm));
    }
  }
  if (dias.length === 0) return null;
  return Math.round((dias.reduce((a, b) => a + b, 0) / dias.length) * 10) / 10;
}

export function promessasResumo(ps: Promessa[]) {
  return {
    cumpridas: ps.filter((p) => p.status === "cumprida").length,
    quebradas: ps.filter((p) => p.status === "quebrada").length,
    abertas: ps.filter((p) => p.status === "aberta").length,
  };
}

export type EventosCobranca = {
  enviadaEm: Date | null;
  abertaEm: Date | null;
  pixCopiadoEm: Date | null;
  jaPagueiEm: Date | null;
  confirmadaEm: Date | null;
};

export function funilCobrancas(cs: EventosCobranca[]) {
  return {
    enviadas: cs.filter((c) => c.enviadaEm).length,
    abertas: cs.filter((c) => c.abertaEm).length,
    pixCopiado: cs.filter((c) => c.pixCopiadoEm).length,
    pagas: cs.filter((c) => c.confirmadaEm).length,
  };
}
