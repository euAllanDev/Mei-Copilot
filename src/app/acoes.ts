"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import * as repo from "@/adapters/repositorio";
import { interpretar, transcrever } from "@/adapters/ia";
import { rascunhoDaIA, validarAnotacao, type Rascunho } from "@/core/anotacao.ts";
import { linkWhatsApp, mensagemCobranca, primeiroNome, type Tom } from "@/core/cobranca.ts";
import { hojeSP } from "@/core/datas.ts";
import { paraCentavos } from "@/core/dinheiro.ts";
import { detectarChave } from "@/core/chave-pix.ts";
import { normalizarTelefone } from "@/core/telefone.ts";
import { saldoCliente } from "@/core/saldos.ts";
import { signOut } from "@/auth";
import { exigirComerciante, exigirUsuario } from "./sessao";
import { baseUrl } from "./url";

const txt = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v.trim() : "";
};

/** Lê a chave Pix do formulário já no formato certo. Vazia vira null. */
function chavePixDoForm(fd: FormData): { chave: string | null; erro?: string } {
  const d = detectarChave(txt(fd, "chavePix"));
  if (d.tipo === "vazia") return { chave: null };
  if (!d.valida) return { chave: null, erro: d.dica ?? "Chave Pix inválida." };
  return { chave: d.chave };
}

// ── Cadastro ─────────────────────────────────────────────────────────────
export async function cadastrarNegocio(_: { erros: Record<string, string> }, fd: FormData) {
  const usuarioId = await exigirUsuario();
  const nomeNegocio = txt(fd, "nomeNegocio").slice(0, 60);
  const cidade = txt(fd, "cidade").slice(0, 40);
  const erros: Record<string, string> = {};
  if (!nomeNegocio) erros.nomeNegocio = "Informe o nome do negócio.";
  if (!cidade) erros.cidade = "Informe a cidade.";
  if (fd.get("termo") !== "on") erros.termo = "Aceite o termo do piloto para continuar.";
  const pix = chavePixDoForm(fd);
  if (pix.erro) erros.chavePix = pix.erro;
  if (Object.keys(erros).length) return { erros };
  if (!(await repo.obterComerciante(usuarioId))) {
    await repo.criarComerciante(usuarioId, { nomeNegocio, cidade, chavePix: pix.chave });
  }
  redirect("/inicio");
}

export async function atualizarNegocio(_: { ok: boolean; erro?: string }, fd: FormData) {
  const c = await exigirComerciante();
  const nomeNegocio = txt(fd, "nomeNegocio").slice(0, 60);
  const cidade = txt(fd, "cidade").slice(0, 40);
  if (!nomeNegocio || !cidade) return { ok: false, erro: "Nome e cidade são obrigatórios." };
  const pix = chavePixDoForm(fd);
  if (pix.erro) return { ok: false, erro: "Chave Pix: " + pix.erro };
  await repo.atualizarComerciante(c.id, { nomeNegocio, cidade, chavePix: pix.chave });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function sair() {
  await signOut({ redirectTo: "/" });
}

// ── Anotar ───────────────────────────────────────────────────────────────
export type ResultadoInterpretacao =
  | { ok: true; rascunho: Rascunho; texto: string }
  | { ok: false; mensagem: string; texto: string };

const MENSAGEM_FALHA: Record<string, string> = {
  cota: "A inteligência artificial atingiu o limite gratuito de hoje.",
  vazio: "Não consegui ouvir nada. Tente falar mais perto do celular.",
  invalido: "Não consegui entender a frase.",
  rede: "Não consegui falar com a inteligência artificial agora.",
};

export async function interpretarAnotacao(fd: FormData): Promise<ResultadoInterpretacao> {
  const c = await exigirComerciante();
  const groqKey = process.env.GROQ_API_KEY;
  if (!groqKey) return { ok: false, mensagem: "A chave da IA não está configurada.", texto: txt(fd, "texto") };
  let texto = txt(fd, "texto");
  const audio = fd.get("audio");
  if (audio instanceof Blob && audio.size > 0) {
    if (audio.size > 4_000_000) return { ok: false, mensagem: "Áudio muito longo. Fale em até 1 minuto.", texto: "" };
    const t = await transcrever(audio, { groqKey });
    if (!t.ok) return { ok: false, mensagem: MENSAGEM_FALHA[t.motivo] + " Quer preencher?", texto: "" };
    texto = t.texto;
  }
  const hoje = hojeSP(new Date());
  const r = await interpretar(texto, hoje, { groqKey, geminiKey: process.env.GEMINI_API_KEY });
  if (!r.ok) return { ok: false, mensagem: MENSAGEM_FALHA[r.motivo] + " Quer preencher?", texto };
  const clientes = await repo.listarClientes(c.id);
  return { ok: true, rascunho: rascunhoDaIA(r.bruto, clientes, hoje), texto };
}

export type EstadoSalvar = { erros: Record<string, string>; salvo?: { mensagem: string; clienteId: string | null }; versao: number };

export async function salvarAnotacao(estado: EstadoSalvar, fd: FormData): Promise<EstadoSalvar> {
  const c = await exigirComerciante();
  const clientes = await repo.listarClientes(c.id);
  const hoje = hojeSP(new Date());
  const form: Record<string, string> = {};
  for (const k of ["tipo", "valor", "clienteId", "clienteNome", "telefone", "forma", "descricao", "data", "prometeuPara"]) form[k] = txt(fd, k);
  const v = validarAnotacao(form, clientes, hoje);
  if (!v.ok) return { erros: v.erros, versao: estado.versao };
  const origemBruta = txt(fd, "origem");
  const origem: repo.Origem = origemBruta === "voz" || origemBruta === "texto" ? origemBruta : "formulario";
  const { clienteId } = await repo.salvarAnotacao(c.id, v.anotacao, origem);
  const rascunhoId = txt(fd, "rascunhoId");
  if (rascunhoId) await repo.marcarRascunhoUsado(rascunhoId);
  revalidatePath("/", "layout");
  const nomes = { venda: "Venda anotada", despesa: "Despesa anotada", fiado: "Fiado anotado", pagamento: "Pagamento anotado" };
  return { erros: {}, salvo: { mensagem: nomes[v.anotacao.tipo], clienteId }, versao: estado.versao + 1 };
}

// ── Clientes ─────────────────────────────────────────────────────────────
export async function atualizarClienteAcao(_: { ok: boolean; erro?: string }, fd: FormData) {
  const c = await exigirComerciante();
  const id = txt(fd, "id");
  const nome = txt(fd, "nome").slice(0, 80);
  const telBruto = txt(fd, "telefone");
  const telefone = telBruto ? normalizarTelefone(telBruto) : null;
  if (!nome) return { ok: false, erro: "Informe o nome." };
  if (telBruto && !telefone) return { ok: false, erro: "Número inválido. Use DDD + número." };
  const limBruto = txt(fd, "limite");
  const limiteCentavos = limBruto ? paraCentavos(limBruto) : null;
  if (limBruto && limiteCentavos === null) return { ok: false, erro: "Limite inválido." };
  await repo.atualizarCliente(c.id, id, { nome, telefone, limiteCentavos });
  revalidatePath(`/clientes/${id}`);
  return { ok: true };
}

export async function apagarClienteAcao(fd: FormData) {
  const c = await exigirComerciante();
  await repo.apagarCliente(c.id, txt(fd, "id"));
  revalidatePath("/", "layout");
  redirect("/clientes");
}

export async function apagarLancamentoAcao(fd: FormData) {
  const c = await exigirComerciante();
  await repo.apagarLancamento(c.id, txt(fd, "id"));
  revalidatePath("/", "layout");
}

export async function criarPromessaAcao(_: { ok: boolean; erro?: string }, fd: FormData) {
  const c = await exigirComerciante();
  const data = txt(fd, "data");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || data < hojeSP(new Date())) return { ok: false, erro: "Escolha hoje ou uma data futura." };
  await repo.criarPromessa(c.id, txt(fd, "clienteId"), data);
  revalidatePath("/", "layout");
  return { ok: true };
}

