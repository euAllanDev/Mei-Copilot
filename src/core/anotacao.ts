import { buscarClientes, chaveNome } from "./clientes.ts";
import { diaDaSemana, diasEntre, somarDias } from "./datas.ts";
import { formatarReais, paraCentavos } from "./dinheiro.ts";
import { normalizarTelefone } from "./telefone.ts";
import { semAcento } from "./texto.ts";
import type { Cliente, Forma, TipoLancamento } from "./tipos.ts";

export type Anotacao = {
  tipo: TipoLancamento;
  valorCentavos: number;
  clienteId: string | null;
  clienteNovo: { nome: string; telefone: string | null } | null;
  forma: Forma | null;
  descricao: string | null;
  data: string;
  prometeuPara: string | null;
};

export type Rascunho = {
  tipo: TipoLancamento | null;
  valorCentavos: number | null;
  clienteNome: string | null;
  opcoesCliente: Cliente[];
  clienteId: string | null;
  forma: Forma | null;
  descricao: string | null;
  prometeuPara: string | null;
  avisos: string[];
};

const TIPOS: TipoLancamento[] = ["venda", "despesa", "fiado", "pagamento"];
const FORMAS: Forma[] = ["dinheiro", "pix", "cartao"];
const PRECISA_CLIENTE: TipoLancamento[] = ["fiado", "pagamento"];
const SEMANA = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];
const DIA_RE = /^\d{4}-\d{2}-\d{2}$/;

