// Webhook do WhatsApp: o MEI manda texto ou áudio para o número do Copiloto,
// recebe o resumo com botões "Salvar" / "Editar no app".
import * as repo from "@/adapters/repositorio";
import { interpretar, transcrever } from "@/adapters/ia";
import { assinaturaValida, baixarMidia, enviarBotoes, enviarTexto, extrairMensagens, type MensagemRecebida, type WaCfg } from "@/adapters/whatsapp";
import { rascunhoCompleto, rascunhoDaIA, rascunhoParaFormulario, resumoRascunho, validarAnotacao } from "@/core/anotacao.ts";
import { hojeSP } from "@/core/datas.ts";
import { formatarReais } from "@/core/dinheiro.ts";
import { saldoCliente } from "@/core/saldos.ts";

export const runtime = "nodejs";
export const maxDuration = 30;

const cfg = (): WaCfg => ({ token: process.env.WHATSAPP_TOKEN ?? "", phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID ?? "" });
const base = () => (process.env.PUBLIC_BASE_URL ?? "").replace(/\/$/, "");

export function GET(req: Request) {
  const u = new URL(req.url).searchParams;
  const token = process.env.WHATSAPP_VERIFY_TOKEN;
  if (token && u.get("hub.mode") === "subscribe" && u.get("hub.verify_token") === token) {
    return new Response(u.get("hub.challenge") ?? "", { status: 200 });
  }
  return new Response("Proibido", { status: 403 });
}

export async function POST(req: Request) {
  const corpo = await req.text();
  if (!assinaturaValida(corpo, req.headers.get("x-hub-signature-256"), process.env.WHATSAPP_APP_SECRET ?? "")) {
    return new Response("Assinatura inválida", { status: 401 });
  }
  let payload: unknown;
  try { payload = JSON.parse(corpo); } catch { return new Response("ok"); }
  for (const m of extrairMensagens(payload)) {
    try {
      if (await repo.marcarMensagemWhatsapp(m.id)) await processar(m);
    } catch (e) {
      console.error("whatsapp: falha ao processar", m.id, e);
    }
  }
  return new Response("ok");
}

async function processar(m: MensagemRecebida) {
  const c = cfg();
  const vinculo = m.tipo === "texto" ? /^\s*vincular\s+(\d{6})\s*$/i.exec(m.texto) : null;
  if (vinculo) {
    const com = await repo.usarCodigoVinculo(vinculo[1], m.de);
    await enviarTexto(m.de, com
      ? `Pronto! Este WhatsApp está ligado ao ${com.nomeNegocio}. Mande um áudio ou texto, tipo "a Maria levou 37 fiado".`
      : "Código inválido ou vencido. Gere outro no app, em Ajustes.", c);
    return;
  }

  const com = await repo.obterComerciantePorWhatsapp(m.de);
  if (!com) {
    await enviarTexto(m.de, `Oi! Eu sou o Copiloto do MEI. Para usar por aqui, abra o app em ${base() || "o app"} → Ajustes → "Ligar meu WhatsApp".`, c);
    return;
  }
  const hoje = hojeSP(new Date());

  if (m.tipo === "botao") {
    const [acao, id] = m.botaoId.split(":");
    const r = id ? await repo.obterRascunho(com.id, id) : null;
    if (!r || r.usado) {
      await enviarTexto(m.de, "Essa anotação já foi salva ou não existe mais.", c);
      return;
    }
    if (acao === "salvar") {
      const clientes = await repo.listarClientes(com.id);
      const rasc = rascunhoDaIA(r.dados, clientes, hoje);
      const v = rascunhoCompleto(rasc) ? validarAnotacao(rascunhoParaFormulario(rasc), clientes, hoje) : null;
      if (!v || !v.ok) {
        await enviarTexto(m.de, `Falta algum detalhe. Confira no app: ${base()}/anotar?rascunho=${r.id}`, c);
        return;
      }
      if (!(await repo.marcarRascunhoUsado(r.id))) return;
      const { clienteId } = await repo.salvarAnotacao(com.id, v.anotacao, "whatsapp");
      let msg = "✓ Anotado.";
      if (clienteId) {
        const saldo = saldoCliente(clienteId, await repo.listarLancamentos(com.id));
        const nome = clientes.find((x) => x.id === clienteId)?.nome ?? v.anotacao.clienteNovo?.nome ?? "O cliente";
        msg += saldo > 0 ? ` ${nome} agora deve ${formatarReais(saldo)}.` : saldo < 0 ? ` ${nome} tem ${formatarReais(-saldo)} de crédito.` : ` ${nome} está em dia.`;
      }
      await enviarTexto(m.de, msg, c);
    } else {
      await enviarTexto(m.de, `Abra para conferir: ${base()}/anotar?rascunho=${r.id}`, c);
    }
    return;
  }

  if (m.tipo === "outro") {
    await enviarTexto(m.de, "Por enquanto eu entendo texto e áudio. Ex.: \"vendi 80 no Pix\".", c);
    return;
  }

  const groqKey = process.env.GROQ_API_KEY ?? "";
  let texto = m.tipo === "texto" ? m.texto : "";
  if (m.tipo === "audio") {
    const audio = await baixarMidia(m.mediaId, c.token);
    const t = await transcrever(audio, { groqKey });
    if (!t.ok) {
      await enviarTexto(m.de, "Não consegui ouvir o áudio. Pode mandar de novo ou escrever?", c);
      return;
    }
    texto = t.texto;
  }
  const r = await interpretar(texto, hoje, { groqKey, geminiKey: process.env.GEMINI_API_KEY });
  if (!r.ok) {
    await enviarTexto(m.de, r.motivo === "cota"
      ? "A inteligência artificial atingiu o limite de hoje. Anote pelo app, no Preencher."
      : "Não entendi. Tente assim: \"a Maria levou 37 fiado\".", c);
    return;
  }
  const clientes = await repo.listarClientes(com.id);
  const rasc = rascunhoDaIA(r.bruto, clientes, hoje);
  const id = await repo.salvarRascunho(com.id, r.bruto, m.tipo === "audio" ? "voz" : "texto");
  const resumo = (m.tipo === "audio" ? `🎤 "${texto}"\n\n` : "") + resumoRascunho(rasc);
  if (rascunhoCompleto(rasc)) {
    await enviarBotoes(m.de, resumo, [{ id: `salvar:${id}`, titulo: "Salvar" }, { id: `editar:${id}`, titulo: "Editar no app" }], c);
  } else {
    await enviarTexto(m.de, `${resumo}\n\nComplete no app: ${base()}/anotar?rascunho=${id}`, c);
  }
}
