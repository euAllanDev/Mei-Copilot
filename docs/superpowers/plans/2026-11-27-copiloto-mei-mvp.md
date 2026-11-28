# Copiloto do MEI — MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O MEI manda texto ou áudio no WhatsApp e o Copiloto registra caixa e fiado, responde resumos, gera cobrança com Pix copia e cola e lembra do DAS — ponta a ponta, custo zero.

**Architecture:** Núcleo puro em `src/core/` (sem dependências, testado com `node --test`), que recebe uma `Intencao` já extraída e um `Repositorio` (interface) e devolve as respostas. Adaptadores finos em `src/adapters/` para WhatsApp Cloud API, Gemini (REST) e Postgres (Drizzle). Next.js só hospeda as rotas.

**Tech Stack:** Node 22, TypeScript 5, Next.js 16.4.3 + React 19, drizzle-orm + pg, Neon Postgres, WhatsApp Cloud API v23.0, Gemini API (`gemini-2.5-flash`) via fetch.

**Spec:** `docs/superpowers/specs/2026-11-27-copiloto-mei-design.md`

## Global Constraints

- Dinheiro sempre em centavos inteiros (`number`, inteiro > 0); formatação só na borda (`R$ 1.250,50`).
- `src/core/**` não importa nada além de outros arquivos de `src/core/` e `node:*`; imports com extensão `.ts`; proibido `enum`, `namespace`, parameter properties (código precisa rodar com `--experimental-strip-types`).
- Testes do núcleo: `npm test` = `node --experimental-strip-types --test "src/**/*.test.ts"`; devem passar sem `npm install`.
- `tsconfig.json`: `"allowImportingTsExtensions": true`, `"noEmit": true`, `"strict": true`.
- Fuso: `America/Sao_Paulo` para "hoje/semana/mês" e para o DAS.
- Telefones guardados só com dígitos, formato `55DDDNNNNNNNNN`.
- Nenhum segredo no repositório; tudo em `.env.local` (ver `.env.example`).
- Textos ao usuário em português simples; sem gravar nada quando faltar valor ou cliente.
- Commits direto na `main`, mensagem em português no imperativo.

## Review Focus

1. Meta reenvia o mesmo webhook (timeout/retry) → a mensagem é processada uma única vez (idempotência por `wa_message_id`). Teste na Task 6.
2. Nome com homônimos ("Maria" com duas Marias cadastradas) → pergunta qual, guarda pendência, conclui com "2" ou com o nome. Teste na Task 6.
3. Valor ausente ou zero/negativo vindo da IA ("a Maria levou fiado") → pergunta o valor e não grava. Teste na Task 3.
4. Áudio inaudível / transcrição vazia ou JSON inválido do Gemini → "Não consegui entender, pode repetir?" sem quebrar o webhook (responder 200). Teste na Task 7.
5. Telefone do contato compartilhado em formato variado (`+55 (83) 9 9999-0000`, `83999990000`) → normaliza para `5583999990000`. Teste na Task 2.

---

### Task 1: Esqueleto do projeto + dinheiro

**Files:**
- Create: `package.json`, `tsconfig.json`, `.gitignore`, `.env.example`, `README.md`, `next.config.ts`
- Create: `src/core/dinheiro.ts`
- Test: `src/core/dinheiro.test.ts`

**Interfaces:**
- Produces: `formatarReais(centavos: number): string`, `paraCentavos(valor: number | string): number | null`

