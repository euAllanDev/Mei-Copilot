// Adaptador da WhatsApp Cloud API (Meta). Só fetch e node:crypto.
import { createHmac, timingSafeEqual } from "node:crypto";

const GRAPH = "https://graph.facebook.com/v25.0";

export type WaCfg = { token: string; phoneNumberId: string };

export type MensagemRecebida =
  | { tipo: "texto"; id: string; de: string; texto: string }
  | { tipo: "audio"; id: string; de: string; mediaId: string }
  | { tipo: "botao"; id: string; de: string; botaoId: string }
  | { tipo: "outro"; id: string; de: string };

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null);
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);

/** Extrai as mensagens recebidas do corpo do webhook. Status e formatos desconhecidos são ignorados. */
export function extrairMensagens(payload: unknown): MensagemRecebida[] {
  const saida: MensagemRecebida[] = [];
  for (const entry of lista(obj(payload)?.entry)) {
    for (const change of lista(obj(entry)?.changes)) {
      for (const m of lista(obj(obj(change)?.value)?.messages)) {
        const msg = obj(m);
        const id = str(msg?.id);
        const de = str(msg?.from);
        if (!msg || !id || !de) continue;
        const texto = str(obj(msg.text)?.body);
        const mediaId = str(obj(msg.audio)?.id);
        const botaoId = str(obj(obj(msg.interactive)?.button_reply)?.id) ?? str(obj(msg.button)?.payload);
        if (msg.type === "text" && texto) saida.push({ tipo: "texto", id, de, texto });
        else if (msg.type === "audio" && mediaId) saida.push({ tipo: "audio", id, de, mediaId });
        else if ((msg.type === "interactive" || msg.type === "button") && botaoId) saida.push({ tipo: "botao", id, de, botaoId });
        else saida.push({ tipo: "outro", id, de });
      }
    }
  }
  return saida;
}

/** Confere o cabeçalho X-Hub-Signature-256 ("sha256=<hex>") com o App Secret. */
export function assinaturaValida(corpo: string, cabecalho: string | null, appSecret: string): boolean {
  if (!cabecalho || !appSecret || !cabecalho.startsWith("sha256=")) return false;
  const esperado = Buffer.from(createHmac("sha256", appSecret).update(corpo, "utf8").digest("hex"), "utf8");
  const recebido = Buffer.from(cabecalho.slice(7), "utf8");
  return esperado.length === recebido.length && timingSafeEqual(esperado, recebido);
}

async function enviar(cfg: WaCfg, corpo: Obj, f: typeof fetch): Promise<void> {
  const r = await f(`${GRAPH}/${cfg.phoneNumberId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.token}`, "content-type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", ...corpo }),
  });
  if (!r.ok) throw new Error(`WhatsApp recusou o envio (${r.status}): ${await r.text()}`);
}

export function enviarTexto(para: string, texto: string, cfg: WaCfg, f: typeof fetch = fetch): Promise<void> {
  return enviar(cfg, { to: para, type: "text", text: { preview_url: true, body: texto } }, f);
}

/** Mensagem com até 3 botões de resposta (títulos de até 20 caracteres). */
export function enviarBotoes(
  para: string,
  texto: string,
  botoes: { id: string; titulo: string }[],
  cfg: WaCfg,
  f: typeof fetch = fetch,
): Promise<void> {
  return enviar(cfg, {
    to: para,
    type: "interactive",
    interactive: {
      type: "button",
      body: { text: texto.slice(0, 1024) },
      action: {
        buttons: botoes.slice(0, 3).map((b) => ({ type: "reply", reply: { id: b.id.slice(0, 256), title: b.titulo.slice(0, 20) } })),
      },
    },
  }, f);
}

/** Baixa a mídia (áudio) recebida: primeiro pega a URL, depois o arquivo, ambos com o token. */
export async function baixarMidia(mediaId: string, token: string, f: typeof fetch = fetch): Promise<Blob> {
  const auth = { Authorization: `Bearer ${token}` };
  const meta = await f(`${GRAPH}/${mediaId}`, { headers: auth });
  if (!meta.ok) throw new Error(`Mídia não encontrada (${meta.status})`);
  const info = (await meta.json()) as { url?: string; mime_type?: string };
  if (!info.url) throw new Error("Mídia sem URL");
  const arq = await f(info.url, { headers: auth });
  if (!arq.ok) throw new Error(`Falha ao baixar mídia (${arq.status})`);
  return new Blob([await arq.arrayBuffer()], { type: info.mime_type ?? "audio/ogg" });
}