function texto(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

function normalizar(v: unknown): string | null {
  const t = texto(v);
  return t ? semAcento(t).toLowerCase() : null;
}

function lerTipo(v: unknown): TipoLancamento | null {
  const t = normalizar(v);
  if (!t) return null;
  if (t === "pagamento_fiado" || t === "pagou") return "pagamento";
  return (TIPOS as string[]).includes(t) ? (t as TipoLancamento) : null;
}

function lerForma(v: unknown): Forma | null {
  const t = normalizar(v);
  if (!t) return null;
  if (t === "credito" || t === "debito") return "cartao";
  return (FORMAS as string[]).includes(t) ? (t as Forma) : null;
}

function lerValor(v: unknown): number | null {
  return typeof v === "number" || typeof v === "string" ? paraCentavos(v) : null;
}

function diaValido(d: string): boolean {
  if (!DIA_RE.test(d)) return false;
  const dt = new Date(d + "T00:00:00Z");
  return !Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === d;
}

function ultimoDiaDoMes(ano: number, mes: number): number {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

/** Converte "sexta", "amanhã", "dia 10", "2026-12-10" em data a partir de `hoje`. */
export function interpretarQuando(v: unknown, hoje: string): string | null {
  const t = normalizar(v);
  if (!t) return null;
  if (DIA_RE.test(t)) return diaValido(t) ? t : null;
  if (t === "hoje") return hoje;
  if (t === "amanha") return somarDias(hoje, 1);
  const semana = SEMANA.findIndex((d) => t.replace(/-?feira$/, "").trim() === d);
  if (semana >= 0) {
    const faltam = (semana - diaDaSemana(hoje) + 7) % 7 || 7;
    return somarDias(hoje, faltam);
  }
  const m = /^dia (\d{1,2})$/.exec(t);
  if (m) {
    const dia = Number(m[1]);
    if (dia < 1 || dia > 31) return null;
    let ano = Number(hoje.slice(0, 4));
    let mes = Number(hoje.slice(5, 7));
    if (dia < Number(hoje.slice(8, 10))) {
      mes += 1;
      if (mes === 13) { mes = 1; ano += 1; }
    }
    const d = Math.min(dia, ultimoDiaDoMes(ano, mes));
    return `${ano}-${String(mes).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }
  return null;
}

/** Transforma a saída da IA num rascunho para o "Confere?". Nunca escolhe entre clientes homônimos. */
export function rascunhoDaIA(bruto: unknown, clientes: Cliente[], hoje: string): Rascunho {
  const r: Rascunho = {
    tipo: null, valorCentavos: null, clienteNome: null, opcoesCliente: [], clienteId: null,
    forma: null, descricao: null, prometeuPara: null, avisos: [],
  };
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) {
    r.avisos.push("Não consegui entender. Confira os campos.");
    return r;
  }
  const o = bruto as Record<string, unknown>;
  r.tipo = lerTipo(o.tipo);
  r.valorCentavos = lerValor(o.valor);
  r.forma = lerForma(o.forma);
  r.descricao = texto(o.descricao);
  r.prometeuPara = r.tipo === "fiado" ? interpretarQuando(o.quando, hoje) : null;
  r.clienteNome = texto(o.cliente);
  if (r.clienteNome) {
    const achados = buscarClientes(r.clienteNome, clientes);
    if (achados.length === 1) {
      r.clienteId = achados[0].id;
      r.clienteNome = achados[0].nome;
    } else if (achados.length > 1) {
      r.opcoesCliente = achados;
      r.avisos.push(`Tem mais de um cliente chamado "${r.clienteNome}". Escolha qual.`);
    }
  }
  if (!r.tipo) r.avisos.push("Não entendi se é venda, despesa, fiado ou pagamento.");
  if (r.valorCentavos === null) r.avisos.push("Faltou o valor.");
  if (r.tipo && PRECISA_CLIENTE.includes(r.tipo) && !r.clienteNome) r.avisos.push("Faltou o nome do cliente.");
  return r;
}

/** Rascunho pode ser salvo sem passar pelo app (ex.: botão "Salvar" no WhatsApp)? */
export function rascunhoCompleto(r: Rascunho): boolean {
  if (!r.tipo || r.valorCentavos === null) return false;
  if (PRECISA_CLIENTE.includes(r.tipo)) return r.opcoesCliente.length === 0 && !!(r.clienteId || r.clienteNome);
  return true;
}

export function rascunhoParaFormulario(r: Rascunho): Record<string, string> {
  const f: Record<string, string> = {};
  if (r.tipo) f.tipo = r.tipo;
  if (r.valorCentavos !== null) f.valor = (r.valorCentavos / 100).toFixed(2).replace(".", ",");
  if (r.clienteId) f.clienteId = r.clienteId;
  else if (r.clienteNome && r.opcoesCliente.length === 0) f.clienteNome = r.clienteNome;
  if (r.forma) f.forma = r.forma;
  if (r.descricao) f.descricao = r.descricao;
  if (r.prometeuPara) f.prometeuPara = r.prometeuPara;
  return f;
}

type Form = Record<string, string | null | undefined>;

/** Valida o formulário do "Confere?"/"Preencher" no servidor. */
export function validarAnotacao(
  form: Form,
  clientes: Cliente[],
  hoje: string,
): { ok: true; anotacao: Anotacao } | { ok: false; erros: Record<string, string> } {
  const erros: Record<string, string> = {};
  const tipo = lerTipo(form.tipo);
  if (!tipo) erros.tipo = "Escolha o tipo.";

  const valorCentavos = form.valor ? paraCentavos(form.valor) : null;
  if (valorCentavos === null) erros.valor = "Informe um valor maior que zero.";

  let clienteId: string | null = null;
  let clienteNovo: Anotacao["clienteNovo"] = null;
  if (tipo && PRECISA_CLIENTE.includes(tipo)) {
    const id = texto(form.clienteId);
    const nome = texto(form.clienteNome)?.replace(/\s+/g, " ") ?? null;
    if (id) {
      if (clientes.some((c) => c.id === id)) clienteId = id;
      else erros.cliente = "Cliente não encontrado.";
    } else if (nome) {
      const igual = clientes.filter((c) => chaveNome(c.nome) === chaveNome(nome));
      if (igual.length === 1) {
        clienteId = igual[0].id;
      } else {
        const telBruto = texto(form.telefone);
        const telefone = telBruto ? normalizarTelefone(telBruto) : null;
        if (telBruto && !telefone) erros.telefone = "Número inválido. Use DDD + número.";
        clienteNovo = { nome: nome.slice(0, 80), telefone };
      }
    } else {
      erros.cliente = "Informe o cliente.";
    }
  }

  const forma = lerForma(form.forma);
  const dataForm = texto(form.data);
  const data = dataForm && diaValido(dataForm) ? dataForm : hoje;

  let prometeuPara: string | null = null;
  const prom = texto(form.prometeuPara);
  if (tipo === "fiado" && prom) {
    if (!diaValido(prom) || diasEntre(hoje, prom) < 0) erros.prometeuPara = "A data prometida precisa ser hoje ou depois.";
    else prometeuPara = prom;
  }

  if (Object.keys(erros).length > 0 || !tipo || valorCentavos === null) return { ok: false, erros };
  return {
    ok: true,
    anotacao: {
      tipo,
      valorCentavos,
      clienteId,
      clienteNovo,
      forma: tipo === "venda" || tipo === "despesa" || tipo === "pagamento" ? forma : null,
      descricao: texto(form.descricao)?.slice(0, 140) ?? null,
      data,
      prometeuPara,
    },
  };
}

/** Aviso quando um fiado faz o cliente passar do limite (não bloqueia). */
export function avisoLimite(a: Anotacao, clientes: Cliente[], saldoAtual: number): string | null {
  if (a.tipo !== "fiado" || !a.clienteId) return null;
  const c = clientes.find((x) => x.id === a.clienteId);
  if (!c || c.limiteCentavos === null) return null;
  const novo = saldoAtual + a.valorCentavos;
  if (novo <= c.limiteCentavos) return null;
  return `Com esta anotação, ${c.nome} passa do limite de ${formatarReais(c.limiteCentavos)} e fica devendo ${formatarReais(novo)}.`;
}

const NOME_TIPO: Record<TipoLancamento, string> = { venda: "venda", despesa: "despesa", fiado: "fiado", pagamento: "pagamento" };

function ddmm(d: string): string {
  return `${d.slice(8, 10)}/${d.slice(5, 7)}`;
}

/** Resumo curto do rascunho (usado no WhatsApp). */
export function resumoRascunho(r: Rascunho): string {
  if (!r.tipo) return "Não entendi o que anotar. Pode repetir? Ex.: \"a Maria levou 50 fiado\".";
  if (r.valorCentavos === null) return `Entendi ${NOME_TIPO[r.tipo]}, mas faltou o valor. Pode mandar de novo com o valor?`;
  let s = `Entendi: ${NOME_TIPO[r.tipo]} de ${formatarReais(r.valorCentavos)}`;
  if (r.opcoesCliente.length > 1) {
    return `${s}. Tem mais de um cliente com esse nome: ${r.opcoesCliente.map((c) => c.nome).join(", ")}. Escolha no app.`;
  }
  if (r.clienteNome) s += (r.tipo === "pagamento" ? " de " : " para ") + r.clienteNome + (r.clienteId ? "" : " (cliente novo)");
  if (r.descricao) s += ` — ${r.descricao}`;
  if (r.forma) s += ` (${r.forma === "cartao" ? "cartão" : r.forma})`;
  if (r.prometeuPara) s += `. Promete pagar ${ddmm(r.prometeuPara)}`;
  return s + ".";
}