- [ ] **Step 1: Criar esqueleto.** `package.json` com scripts `dev`, `build`, `start` (next), `test` (comando das Global Constraints), `db:generate`/`db:migrate` (drizzle-kit); deps `next@16.4.3 react@19 react-dom@19 drizzle-orm pg`; devDeps `typescript @types/node @types/react @types/pg drizzle-kit`. `.env.example` com `DATABASE_URL`, `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`, `GEMINI_API_KEY`, `PUBLIC_BASE_URL`. `.gitignore` com `node_modules`, `.next`, `.env*.local`.
- [ ] **Step 2: Teste falhando** `dinheiro.test.ts`:
  - `formatarReais(3000) === "R$ 30,00"`; `formatarReais(125050) === "R$ 1.250,50"`; `formatarReais(5) === "R$ 0,05"` (comparar após trocar ` ` por espaço).
  - `paraCentavos(30) === 3000`; `paraCentavos(12.5) === 1250`; `paraCentavos("1.250,50") === 125050`; `paraCentavos("R$ 50") === 5000`; `paraCentavos("0") === null`; `paraCentavos(-5) === null`; `paraCentavos("abc") === null`; `paraCentavos(0.1 + 0.2) === 30`.
- [ ] **Step 3: Rodar** `npm test` → FAIL (módulo não existe).
- [ ] **Step 4: Implementar** com `Intl.NumberFormat("pt-BR", {style:"currency", currency:"BRL"})`; string: remove `R$`/espaços, `.` de milhar, `,`→`.`; `Math.round(x*100)`.
- [ ] **Step 5: Rodar** `npm test` → PASS. **Commit** "Cria esqueleto do projeto e utilitários de dinheiro".

### Task 2: Pix copia e cola, links de cobrança e telefones

**Files:**
- Create: `src/core/pix.ts`, `src/core/telefone.ts`, `src/core/cobranca.ts`
- Test: `src/core/pix.test.ts`, `src/core/telefone.test.ts`, `src/core/cobranca.test.ts`

**Interfaces:**
- Consumes: `formatarReais`
- Produces:
  - `crc16(payload: string): string` (CRC-16/CCITT-FALSE, poly 0x1021, init 0xFFFF, 4 hex maiúsculos)
  - `gerarPixCopiaECola(p: { chave: string; nome: string; cidade: string; valorCentavos?: number; txid?: string }): string`
  - `normalizarTelefone(bruto: string): string | null`
  - `montarCobranca(p: { nomeCliente: string; nomeNegocio: string; valorCentavos: number; telefone?: string | null; pix?: string | null }): { texto: string; link: string }`

- [ ] **Step 1: Testes falhando.**
  - `crc16("123456789") === "29B1"`.
  - Pix: resultado começa com `"000201"`; contém `"0014br.gov.bcb.pix"` seguido do campo `01` com a chave e tamanho correto (`"0136" + chave` para chave de 36 chars); contém `"52040000"`, `"5303986"`, `"5802BR"`; com `valorCentavos: 1050` contém `"540510.50"`; sem valor não contém `"54"` como campo; nome `"Padaria São João da Esperança Ltda"` vira `"PADARIA SAO JOAO DA ESPER"` (sem acento, maiúsculo, máx 25); cidade máx 15; `txid` padrão `"***"` no campo 62 (`"62070503***"`); termina com `"6304" + crc16(tudo antes inclusive "6304")`.
  - Telefone: `"+55 (83) 9 9999-0000"` → `"5583999990000"`; `"83999990000"` → `"5583999990000"`; `"(83) 3333-4444"` → `"558333334444"`; `"123"` → `null`.
  - Cobrança: com telefone, `link` começa com `"https://wa.me/5583999990000?text="`; sem telefone começa com `"https://wa.me/?text="`; `decodeURIComponent` do texto contém o nome do cliente, `"R$ 50,00"` e o nome do negócio; com `pix` o texto diz que o código Pix vai na próxima mensagem.
- [ ] **Step 2: Rodar** → FAIL.
- [ ] **Step 3: Implementar.** Campos EMV `id + len(2 dígitos) + valor`; campo 26 = `00 br.gov.bcb.pix` + `01 chave`; campo 62 = `05 txid`; remover acentos com `normalize("NFD").replace(/\p{Diacritic}/gu, "")`. Telefone: só dígitos; 10–11 dígitos → prefixa `55`; 12–13 começando com `55` → mantém; resto → `null`.
- [ ] **Step 4: Rodar** → PASS. **Commit** "Adiciona Pix copia e cola, cobrança por link e normalização de telefone".

### Task 3: Intenção — tipos e validação

