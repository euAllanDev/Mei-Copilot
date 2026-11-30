/**
 * Normaliza telefone brasileiro para só dígitos com DDI: "55" + DDD + número.
 * Aceita 10–11 dígitos (sem DDI) ou 12–13 começando com 55. Outros formatos → null.
 */
export function normalizarTelefone(bruto: string): string | null {
  const d = bruto.replace(/\D/g, "");
  if (d.length === 10 || d.length === 11) return "55" + d;
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) return d;
  return null;
}
