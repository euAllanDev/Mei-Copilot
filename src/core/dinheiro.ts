const formatador = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** Formata centavos como reais: 125050 → "R$ 1.250,50". */
export function formatarReais(centavos: number): string {
  return formatador.format(centavos / 100);
}

/**
 * Converte um valor em reais (número ou texto brasileiro) para centavos inteiros.
 * Retorna null para zero, negativo ou texto que não é número.
 */
export function paraCentavos(valor: number | string): number | null {
  let reais: number;
  if (typeof valor === "number") {
    reais = valor;
  } else {
    let s = valor.replace(/R\$/gi, "").replace(/\s/g, "");
    if (!/^[\d.,]+$/.test(s)) return null;
    if (s.includes(",")) {
      s = s.replace(/\./g, "").replace(",", ".");
    } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
      s = s.replace(/\./g, "");
    }
    reais = Number(s);
  }
  if (!Number.isFinite(reais)) return null;
  const centavos = Math.round(reais * 100);
  return centavos > 0 ? centavos : null;
}