**Files:**
- Create: `src/core/intencao.ts`
- Test: `src/core/intencao.test.ts`

**Interfaces:**
- Consumes: `paraCentavos`
- Produces:
```ts
export type Intencao =
  | { tipo: "venda" | "despesa"; valorCentavos: number; descricao?: string }
  | { tipo: "fiado"; cliente: string; valorCentavos: number; descricao?: string }
  | { tipo: "pagamento_fiado"; cliente: string; valorCentavos: number }
  | { tipo: "cobrar"; cliente: string }
  | { tipo: "resumo"; periodo: "hoje" | "semana" | "mes" }
  | { tipo: "fiados" }
  | { tipo: "configurar_pix"; chave: string }
  | { tipo: "ajuda" }
  | { tipo: "faltando"; campo: "valor" | "cliente"; parcial: Record<string, unknown> }
  | { tipo: "nao_entendi" };
export function validarIntencao(bruto: unknown): Intencao;
```

- [ ] **Step 1: Testes falhando.** `validarIntencao({tipo:"venda", valor:30, descricao:"bolo"})` → `{tipo:"venda", valorCentavos:3000, descricao:"bolo"}`; `{tipo:"fiado", cliente:"  Maria ", valor:"50"}` → cliente `"Maria"`, `5000`; `{tipo:"fiado", cliente:"Maria"}` → `{tipo:"faltando", campo:"valor", ...}`; `{tipo:"fiado", cliente:"Maria", valor:0}` → `faltando valor`; `{tipo:"fiado", valor:50}` → `faltando cliente`; `{tipo:"resumo"}` → periodo `"hoje"`; `{tipo:"resumo", periodo:"ano"}` → `"hoje"`; `null`, `"texto"`, `{tipo:"xyz"}` → `{tipo:"nao_entendi"}`; `{tipo:"configurar_pix", chave:""}` → `nao_entendi`.
- [ ] **Step 2: Rodar** → FAIL. **Step 3: Implementar** (a IA devolve `valor` em reais; validação converte com `paraCentavos`). **Step 4: Rodar** → PASS. **Commit** "Define e valida intenções extraídas pela IA".

### Task 4: Clientes, saldos e períodos

**Files:**
- Create: `src/core/tipos.ts`, `src/core/clientes.ts`, `src/core/saldos.ts`
- Test: `src/core/clientes.test.ts`, `src/core/saldos.test.ts`

**Interfaces:**
- Produces (`tipos.ts`):
```ts
export type Cliente = { id: string; nome: string; telefone: string | null };
export type TipoLancamento = "venda" | "despesa" | "fiado" | "pagamento_fiado";
export type Lancamento = { tipo: TipoLancamento; valorCentavos: number; clienteId: string | null; descricao: string | null; criadoEm: Date };
export type Pendencia = { tipo: "escolher_cliente"; intencao: Intencao; opcoes: { id: string; nome: string }[] };
export type Comerciante = { id: string; telefone: string; nome: string | null; chavePix: string | null; cidade: string | null; pendencia: Pendencia | null; ultimoAvisoDas: string | null };
```
- Produces: `chaveNome(nome: string): string`; `resolverCliente(nome: string, clientes: Cliente[]): { tipo: "unico"; cliente: Cliente } | { tipo: "ambiguo"; opcoes: Cliente[] } | { tipo: "novo" }`; `saldoCliente(clienteId: string, lancs: Lancamento[]): number`; `devedores(clientes: Cliente[], lancs: Lancamento[]): { cliente: Cliente; saldoCentavos: number }[]`; `inicioPeriodo(periodo: "hoje"|"semana"|"mes", agora: Date): Date`; `resumoPeriodo(lancs: Lancamento[], desde: Date): { vendas: number; despesas: number; saldo: number }`.

