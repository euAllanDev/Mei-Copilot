import { diasEntre } from "./datas.ts";
import type { Promessa } from "./promessas.ts";
import { caderno } from "./saldos.ts";
import type { Cliente, Lancamento } from "./tipos.ts";

export type MotivoCobranca = "prometeu_hoje" | "promessa_vencida" | "parado" | "acima_limite";
export type ItemCobrarHoje = { cliente: Cliente; saldoCentavos: number; motivos: MotivoCobranca[] };

/** Lista de quem cobrar hoje, com o motivo. Quem prometeu para hoje vem primeiro; depois, maior saldo. */
export function cobrarHoje(p: {
  clientes: Cliente[];
  lancs: Lancamento[];
  promessas: Promessa[];
  hoje: string;
  diasParado?: number;
}): ItemCobrarHoje[] {
  const diasParado = p.diasParado ?? 15;
  const itens: ItemCobrarHoje[] = [];

  for (const cliente of p.clientes) {
    const cad = caderno(cliente.id, p.lancs);
    if (cad.saldoCentavos <= 0) continue;
    const motivos: MotivoCobranca[] = [];

    const promessas = p.promessas
      .filter((x) => x.clienteId === cliente.id)
      .sort((a, b) => (a.dataPrometida < b.dataPrometida ? -1 : 1));
    const ultima = promessas.at(-1);
    if (ultima?.status === "aberta" && ultima.dataPrometida === p.hoje) motivos.push("prometeu_hoje");
    else if (ultima && (ultima.status === "quebrada" || (ultima.status === "aberta" && ultima.dataPrometida < p.hoje))) {
      motivos.push("promessa_vencida");
    }

    const fiadoAberto = cad.linhas.find((x) => x.lancamento.tipo === "fiado" && !x.quitado);
    const ultimoPagamento = cad.linhas.filter((x) => x.lancamento.tipo === "pagamento").at(-1);
    const temPromessaFutura = ultima?.status === "aberta" && ultima.dataPrometida > p.hoje;
    if (
      fiadoAberto &&
      !temPromessaFutura &&
      diasEntre(fiadoAberto.lancamento.data, p.hoje) >= diasParado &&
      (!ultimoPagamento || diasEntre(ultimoPagamento.lancamento.data, p.hoje) >= diasParado)
    ) {
      motivos.push("parado");
    }

    if (cliente.limiteCentavos !== null && cad.saldoCentavos > cliente.limiteCentavos) motivos.push("acima_limite");

    if (motivos.length > 0) itens.push({ cliente, saldoCentavos: cad.saldoCentavos, motivos });
  }

  return itens.sort((a, b) => {
    const pa = a.motivos.includes("prometeu_hoje") ? 0 : 1;
    const pb = b.motivos.includes("prometeu_hoje") ? 0 : 1;
    return pa - pb || b.saldoCentavos - a.saldoCentavos;
  });
}
