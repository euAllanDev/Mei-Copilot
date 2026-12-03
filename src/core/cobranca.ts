import { randomBytes } from "node:crypto";
import { formatarReais } from "./dinheiro.ts";

export type Tom = "gentil" | "firme";

/** Texto que o MEI manda ao cliente pelo próprio WhatsApp. */
export function mensagemCobranca(p: {
  primeiroNome: string;
  negocio: string;
  valorCentavos: number;
  tom: Tom;
  linkPagina: string;
}): string {
  const valor = formatarReais(p.valorCentavos);
  if (p.tom === "firme") {
    return (
      `Olá, ${p.primeiroNome}. Aqui é da ${p.negocio}. ` +
      `Você está com ${valor} em aberto com a gente e precisamos acertar. ` +
      `O Pix já está pronto neste link: ${p.linkPagina}`
    );
  }
  return (
    `Oi, ${p.primeiroNome}! Tudo bem? Aqui é da ${p.negocio}. ` +
    `Passando pra lembrar do seu saldo de ${valor}. ` +
    `Se ficar mais fácil, o Pix já está pronto aqui: ${p.linkPagina}\nObrigado! 😊`
  );
}

/** Link que abre o WhatsApp com o texto pronto; sem telefone, o MEI escolhe o contato. */
export function linkWhatsApp(texto: string, telefone?: string | null): string {
  const destino = telefone ? telefone.replace(/\D/g, "") : "";
  return `https://wa.me/${destino}?text=${encodeURIComponent(texto)}`;
}

/** Token aleatório (128 bits) para a página pública de cobrança. */
export function gerarToken(): string {
  return randomBytes(16).toString("base64url");
}

const VALIDADE_MS = 30 * 86_400_000;

export function cobrancaAtiva(c: { criadaEm: Date; confirmadaEm: Date | null }, agora: Date): boolean {
  if (c.confirmadaEm) return false;
  return agora.getTime() - c.criadaEm.getTime() <= VALIDADE_MS;
}

const TRATAMENTOS = new Set(["seu", "sr", "sr.", "senhor", "dona", "dn", "sra", "sra.", "senhora", "tia", "tio"]);

/** Primeiro nome para cumprimentar; mantém "Seu"/"Dona": "Seu João Batista" → "Seu João". */
export function primeiroNome(nome: string): string {
  const cap = (p: string) => p[0].toLocaleUpperCase("pt-BR") + p.slice(1).toLocaleLowerCase("pt-BR");
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "";
  if (partes.length > 1 && TRATAMENTOS.has(partes[0].toLowerCase())) return `${cap(partes[0])} ${cap(partes[1])}`;
  return cap(partes[0]);
}