- [ ] **Step 1: Testes falhando.**
  - `chaveNome("  Zé  da Silva ") === "ze da silva"`.
  - Com clientes `Maria do Bar`, `Maria Silva`, `João`: `resolverCliente("maria")` → ambíguo com 2; `resolverCliente("Maria Silva")` → único (igualdade exata vence prefixo); `resolverCliente("joao")` → único; `resolverCliente("Pedro")` → novo. Casamento = chave igual ou chave do cliente começa com `chave + " "`.
  - Saldo: fiado 5000 + fiado 2000 + pagamento 3000 → `4000`; pagamento maior que dívida → negativo (`-1000`).
  - `devedores` exclui saldo ≤ 0 e ordena do maior para o menor.
  - `inicioPeriodo("hoje", new Date("2026-11-27T02:00:00Z"))` = `2026-11-26T03:00:00Z` (meia-noite de São Paulo); `"semana"` = segunda-feira 00:00 SP; `"mes"` = dia 1 00:00 SP (`2026-11-01T03:00:00Z`).
  - `resumoPeriodo` soma só `venda`/`despesa` a partir de `desde`; fiado não entra em vendas.
- [ ] **Step 2–4:** Rodar → FAIL; implementar (fuso via `Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo"})`, SP é UTC−3 fixo desde 2019); rodar → PASS. **Commit** "Resolve clientes por nome e calcula saldos e resumos".

### Task 5: DAS — calendário e lembrete de carona

**Files:**
- Create: `src/core/das.ts`
- Test: `src/core/das.test.ts`

**Interfaces:**
- Produces: `gerarIcsDas(ano: number): string`; `lembreteDas(agora: Date, ultimoAvisoDas: string | null, linkIcs: string): { texto: string; mes: string } | null`

- [ ] **Step 1: Testes falhando.** ICS começa com `BEGIN:VCALENDAR`, tem `VERSION:2.0`, `PRODID`, 12 `BEGIN:VEVENT` com `DTSTART;VALUE=DATE:<ano><mm>20`, `SUMMARY:Pagar DAS do MEI`, um `VALARM` com `TRIGGER:-P2D`, linhas terminadas em `\r\n`, `UID` único por evento. Lembrete: dia 15 a 20 (horário SP) com `ultimoAvisoDas` de outro mês → retorna `{ texto (contém "dia 20" e o link), mes: "2026-11" }`; mesmo mês já avisado → `null`; dia 14 ou 21 → `null`.
- [ ] **Step 2–4:** FAIL → implementar → PASS. **Commit** "Gera calendário do DAS e lembrete de carona".

### Task 6: Cérebro do Copiloto (orquestração com repositório)

**Files:**
- Create: `src/core/repositorio.ts` (interface), `src/core/copiloto.ts`, `src/core/textos.ts`
- Create (teste): `src/core/repositorio-memoria.ts` (implementação em memória, usada só por testes)
- Test: `src/core/copiloto.test.ts`

**Interfaces:**
- Consumes: tudo das Tasks 1–5.
- Produces:
```ts
export interface Repositorio {
  marcarMensagem(waMessageId: string): Promise<boolean>; // true = nova; false = já processada
  obterOuCriarComerciante(telefone: string): Promise<{ comerciante: Comerciante; novo: boolean }>;
  atualizarComerciante(id: string, patch: Partial<Pick<Comerciante, "nome" | "chavePix" | "cidade" | "pendencia" | "ultimoAvisoDas">>): Promise<void>;
  listarClientes(comercianteId: string): Promise<Cliente[]>;
  criarCliente(comercianteId: string, nome: string, telefone: string | null): Promise<Cliente>;
  atualizarTelefoneCliente(clienteId: string, telefone: string): Promise<void>;
  registrarLancamento(comercianteId: string, l: Omit<Lancamento, "criadoEm">): Promise<void>;
  listarLancamentos(comercianteId: string): Promise<Lancamento[]>;
}
export type Entrada =
  | { tipo: "intencao"; intencao: Intencao; textoOriginal: string }
  | { tipo: "contato"; nome: string; telefone: string };
export type Contexto = { waMessageId: string; telefone: string; agora: Date; baseUrl: string };
export function processar(entrada: Entrada, ctx: Contexto, repo: Repositorio): Promise<string[]>; // mensagens a enviar, em ordem; [] se duplicada
```
- Pendência: se o comerciante tem `pendencia` e o texto original é um número válido das opções ou casa com o nome de uma opção, conclui a intenção guardada com aquele cliente e limpa a pendência; senão limpa a pendência e processa a entrada nova normalmente.

