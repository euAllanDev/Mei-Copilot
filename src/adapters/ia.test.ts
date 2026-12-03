import { test } from "node:test";
import assert from "node:assert/strict";
import { interpretar, transcrever } from "./ia.ts";

type Chamada = { url: string; init: RequestInit };
function fetchFalso(respostas: Array<Response | Error>) {
  const chamadas: Chamada[] = [];
  const f = (async (url: string | URL | Request, init?: RequestInit) => {
    chamadas.push({ url: String(url), init: init ?? {} });
    const r = respostas.shift();
    if (!r) throw new Error("sem resposta");
    if (r instanceof Error) throw r;
    return r;
  }) as typeof fetch;
  return { f, chamadas };
}
const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { "content-type": "application/json" } });
const conteudo = (c: string) => json({ choices: [{ message: { content: c } }] });

test("interpretar chama a Groq em modo JSON", async () => {
  const { f, chamadas } = fetchFalso([conteudo('{"tipo":"fiado","cliente":"Maria","valor":50}')]);
  const r = await interpretar("a maria levou 50 fiado", "2026-11-27", { groqKey: "k" }, f);
  assert.deepEqual(r, { ok: true, bruto: { tipo: "fiado", cliente: "Maria", valor: 50 } });
  assert.equal(chamadas[0].url, "https://api.groq.com/openai/v1/chat/completions");
  assert.equal((chamadas[0].init.headers as Record<string, string>).Authorization, "Bearer k");
  const corpo = JSON.parse(String(chamadas[0].init.body));
  assert.deepEqual(corpo.response_format, { type: "json_object" });
  assert.equal(corpo.temperature, 0);
  assert.ok(JSON.stringify(corpo.messages).includes("a maria levou 50 fiado"));
  assert.ok(JSON.stringify(corpo.messages).includes("2026-11-27"));
});

test("interpretar: vazio não chama a rede", async () => {
  const { f, chamadas } = fetchFalso([]);
  assert.deepEqual(await interpretar("   ", "2026-11-27", { groqKey: "k" }, f), { ok: false, motivo: "vazio" });
  assert.equal(chamadas.length, 0);
});

test("interpretar: JSON inválido, cota e rede", async () => {
  assert.deepEqual(await interpretar("x", "2026-11-27", { groqKey: "k" }, fetchFalso([conteudo("não sou json")]).f), { ok: false, motivo: "invalido" });
  assert.deepEqual(await interpretar("x", "2026-11-27", { groqKey: "k" }, fetchFalso([json({}, 200)]).f), { ok: false, motivo: "invalido" });
  assert.deepEqual(await interpretar("x", "2026-11-27", { groqKey: "k" }, fetchFalso([json({ error: {} }, 429)]).f), { ok: false, motivo: "cota" });
  assert.deepEqual(await interpretar("x", "2026-11-27", { groqKey: "k" }, fetchFalso([new Error("offline")]).f), { ok: false, motivo: "rede" });
  assert.deepEqual(await interpretar("x", "2026-11-27", { groqKey: "k" }, fetchFalso([json({}, 500)]).f), { ok: false, motivo: "rede" });
});

test("interpretar: 429 na Groq usa o Gemini de reserva", async () => {
  const gemini = json({ candidates: [{ content: { parts: [{ text: '{"tipo":"venda","valor":30}' }] } }] });
  const { f, chamadas } = fetchFalso([json({}, 429), gemini]);
  const r = await interpretar("vendi 30", "2026-11-27", { groqKey: "k", geminiKey: "g" }, f);
  assert.deepEqual(r, { ok: true, bruto: { tipo: "venda", valor: 30 } });
  assert.ok(chamadas[1].url.startsWith("https://generativelanguage.googleapis.com/v1beta/models/"));
  assert.equal((chamadas[1].init.headers as Record<string, string>)["x-goog-api-key"], "g");
});

test("transcrever envia o áudio ao Whisper", async () => {
  const { f, chamadas } = fetchFalso([json({ text: " a maria levou cinquenta fiado " })]);
  const r = await transcrever(new Blob(["abc"], { type: "audio/webm" }), { groqKey: "k" }, f);
  assert.deepEqual(r, { ok: true, texto: "a maria levou cinquenta fiado" });
  assert.equal(chamadas[0].url, "https://api.groq.com/openai/v1/audio/transcriptions");
  const fd = chamadas[0].init.body as FormData;
  assert.equal(fd.get("model"), "whisper-large-v3-turbo");
  assert.equal(fd.get("language"), "pt");
  assert.ok(fd.get("file") instanceof Blob);
});

test("transcrever: vazio, cota e rede", async () => {
  const audio = new Blob(["abc"], { type: "audio/webm" });
  assert.deepEqual(await transcrever(audio, { groqKey: "k" }, fetchFalso([json({ text: "  " })]).f), { ok: false, motivo: "vazio" });
  assert.deepEqual(await transcrever(audio, { groqKey: "k" }, fetchFalso([json({}, 429)]).f), { ok: false, motivo: "cota" });
  assert.deepEqual(await transcrever(audio, { groqKey: "k" }, fetchFalso([new Error("x")]).f), { ok: false, motivo: "rede" });
  assert.deepEqual(await transcrever(new Blob([]), { groqKey: "k" }, fetchFalso([]).f), { ok: false, motivo: "vazio" });
});

test("interpretar: modelo sem acesso (404) passa para o próximo", async () => {
  const sem = json({ error: { code: "model_not_found" } }, 404);
  const { f, chamadas } = fetchFalso([sem, conteudo('{"tipo":"venda","valor":10}')]);
  const r = await interpretar("vendi 10", "2026-11-27", { groqKey: "k" }, f);
  assert.deepEqual(r, { ok: true, bruto: { tipo: "venda", valor: 10 } });
  const m1 = JSON.parse(String(chamadas[0].init.body)).model;
  const m2 = JSON.parse(String(chamadas[1].init.body)).model;
  assert.notEqual(m1, m2);
});

test("transcrever: modelo sem acesso (404) passa para o próximo", async () => {
  const { f, chamadas } = fetchFalso([json({}, 404), json({ text: "oi" })]);
  const r = await transcrever(new Blob(["abc"], { type: "audio/webm" }), { groqKey: "k" }, f);
  assert.deepEqual(r, { ok: true, texto: "oi" });
  assert.equal((chamadas[1].init.body as FormData).get("model"), "whisper-large-v3");
});
