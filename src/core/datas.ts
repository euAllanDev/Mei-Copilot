const formatoSP = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Dia atual em São Paulo, "AAAA-MM-DD". */
export function hojeSP(agora: Date): string {
  return formatoSP.format(agora);
}

function paraUTC(dia: string): number {
  const [a, m, d] = dia.split("-").map(Number);
  return Date.UTC(a, m - 1, d);
}

/** Dias corridos de `de` até `ate` (pode ser negativo). */
export function diasEntre(de: string, ate: string): number {
  return Math.round((paraUTC(ate) - paraUTC(de)) / 86_400_000);
}

export function somarDias(dia: string, n: number): string {
  return new Date(paraUTC(dia) + n * 86_400_000).toISOString().slice(0, 10);
}

/** 0 = domingo … 6 = sábado. */
export function diaDaSemana(dia: string): number {
  return new Date(paraUTC(dia)).getUTCDay();
}
