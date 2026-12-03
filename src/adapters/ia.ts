// Adaptador de IA: transcrição (Whisper na Groq) e interpretação da frase em JSON.
// Só usa fetch, sem SDK. A saída é "bruta": quem valida é src/core/anotacao.ts.

const GROQ = "https://api.groq.com/openai/v1";
// Modelos tentados em ordem: se a chave não tiver acesso a um (HTTP 404), passa para o próximo.
const MODELOS_TEXTO = process.env.GROQ_MODELO
  ? [process.env.GROQ_MODELO]
  : ["openai/gpt-oss-120b", "llama-3.3-70b-versatile", "openai/gpt-oss-20b", "llama-3.1-8b-instant"];
const MODELOS_AUDIO = ["whisper-large-v3-turbo", "whisper-large-v3"];
const MODELO_GEMINI = process.env.GEMINI_MODELO ?? "gemini-flash-lite-latest";

export type FalhaIA = "cota" | "invalido" | "vazio" | "rede";

async function registrarFalha(onde: string, r: Response) {
  let corpo = "";
  try { corpo = (await r.text()).slice(0, 300); } catch {}
  console.error(`[ia] ${onde} falhou: HTTP ${r.status} ${corpo}`);
}

export async function transcrever(
  audio: Blob,
  cfg: { groqKey: string },
  f: typeof fetch = fetch,
): Promise<{ ok: true; texto: string } | { ok: false; motivo: Exclude<FalhaIA, "invalido"> }> {
  if (audio.size === 0) return { ok: false, motivo: "vazio" };
  const ext = audio.type.includes("ogg") ? "ogg" : audio.type.includes("mp4") || audio.type.includes("m4a") ? "m4a" : "webm";
  try {
    for (const modelo of MODELOS_AUDIO) {
      const fd = new FormData();
      fd.append("file", audio, `audio.${ext}`);
      fd.append("model", modelo);
      fd.append("language", "pt");
      fd.append("response_format", "json");
      const r = await f(`${GROQ}/audio/transcriptions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${cfg.groqKey}` },
        body: fd,
      });
      if (r.status === 404) { await registrarFalha(`transcrição (${modelo})`, r); continue; }
      if (r.status === 429) return { ok: false, motivo: "cota" };
      if (!r.ok) { await registrarFalha("transcrição", r); return { ok: false, motivo: "rede" }; }
      const corpo = (await r.json()) as { text?: unknown };
      const texto = typeof corpo.text === "string" ? corpo.text.trim() : "";
      return texto ? { ok: true, texto } : { ok: false, motivo: "vazio" };
    }
    return { ok: false, motivo: "rede" };
  } catch (e) {
    console.error("[ia] transcrição: erro de rede", e);
    return { ok: false, motivo: "rede" };
  }
}

function instrucoes(hoje: string): string {
  return [
    "Você organiza anotações de um pequeno comerciante brasileiro (MEI).",
    `Hoje é ${hoje}.`,
    "Leia a frase e responda SOMENTE um objeto JSON com estes campos:",
    '- "tipo": "venda" | "despesa" | "fiado" | "pagamento" (pagamento = cliente pagou fiado) | null',
    '- "cliente": nome do cliente como foi dito, ou null',
    '- "valor": número em reais (ex.: 37.5), ou null se o valor não foi dito',
    '- "descricao": o que foi vendido/comprado, curto, ou null',
    '- "forma": "dinheiro" | "pix" | "cartao" | null',
    '- "quando": quando o cliente prometeu pagar, do jeito que foi dito ("sexta", "amanhã", "dia 10") ou null',
    "Nunca invente valor, nome ou data. Na dúvida, use null.",
    'Exemplo: "a dona maria levou 37 de pão, paga sexta" → {"tipo":"fiado","cliente":"Dona Maria","valor":37,"descricao":"pão","forma":null,"quando":"sexta"}',
  ].join("\n");
}

function lerJson(s: unknown): unknown {
  if (typeof s !== "string") return undefined;
  try {
    const v: unknown = JSON.parse(s);
    return v && typeof v === "object" && !Array.isArray(v) ? v : undefined;
  } catch {
    return undefined;
  }
}

type Resultado = { ok: true; bruto: unknown } | { ok: false; motivo: FalhaIA };

async function viaGemini(texto: string, hoje: string, chave: string, f: typeof fetch): Promise<Resultado> {
  try {
    const r = await f(`https://generativelanguage.googleapis.com/v1beta/models/${MODELO_GEMINI}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": chave },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: instrucoes(hoje) }] },
        contents: [{ role: "user", parts: [{ text: texto }] }],
        generationConfig: { temperature: 0, responseMimeType: "application/json" },
      }),
    });
    if (r.status === 429) return { ok: false, motivo: "cota" };
    if (!r.ok) { await registrarFalha("gemini", r); return { ok: false, motivo: "rede" }; }
    const corpo = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const bruto = lerJson(corpo.candidates?.[0]?.content?.parts?.[0]?.text);
    return bruto ? { ok: true, bruto } : { ok: false, motivo: "invalido" };
  } catch (e) {
    console.error("[ia] transcrição: erro de rede", e);
    return { ok: false, motivo: "rede" };
  }
}

export async function interpretar(
  texto: string,
  hoje: string,
  cfg: { groqKey: string; geminiKey?: string },
  f: typeof fetch = fetch,
): Promise<Resultado> {
  const frase = texto.trim().slice(0, 500);
  if (!frase) return { ok: false, motivo: "vazio" };
  try {
    for (const modelo of MODELOS_TEXTO) {
      const r = await f(`${GROQ}/chat/completions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${cfg.groqKey}`, "content-type": "application/json" },
        body: JSON.stringify({
          model: modelo,
          temperature: 0,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: instrucoes(hoje) },
            { role: "user", content: frase },
          ],
        }),
      });
      if (r.status === 404) { await registrarFalha(`interpretação (${modelo})`, r); continue; }
      if (r.status === 429) {
        return cfg.geminiKey ? viaGemini(frase, hoje, cfg.geminiKey, f) : { ok: false, motivo: "cota" };
      }
      if (!r.ok) { await registrarFalha("interpretação", r); return { ok: false, motivo: "rede" }; }
      const corpo = (await r.json()) as { choices?: { message?: { content?: string } }[] };
      const bruto = lerJson(corpo.choices?.[0]?.message?.content);
      return bruto ? { ok: true, bruto } : { ok: false, motivo: "invalido" };
    }
    return cfg.geminiKey ? viaGemini(frase, hoje, cfg.geminiKey, f) : { ok: false, motivo: "rede" };
  } catch (e) {
    console.error("[ia] interpretação: erro de rede", e);
    return { ok: false, motivo: "rede" };
  }
}
