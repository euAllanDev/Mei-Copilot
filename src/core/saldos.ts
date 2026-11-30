import type { Lancamento, LinhaCaderno } from "./tipos.ts";

function doCliente(clienteId: string, lancs: Lancamento[]): Lancamento[] {
  return lancs
    .filter((l) => l.clienteId === clienteId && (l.tipo === "fiado" || l.tipo === "pagamento"))
    .sort((a, b) =>
      a.data !== b.data
        ? a.data < b.data ? -1 : 1
        : a.criadoEm.getTime() - b.criadoEm.getTime(),
    );
}

/** Saldo devedor do cliente em centavos (negativo = crédito). */
export function saldoCliente(clienteId: string, lancs: Lancamento[]): number {
  let saldo = 0;
  for (const l of doCliente(clienteId, lancs)) saldo += l.tipo === "fiado" ? l.valorCentavos : -l.valorCentavos;
  return saldo;
}

/**
 * Caderninho do cliente em ordem de data. Pagamentos quitam os fiados mais antigos
 * primeiro (FIFO); sobra de pagamento vira crédito e quita fiados futuros.
 */
export function caderno(clienteId: string, lancs: Lancamento[]): { linhas: LinhaCaderno[]; saldoCentavos: number } {
  const linhas: LinhaCaderno[] = doCliente(clienteId, lancs).map((l) => ({ lancamento: l, quitado: false, quitadoEm: null, restaCentavos: 0 }));
  const abertos: { linha: LinhaCaderno; resta: number }[] = [];
  let credito = 0;
  let saldo = 0;

  for (const linha of linhas) {
    const l = linha.lancamento;
    if (l.tipo === "fiado") {
      saldo += l.valorCentavos;
      const usado = Math.min(credito, l.valorCentavos);
      credito -= usado;
      const resta = l.valorCentavos - usado;
      if (resta === 0) {
        linha.quitado = true;
        linha.quitadoEm = l.data;
      } else {
        linha.restaCentavos = resta;
        abertos.push({ linha, resta });
      }
    } else {
      saldo -= l.valorCentavos;
      let disponivel = l.valorCentavos;
      while (disponivel > 0 && abertos.length > 0) {
        const alvo = abertos[0];
        const usado = Math.min(disponivel, alvo.resta);
        alvo.resta -= usado;
        alvo.linha.restaCentavos = alvo.resta;
        disponivel -= usado;
        if (alvo.resta === 0) {
          alvo.linha.quitado = true;
          alvo.linha.quitadoEm = l.data;
          abertos.shift();
        }
      }
      credito += disponivel;
    }
  }
  return { linhas, saldoCentavos: saldo };
}
