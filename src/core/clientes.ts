import { semAcento } from "./texto.ts";
import type { Cliente } from "./tipos.ts";

/** Chave de comparação de nomes: sem acento, minúscula, espaços simples. */
export function chaveNome(nome: string): string {
  return semAcento(nome).toLowerCase().replace(/\s+/g, " ").trim();
}

/**
 * Clientes que casam com o nome falado/escrito. Igualdade exata vence;
 * senão, clientes cujo nome começa com o termo seguido de espaço ("maria" → "Maria Silva").
 */
export function buscarClientes(nome: string, clientes: Cliente[]): Cliente[] {
  const chave = chaveNome(nome);
  if (!chave) return [];
  const exatos = clientes.filter((c) => chaveNome(c.nome) === chave);
  if (exatos.length > 0) return exatos;
  return clientes.filter((c) => chaveNome(c.nome).startsWith(chave + " "));
}