- [ ] **Step 1: Testes falhando** (repositório em memória, `agora` fixo `2026-11-10T15:00:00Z`):
  - primeira mensagem de número novo → 1ª resposta contém "Copiloto" e aviso do piloto; depois processa a intenção normalmente.
  - mesmo `waMessageId` duas vezes → segunda chamada retorna `[]` e não duplica lançamento.
  - venda 3000 → grava e resposta contém `"R$ 30,00"`.
  - fiado "Maria" 5000 sem clientes → cria cliente e resposta contém `"R$ 50,00"` (saldo).
  - com "Maria do Bar" e "Maria Silva": fiado "maria" → resposta lista `1)` e `2)`, nada gravado; próxima entrada com `textoOriginal: "2"` → grava para "Maria Silva".
  - `faltando valor` → pergunta o valor, nada gravado.
  - pagamento 6000 com saldo 5000 → grava e resposta menciona crédito de `"R$ 10,00"`.
  - cobrar com saldo 4000, chave Pix configurada e telefone do cliente → 2 mensagens: a 1ª contém `https://wa.me/55`, a 2ª começa com `000201`; sem chave → 1 mensagem; saldo 0 → "em dia".
  - contato `{nome:"Maria Silva", telefone:"+55 83 99999-0000"}` → cliente recebe `5583999990000`.
  - `fiados` → lista ordenada e total; `resumo hoje` → vendas, despesas, saldo.
  - com `agora` = `2026-11-16T15:00:00Z`, a última mensagem retornada contém "DAS"; uma segunda entrada no mesmo mês não contém.
- [ ] **Step 2–4:** FAIL → implementar → PASS. **Commit** "Implementa o cérebro do Copiloto com pendências e idempotência".

### Task 7: Adaptadores WhatsApp e Gemini

**Files:**
- Create: `src/adapters/whatsapp.ts`, `src/adapters/gemini.ts`
- Test: `src/adapters/whatsapp.test.ts`, `src/adapters/gemini.test.ts`

**Interfaces:**
- Consumes: `validarIntencao`, `normalizarTelefone`, `Intencao`.
- Produces:
```ts
export type MensagemRecebida =
  | { tipo: "texto"; id: string; de: string; texto: string }
  | { tipo: "audio"; id: string; de: string; mediaId: string; mimeType: string }
  | { tipo: "contato"; id: string; de: string; nome: string; telefone: string }
  | { tipo: "outro"; id: string; de: string };
export function extrairMensagens(payload: unknown): MensagemRecebida[];
export function assinaturaValida(corpo: string, cabecalho: string | null, appSecret: string): boolean; // HMAC-SHA256, "sha256=<hex>", timingSafeEqual
export function enviarTexto(para: string, texto: string, cfg: { token: string; phoneNumberId: string }, f?: typeof fetch): Promise<void>;
export function baixarMidia(mediaId: string, token: string, f?: typeof fetch): Promise<{ base64: string; mimeType: string }>;
export function interpretar(entrada: { texto: string } | { audioBase64: string; mimeType: string }, apiKey: string, f?: typeof fetch): Promise<{ intencao: Intencao; texto: string }>;
```
- Gemini: `POST https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent` com header `x-goog-api-key`, `generationConfig.responseMimeType: "application/json"` e `responseSchema` com `{ transcricao, tipo, cliente, valor, descricao, periodo, chave }`; prompt diz que `valor` é em reais e nunca deve ser inventado. Resultado passa por `validarIntencao`; `texto` = transcrição (áudio) ou o próprio texto.
- Graph API: `https://graph.facebook.com/v23.0/{phone-number-id}/messages` (`messaging_product: "whatsapp"`, `type: "text"`, `text.preview_url: true`); mídia em dois passos (GET `/{media-id}` → `url`, GET `url` com Bearer).

