/** Calendário (.ics) com um lembrete por mês no dia 20, vencimento do DAS do MEI. */
export function gerarIcsDas(ano: number): string {
  const linhas = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Copiloto do MEI//DAS//PT-BR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];
  const carimbo = `${ano}0101T000000Z`;
  for (let m = 1; m <= 12; m++) {
    const mm = String(m).padStart(2, "0");
    linhas.push(
      "BEGIN:VEVENT",
      `UID:das-${ano}-${mm}@copiloto-mei`,
      `DTSTAMP:${carimbo}`,
      `DTSTART;VALUE=DATE:${ano}${mm}20`,
      `DTEND;VALUE=DATE:${ano}${mm}21`,
      "SUMMARY:Pagar DAS do MEI",
      "DESCRIPTION:O DAS do MEI vence hoje. Pague pelo app MEI ou pelo Portal do Empreendedor (gov.br/mei). Nunca pague por links recebidos em mensagens.",
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "DESCRIPTION:DAS do MEI vence em 2 dias",
      "TRIGGER:-P2D",
      "END:VALARM",
      "END:VEVENT",
    );
  }
  linhas.push("END:VCALENDAR");
  return linhas.join("\r\n") + "\r\n";
}

/** Aviso do DAS mostrado do dia 15 ao dia 20 do mês. */
export function avisoDas(hoje: string): { venceEm: string; dias: number } | null {
  const dia = Number(hoje.slice(8, 10));
  if (dia < 15 || dia > 20) return null;
  return { venceEm: hoje.slice(0, 8) + "20", dias: 20 - dia };
}
