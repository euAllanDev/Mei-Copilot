export type StatusPromessa = "aberta" | "cumprida" | "quebrada";
export type Promessa = { id: string; clienteId: string; dataPrometida: string; status: StatusPromessa };

/**
 * Resolve promessas abertas: saldo zerado → cumprida; data passou com saldo → quebrada.
 * Promessas já resolvidas não mudam.
 */
export function atualizarPromessas(ps: Promessa[], saldos: Map<string, number>, hoje: string): Promessa[] {
  return ps.map((p) => {
    if (p.status !== "aberta") return p;
    if ((saldos.get(p.clienteId) ?? 0) <= 0) return { ...p, status: "cumprida" };
    if (p.dataPrometida < hoje) return { ...p, status: "quebrada" };
    return p;
  });
}