- [ ] **Step 1: Testes falhando.** Payloads de exemplo da Meta (texto, áudio, contacts com `phones[0].phone`, status sem `messages` → `[]`, payload malformado → `[]`). Assinatura correta → true; alterada/ausente → false. `enviarTexto`/`baixarMidia`/`interpretar` com `fetch` falso verificando URL, headers e corpo. `interpretar` com resposta do Gemini que não é JSON, com `candidates` vazio ou com HTTP 500 → `{ intencao: { tipo: "nao_entendi" }, texto: "" }` (sem lançar).
- [ ] **Step 2–4:** FAIL → implementar → PASS. **Commit** "Adiciona adaptadores do WhatsApp Cloud API e do Gemini".

### Task 8: Banco (Drizzle/Neon) e rotas Next.js

**Files:**
- Create: `src/db/schema.ts`, `src/db/cliente.ts`, `src/adapters/repositorio-postgres.ts`, `drizzle.config.ts`
- Create: `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/api/whatsapp/route.ts`, `src/app/api/das.ics/route.ts`

**Interfaces:**
- Consumes: `Repositorio`, `processar`, `extrairMensagens`, `assinaturaValida`, `enviarTexto`, `baixarMidia`, `interpretar`, `gerarIcsDas`.
- Produces: `class RepositorioPostgres implements Repositorio` (construtor recebe o `db` do Drizzle); `GET/POST` em `/api/whatsapp`; `GET /api/das.ics?ano=2026`.

- [ ] **Step 1: Schema** conforme o modelo de dados do spec (`uuid` com `defaultRandom()`, `valor_centavos integer` com check `> 0`, índice único em `comerciantes.telefone` e `mensagens.wa_message_id`, índice em `lancamentos(comerciante_id, criado_em)`). `marcarMensagem` = `insert ... on conflict do nothing returning`.
- [ ] **Step 2: Webhook.** `GET`: se `hub.mode === "subscribe"` e `hub.verify_token === WHATSAPP_VERIFY_TOKEN` → 200 com `hub.challenge`, senão 403. `POST`: lê corpo cru, valida assinatura (401 se inválida), para cada mensagem: texto/áudio → `interpretar` → `processar`; contato → `processar`; outro → resposta "Por enquanto entendo texto e áudio". Envia as respostas com `enviarTexto`. Erros por mensagem são logados e não derrubam o lote; sempre responde 200 para a Meta. `export const runtime = "nodejs"`, `maxDuration = 30`.
- [ ] **Step 3: `das.ics`** com `Content-Type: text/calendar; charset=utf-8` e `Content-Disposition: attachment; filename="das-mei-<ano>.ics"`; ano inválido → ano atual.
- [ ] **Step 4: Página** `/`: uma tela explicando o Copiloto, exemplos de frases e link para o `.ics` (sem bibliotecas de UI).
- [ ] **Step 5: Verificação (no PC do Allan, após `npm install`):** `npm test` PASS; `npx tsc --noEmit` sem erros; `npm run build` OK; `npm run db:generate && npm run db:migrate` cria as tabelas no Neon. **Commit** "Conecta banco Neon e rotas do webhook, DAS e página".

### Task 9: Deploy e teste ponta a ponta (com o Allan)

- [ ] **Step 1:** README com o passo a passo: app na Meta (WhatsApp > número de teste, adicionar o próprio celular como destinatário), token, app secret, verify token, webhook `https://<app>.vercel.app/api/whatsapp` com o campo `messages`; chave no Google AI Studio; variáveis na Vercel.
- [ ] **Step 2:** Roteiro de teste manual: "vendi 30 de bolo" (texto) → confirmação; áudio "a Maria levou 50 fiado" → saldo; "quem me deve?"; "minha chave pix é <chave>"; "cobra a Maria" → link + Pix (colar o código num app de banco para conferir o valor); compartilhar contato; reenviar a mesma mensagem não duplica.
- [ ] **Step 3: Commit** "Documenta configuração e roteiro de teste".
