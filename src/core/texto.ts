/** Remove acentos: "São João" → "Sao Joao". */
export function semAcento(s: string): string {
  return s.normalize("NFD").replace(/\p{Diacritic}/gu, "");
}
