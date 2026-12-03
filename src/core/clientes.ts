import { semAcento } from "./texto.ts";
import type { Cliente } from "./tipos.ts";

/** Chave de comparação de nomes: sem acento, minúscula, espaços simples. */
export function chaveNome(nome: string): string {
  return semAcento(nome).toLowerCase().replace(/[.,]/g, " ").replace(/\s+/g, " ").trim();
}

const TRATAMENTOS = new Set(["seu", "sr", "senhor", "dona", "dn", "d", "sra", "senhora", "tia", "tio", "dr", "dra"]);

/** Chave sem a forma de tratamento do começo: "Seu Severino" → "severino". */
function semTratamento(chave: string): string {
  const partes = chave.split(" ");
  return partes.length > 1 && TRATAMENTOS.has(partes[0]) ? partes.slice(1).join(" ") : chave;
}

/**
 * Clientes que casam com o nome falado/escrito, ignorando "Seu", "Dona" etc.
 * Igualdade exata vence; senão, nomes que começam pelo termo ("maria" → "Maria Silva")
 * ou que contêm todas as palavras dele ("joao batista" → "Seu João Batista").
 */
export function buscarClientes(nome: string, clientes: Cliente[]): Cliente[] {
  const q = semTratamento(chaveNome(nome));
  if (!q) return [];
  const comChave = clientes.map((c) => ({ c, k: semTratamento(chaveNome(c.nome)) }));
  const exatos = comChave.filter((x) => x.k === q);
  if (exatos.length > 0) return exatos.map((x) => x.c);
  const palavras = q.split(" ");
  return comChave
    .filter((x) => {
      if (x.k.startsWith(q + " ")) return true;
      const doCliente = new Set(x.k.split(" "));
      return palavras.length > 1 && palavras.every((p) => doCliente.has(p));
    })
    .map((x) => x.c);
}

/** O cliente que tem exatamente esse nome, ignorando acento, caixa e "Seu"/"Dona". Nenhum ou vários → null. */
export function mesmoCliente(nome: string, clientes: Cliente[]): Cliente | null {
  const q = semTratamento(chaveNome(nome));
  if (!q) return null;
  const iguais = clientes.filter((c) => semTratamento(chaveNome(c.nome)) === q);
  return iguais.length === 1 ? iguais[0] : null;
}