// ── Cobrança ─────────────────────────────────────────────────────────────
export async function prepararCobranca(clienteId: string, tom: Tom): Promise<{ ok: true; link: string; mensagem: string } | { ok: false; erro: string }> {
  const c = await exigirComerciante();
  const cliente = await repo.obterCliente(c.id, clienteId);
  if (!cliente) return { ok: false, erro: "Cliente não encontrado." };
  const lancs = await repo.listarLancamentos(c.id);
  const saldo = saldoCliente(clienteId, lancs);
  if (saldo <= 0) return { ok: false, erro: `${cliente.nome} não deve nada.` };
  const cob = await repo.criarCobranca(c.id, clienteId, saldo, tom);
  const linkPagina = `${await baseUrl()}/c/${cob.token}`;
  const mensagem = mensagemCobranca({ primeiroNome: primeiroNome(cliente.nome), negocio: c.nomeNegocio, valorCentavos: saldo, tom, linkPagina });
  revalidatePath(`/clientes/${clienteId}`);
  return { ok: true, mensagem, link: linkWhatsApp(mensagem, cliente.telefone) };
}

export async function confirmarPagamentoAcao(fd: FormData) {
  const c = await exigirComerciante();
  const clienteId = txt(fd, "clienteId");
  const valor = paraCentavos(txt(fd, "valor"));
  if (!valor) return;
  await repo.confirmarPagamento(c.id, clienteId, valor, hojeSP(new Date()));
  revalidatePath("/", "layout");
  redirect(`/clientes/${clienteId}?recibo=${valor}`);
}

// ── Notificações e WhatsApp ──────────────────────────────────────────────
export async function salvarPushAcao(sub: { endpoint: string; keys: { p256dh: string; auth: string } }) {
  const c = await exigirComerciante();
  if (!sub?.endpoint?.startsWith("https://") || !sub.keys?.p256dh || !sub.keys?.auth) return { ok: false };
  await repo.salvarInscricaoPush(c.id, { endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth });
  return { ok: true };
}

export async function gerarCodigoWhatsapp(): Promise<{ ok: true; codigo: string; link: string } | { ok: false }> {
  const c = await exigirComerciante();
  const numero = (process.env.WHATSAPP_NUMERO_PUBLICO ?? "").replace(/\D/g, "");
  if (!numero) return { ok: false };
  const codigo = await repo.criarCodigoVinculo(c.id);
  return { ok: true, codigo, link: `https://wa.me/${numero}?text=${encodeURIComponent(`VINCULAR ${codigo}`)}` };
}

// ── Modo demonstração ───────────────────────────────────────────────────
export async function carregarDemoAcao(): Promise<{ ok: boolean; erro?: string }> {
  const c = await exigirComerciante();
  const ok = await repo.carregarDemo(c.id, hojeSP(new Date()));
  revalidatePath("/", "layout");
  return ok ? { ok } : { ok, erro: "Os dados de exemplo só podem ser carregados num caderno vazio." };
}

export async function limparDemoAcao(): Promise<{ ok: boolean }> {
  const c = await exigirComerciante();
  await repo.limparDemo(c.id);
  revalidatePath("/", "layout");
  return { ok: true };
}
