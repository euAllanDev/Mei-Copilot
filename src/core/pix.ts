import { semAcento } from "./texto.ts";

/** CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF), 4 dígitos hex maiúsculos. */
export function crc16(payload: string): string {
  let crc = 0xffff;
  for (const byte of new TextEncoder().encode(payload)) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function campo(id: string, valor: string): string {
  return id + String(valor.length).padStart(2, "0") + valor;
}

function limpar(s: string, max: number): string {
  return semAcento(s).toUpperCase().replace(/[^A-Z0-9 ]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
}

/** Gera o Pix "copia e cola" (BR Code estático) segundo o padrão EMV do Banco Central. */
export function gerarPixCopiaECola(p: {
  chave: string;
  nome: string;
  cidade: string;
  valorCentavos?: number;
  txid?: string;
}): string {
  const conta = campo("00", "br.gov.bcb.pix") + campo("01", p.chave.trim());
  let s =
    campo("00", "01") +
    campo("26", conta) +
    campo("52", "0000") +
    campo("53", "986");
  if (p.valorCentavos && p.valorCentavos > 0) {
    s += campo("54", (p.valorCentavos / 100).toFixed(2));
  }
  s +=
    campo("58", "BR") +
    campo("59", limpar(p.nome, 25) || "RECEBEDOR") +
    campo("60", limpar(p.cidade, 15) || "BRASIL") +
    campo("62", campo("05", p.txid ?? "***")) +
    "6304";
  return s + crc16(s);
}
