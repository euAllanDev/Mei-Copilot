import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { assinaturaValida, baixarMidia, enviarBotoes, enviarTexto, extrairMensagens } from "./whatsapp.ts";

const envelope = (messages: unknown[]) => ({
  object: "whatsapp_business_account",
  entry: [{ id: "1152620533806211", changes: [{ field: "messages", value: { messaging_product: "whatsapp", metadata: { phone_number_id: "1518200264702735" }, messages } }] }],
});

test("extrairMensagens: texto, áudio, botão e outros", () => {
  const p = envelope([
    { from: "558389025512", id: "wamid.1", type: "text", text: { body: "vendi 30 de bolo" } },
    { from: "558389025512", id: "wamid.2", type: "audio", audio: { id: "MEDIA1", mime_type: "audio/ogg; codecs=opus" } },
    { from: "558389025512", id: "wamid.3", type: "interactive", interactive: { type: "button_reply", button_reply: { id: "salvar:abc", title: "Salvar" } } },
    { from: "558389025512", id: "wamid.4", type: "image", image: { id: "X" } },
  ]);
  assert.deepEqual(extrairMensagens(p), [
    { tipo: "texto", id: "wamid.1", de: "558389025512", texto: "vendi 30 de bolo" },
    { tipo: "audio", id: "wamid.2", de: "558389025512", mediaId: "MEDIA1" },
    { tipo: "botao", id: "wamid.3", de: "558389025512", botaoId: "salvar:abc" },
    { tipo: "outro", id: "wamid.4", de: "558389025512" },
  ]);
});

test("extrairMensagens: status e lixo viram lista vazia", () => {
  const status = { object: "whatsapp_business_account", entry: [{ changes: [{ value: { statuses: [{ id: "x", status: "delivered" }] } }] }] };
  assert.deepEqual(extrairMensagens(status), []);
  assert.deepEqual(extrairMensagens(null), []);
  assert.deepEqual(extrairMensagens({ entry: "x" }), []);
  assert.deepEqual(extrairMensagens(envelope([{ type: "text" }])), []);
});

test("assinaturaValida", () => {
  const corpo = '{"a":1}';
  const sig = "sha256=" + createHmac("sha256", "segredo").update(corpo).digest("hex");
  assert.equal(assinaturaValida(corpo, sig, "segredo"), true);
  assert.equal(assinaturaValida(corpo + " ", sig, "segredo"), false);
  assert.equal(assinaturaValida(corpo, "sha256=00", "segredo"), false);
  assert.equal(assinaturaValida(corpo, null, "segredo"), false);
  assert.equal(assinaturaValida(corpo, sig, ""), false);
});

function fetchFalso(respostas: Response[]) {
  const chamadas: { url: string; init: RequestInit }[] = [];
  const f = (async (url: string | URL | Request, init?: RequestInit) => {
    chamadas.push({ url: String(url), init: init ?? {} });
    return respostas.shift() ?? new Response("{}");
  }) as typeof fetch;
  return { f, chamadas };
}
const cfg = { token: "TOK", phoneNumberId: "1518200264702735" };

test("enviarTexto", async () => {
  const { f, chamadas } = fetchFalso([new Response("{}")]);
  await enviarTexto("558389025512", "oi", cfg, f);
  assert.equal(chamadas[0].url, "https://graph.facebook.com/v25.0/1518200264702735/messages");
  assert.equal((chamadas[0].init.headers as Record<string, string>).Authorization, "Bearer TOK");
  assert.deepEqual(JSON.parse(String(chamadas[0].init.body)), {
    messaging_product: "whatsapp", recipient_type: "individual", to: "558389025512", type: "text", text: { preview_url: true, body: "oi" },
  });
});

test("enviarBotoes corta títulos e limita a 3", async () => {
  const { f, chamadas } = fetchFalso([new Response("{}")]);
  await enviarBotoes("558389025512", "Confere?", [
    { id: "salvar:1", titulo: "Salvar" },
    { id: "editar:1", titulo: "Editar no app com calma agora" },
    { id: "c", titulo: "C" },
    { id: "d", titulo: "D" },
  ], cfg, f);
  const corpo = JSON.parse(String(chamadas[0].init.body));
  assert.equal(corpo.type, "interactive");
  assert.equal(corpo.interactive.type, "button");
  assert.equal(corpo.interactive.body.text, "Confere?");
  const botoes = corpo.interactive.action.buttons;
  assert.equal(botoes.length, 3);
  assert.deepEqual(botoes[0], { type: "reply", reply: { id: "salvar:1", title: "Salvar" } });
  assert.equal(botoes[1].reply.title.length, 20);
});

test("enviarTexto lança erro quando a Meta recusa", async () => {
  const { f } = fetchFalso([new Response('{"error":{"message":"x"}}', { status: 400 })]);
  await assert.rejects(enviarTexto("1", "oi", cfg, f));
});

test("baixarMidia em dois passos", async () => {
  const { f, chamadas } = fetchFalso([
    new Response(JSON.stringify({ url: "https://lookaside.fbsbx.com/whatsapp_business/attachments/?mid=1", mime_type: "audio/ogg" })),
    new Response(new Uint8Array([1, 2, 3])),
  ]);
  const blob = await baixarMidia("MEDIA1", "TOK", f);
  assert.equal(chamadas[0].url, "https://graph.facebook.com/v25.0/MEDIA1");
  assert.equal(chamadas[1].url, "https://lookaside.fbsbx.com/whatsapp_business/attachments/?mid=1");
  assert.equal((chamadas[1].init.headers as Record<string, string>).Authorization, "Bearer TOK");
  assert.equal(blob.size, 3);
  assert.equal(blob.type, "audio/ogg");
});
