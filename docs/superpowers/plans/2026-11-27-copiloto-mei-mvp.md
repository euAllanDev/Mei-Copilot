# Copiloto do MEI — MVP Implementation Plan (v2: app próprio + WhatsApp)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** PWA em que o MEI anota (voz, texto ou formulário) caixa e fiado, vê quem cobrar hoje, cobra com Pix por uma página acompanhada, vê estatísticas e lembra do DAS; depois, anota também pelo WhatsApp.

**Architecture:** Núcleo puro em `src/core/` (sem dependências, testado com `node --test`) com toda regra de dinheiro, datas, saldos, cobrança e estatísticas. Adaptadores finos em `src/adapters/` (Groq, WhatsApp, Postgres, Web Push). Next.js App Router para telas, server actions e rotas.

**Tech Stack:** Node 22, TypeScript 5, Next.js 16.4.3 + React 19, drizzle-orm + pg, Neon, Auth.js (next-auth v5, Google), Groq API (Whisper `whisper-large-v3-turbo` + modelo de texto com JSON), `qrcode`, `web-push`, WhatsApp Cloud API v25.0.

**Spec:** `docs/superpowers/specs/2026-11-27-copiloto-mei-design.md`

## Global Constraints

- Dinheiro sempre em centavos inteiros (> 0 em lançamentos); formatação só na borda (`R$ 1.250,50`).
- `src/core/**` só importa `src/core/**` e `node:*`; imports com extensão `.ts`; proibido `enum`, `namespace`, parameter properties.
- `npm test` = `node --experimental-strip-types --test "src/**/*.test.ts"`; passa sem `npm install`.
- `tsconfig.json`: `"allowImportingTsExtensions": true`, `"noEmit": true`, `"strict": true`.
- Fuso `America/Sao_Paulo` (UTC−3 fixo) para "hoje", períodos, promessas e DAS. Datas de dia como string `AAAA-MM-DD`.
- Telefones só dígitos, `55DDDNNNNNNNN(N)`.
- Nada é salvo a partir de IA sem confirmação ("Confere?" no app ou botão "Salvar" no WhatsApp).
- Página pública `/c/<token>` mostra só nome do negócio, primeiro nome do cliente, valor e Pix.
- Segredos só em `.env.local`/Vercel (`.env.example` lista nomes). Textos em português simples; botões grandes.
- Commits direto na `main`, mensagem em português no imperativo.

## Review Focus

1. Pagamento parcial e pagamento maior que a dívida → FIFO risca fiados antigos, sobra vira crédito (saldo negativo) e aparece como "crédito" no caderninho. Teste na Task 3.
2. Nome com homônimos vindo da IA ("Maria" com duas Marias) → rascunho com cliente em aberto e as opções, nunca escolhe sozinho. Teste na Task 8.
3. Token de cobrança adivinhável ou cobrança expirada/paga sendo aberta → token com ≥ 128 bits; expirada mostra aviso sem valor. Teste na Task 5.
4. Cota da IA esgotada / resposta inválida / áudio vazio → erro amigável e sugestão de usar o formulário, sem quebrar a tela. Teste na Task 9.
5. Webhook do WhatsApp repetido pela Meta ou de número não vinculado → processa uma vez; número desconhecido recebe instrução de vínculo. Teste na Task 14.

---

### Task 1: Esqueleto do projeto + dinheiro

**Files:** Create `package.json`, `tsconfig.json`, `.gitignore`, `.env.example`, `next.config.ts`, `src/core/dinheiro.ts`, `src/core/dinheiro.test.ts`; Modify `README.md`.

**Interfaces — Produces:** `formatarReais(centavos: number): string`, `paraCentavos(valor: number | string): number | null`

- [ ] **Step 1:** `package.json` com scripts `dev`/`build`/`start` (next), `test` (Global Constraints), `db:generate`/`db:migrate` (drizzle-kit); deps `next@16.4.3 react@19 react-dom@19 drizzle-orm pg next-auth@beta @auth/drizzle-adapter qrcode web-push`; devDeps `typescript @types/node @types/react @types/react-dom @types/pg @types/qrcode @types/web-push drizzle-kit`. `.env.example`: `DATABASE_URL`, `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `GROQ_API_KEY`, `GEMINI_API_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `PUBLIC_BASE_URL`, `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`.
- [ ] **Step 2: Teste falhando:** `formatarReais(3000) → "R$ 30,00"`, `125050 → "R$ 1.250,50"`, `5 → "R$ 0,05"` (normalizar ` `); `paraCentavos(30) → 3000`, `12.5 → 1250`, `"1.250,50" → 125050`, `"R$ 50" → 5000`, `"50,5" → 5050`, `"0" → null`, `-5 → null`, `"abc" → null`, `0.1+0.2 → 30`.
- [ ] **Step 3–5:** FAIL → implementar (`Intl.NumberFormat` pt-BR BRL; string sem `R$`/espaços, `.` milhar, `,`→`.`; `Math.round(x*100)`) → PASS. **Commit** "Cria esqueleto do projeto e utilitários de dinheiro".

### Task 2: Pix copia e cola e telefones

**Files:** Create `src/core/pix.ts`, `src/core/telefone.ts` + testes.

**Interfaces — Produces:** `crc16(payload: string): string`; `gerarPixCopiaECola(p: { chave: string; nome: string; cidade: string; valorCentavos?: number; txid?: string }): string`; `normalizarTelefone(bruto: string): string | null`

- [ ] **Step 1: Testes:** `crc16("123456789") → "29B1"`. Pix começa `"000201"`; contém `"0014br.gov.bcb.pix"` + `"01"+len+chave`; `"52040000"`, `"5303986"`, `"5802BR"`; `valorCentavos:1050` → contém `"540510.50"`; sem valor não tem campo 54; nome `"Padaria São João da Esperança Ltda"` → `"PADARIA SAO JOAO DA ESPER"` (máx 25); cidade máx 15; txid padrão `"62070503***"`; termina com `"6304"+crc16(prefixo até "6304")`. Telefone: `"+55 (83) 9 9999-0000" → "5583999990000"`, `"83999990000" → "5583999990000"`, `"(83) 3333-4444" → "558333334444"`, `"123" → null`.
- [ ] **Step 2–4:** FAIL → implementar (EMV `id+len2+valor`; CRC-16/CCITT-FALSE; sem acento via `normalize("NFD")`) → PASS. **Commit** "Adiciona Pix copia e cola e normalização de telefone".

### Task 3: Tipos, clientes e saldos (FIFO)

**Files:** Create `src/core/tipos.ts`, `src/core/clientes.ts`, `src/core/saldos.ts` + testes.

**Interfaces — Produces (`tipos.ts`):**
```ts
export type TipoLancamento = "venda" | "despesa" | "fiado" | "pagamento";
export type Forma = "dinheiro" | "pix" | "cartao";
export type Cliente = { id: string; nome: string; telefone: string | null; limiteCentavos: number | null };
export type Lancamento = { id: string; tipo: TipoLancamento; valorCentavos: number; clienteId: string | null; forma: Forma | null; descricao: string | null; data: string; criadoEm: Date };
export type LinhaCaderno = { lancamento: Lancamento; quitado: boolean; quitadoEm: string | null };
```
**Produces:** `chaveNome(nome: string): string`; `buscarClientes(nome: string, clientes: Cliente[]): Cliente[]` (igualdade exata da chave vence; senão chave do cliente começa com `chave + " "`); `saldoCliente(clienteId: string, lancs: Lancamento[]): number`; `caderno(clienteId: string, lancs: Lancamento[]): { linhas: LinhaCaderno[]; saldoCentavos: number }`.

- [ ] **Step 1: Testes:** `chaveNome("  Zé  da Silva ") → "ze da silva"`. Clientes `Maria do Bar`, `Maria Silva`, `João`: `buscarClientes("maria")` → 2; `"Maria Silva"` → só ela; `"joao"` → João; `"Pedro"` → []. Saldo: fiado 5000 + fiado 2000 − pagamento 3000 → 4000; pagamento 6000 sobre 5000 → −1000. `caderno`: fiados 2500 (01/11) e 4500 (21/11), pagamento 2500 (09/11) → 1º fiado `quitado: true, quitadoEm: "2026-11-09"`, 2º `false`; pagamento parcial de 1000 não quita nenhum; linhas em ordem de data (pagamentos também aparecem como linhas, `quitado: false`).
- [ ] **Step 2–4:** FAIL → implementar → PASS. **Commit** "Resolve clientes por nome e calcula saldo e caderninho com FIFO".

### Task 4: Promessas e "Cobrar hoje"

**Files:** Create `src/core/datas.ts`, `src/core/promessas.ts`, `src/core/cobrar-hoje.ts` + testes.

**Interfaces — Produces:**
```ts
export function hojeSP(agora: Date): string;               // "AAAA-MM-DD"
export function diasEntre(de: string, ate: string): number;
export type Promessa = { id: string; clienteId: string; dataPrometida: string; status: "aberta" | "cumprida" | "quebrada" };
export function atualizarPromessas(ps: Promessa[], saldos: Map<string, number>, hoje: string): Promessa[];
export type MotivoCobranca = "prometeu_hoje" | "promessa_vencida" | "parado" | "acima_limite";
export function cobrarHoje(p: { clientes: Cliente[]; lancs: Lancamento[]; promessas: Promessa[]; hoje: string; diasParado?: number }): { cliente: Cliente; saldoCentavos: number; motivos: MotivoCobranca[] }[];
```
- [ ] **Step 1: Testes:** `hojeSP(new Date("2026-11-27T02:00:00Z")) → "2026-11-26"`; `diasEntre("2026-11-01","2026-11-16") → 15`. Promessa aberta com saldo 0 → `cumprida`; data < hoje com saldo > 0 → `quebrada`; data ≥ hoje com saldo > 0 → continua `aberta`. `cobrarHoje`: promessa aberta para hoje → `prometeu_hoje`; promessa quebrada ainda com saldo → `promessa_vencida`; fiado não quitado mais antigo com ≥ 15 dias (padrão) e sem pagamento nos últimos 15 dias → `parado`; saldo > limite → `acima_limite`; saldo ≤ 0 nunca aparece; ordenação: `prometeu_hoje` primeiro, depois maior saldo.
- [ ] **Step 2–4:** FAIL → implementar → PASS. **Commit** "Adiciona promessas de pagamento e lista Cobrar hoje".

### Task 5: Cobrança — mensagem, link e token

**Files:** Create `src/core/cobranca.ts` + teste.

**Interfaces — Consumes:** `formatarReais`. **Produces:**
```ts
export type Tom = "gentil" | "firme";
export function mensagemCobranca(p: { primeiroNome: string; negocio: string; valorCentavos: number; tom: Tom; linkPagina: string }): string;
export function linkWhatsApp(texto: string, telefone?: string | null): string;
export function gerarToken(): string;                       // base64url de 16+ bytes de node:crypto
export function cobrancaAtiva(c: { criadaEm: Date; confirmadaEm: Date | null }, agora: Date): boolean; // false se confirmada ou > 30 dias
export function primeiroNome(nome: string): string;
```
- [ ] **Step 1: Testes:** mensagem gentil contém o primeiro nome, `"R$ 50,00"`, o negócio e o link, e não contém "atrasad"; firme contém "em aberto" e o link. `linkWhatsApp(t, "5583999990000")` começa com `"https://wa.me/5583999990000?text="` e `decodeURIComponent` devolve `t`; sem telefone começa com `"https://wa.me/?text="`. `gerarToken()` tem ≥ 22 chars `[A-Za-z0-9_-]` e 1000 chamadas não repetem. `cobrancaAtiva`: 29 dias → true; 31 dias → false; confirmada → false. `primeiroNome("  maria souza ") → "Maria"`.
- [ ] **Step 2–4:** FAIL → implementar → PASS. **Commit** "Gera mensagens e links de cobrança".

### Task 6: Estatísticas

**Files:** Create `src/core/estatisticas.ts` + teste.

**Interfaces — Produces:**
```ts
export type Periodo = "hoje" | "semana" | "mes";
export function inicioPeriodo(periodo: Periodo, hoje: string): string;   // semana começa segunda
export function caixa(lancs: Lancamento[], desde: string): { vendas: number; despesas: number; recebidoFiado: number; saldo: number };
export function aReceber(clientes: Cliente[], lancs: Lancamento[], hoje: string, diasAtraso?: number): { totalCentavos: number; atrasadoCentavos: number };
export function recuperadoNoPeriodo(lancs: Lancamento[], desde: string): number;
export function tempoMedioAtePagar(lancs: Lancamento[]): number | null;  // dias, média dos fiados quitados (FIFO)
export function promessasResumo(ps: Promessa[]): { cumpridas: number; quebradas: number; abertas: number };
export type EventosCobranca = { enviadaEm: Date | null; abertaEm: Date | null; pixCopiadoEm: Date | null; jaPagueiEm: Date | null; confirmadaEm: Date | null };
export function funilCobrancas(cs: EventosCobranca[]): { enviadas: number; abertas: number; pixCopiado: number; pagas: number };
```
- [ ] **Step 1: Testes:** `inicioPeriodo("semana","2026-11-27")` (sexta) → `"2026-11-23"`; `"mes"` → `"2026-11-01"`. `caixa`: vendas/despesas só dos tipos venda/despesa; pagamentos em `recebidoFiado`; `saldo = vendas + recebidoFiado − despesas`. `aReceber` soma saldos > 0; atrasado = valor ainda aberto dos fiados não quitados com ≥ 15 dias. Fiado 01/11 quitado 09/11 e fiado 10/11 quitado 20/11 → tempo médio 9 (8 e 10). Funil conta cada etapa (pagas = confirmadas).
- [ ] **Step 2–4:** FAIL → implementar (reusar `caderno` da Task 3) → PASS. **Commit** "Calcula estatísticas de caixa, fiado e cobranças".

### Task 7: DAS

**Files:** Create `src/core/das.ts` + teste.

**Interfaces — Produces:** `gerarIcsDas(ano: number): string`; `avisoDas(hoje: string): { venceEm: string; dias: number } | null`

- [ ] **Step 1: Testes:** ICS com `BEGIN:VCALENDAR`, `VERSION:2.0`, `PRODID`, 12 `VEVENT` com `DTSTART;VALUE=DATE:<ano><mm>20`, `SUMMARY:Pagar DAS do MEI`, `VALARM` `TRIGGER:-P2D`, `UID` únicos, linhas com `\r\n`. `avisoDas("2026-11-15") → { venceEm: "2026-11-20", dias: 5 }`; `"2026-11-20" → dias 0`; `"2026-11-14"` e `"2026-11-21"` → `null`.
- [ ] **Step 2–4:** FAIL → implementar → PASS. **Commit** "Gera calendário e aviso do DAS".

### Task 8: Anotação — rascunho da IA e validação do formulário

**Files:** Create `src/core/anotacao.ts` + teste.

**Interfaces — Consumes:** `paraCentavos`, `buscarClientes`, `normalizarTelefone`, `hojeSP`. **Produces:**
```ts
export type Anotacao = { tipo: TipoLancamento; valorCentavos: number; clienteId: string | null; clienteNovo: { nome: string; telefone: string | null } | null; forma: Forma | null; descricao: string | null; data: string; prometeuPara: string | null };
export type Rascunho = { tipo: TipoLancamento | null; valorCentavos: number | null; clienteNome: string | null; opcoesCliente: Cliente[]; clienteId: string | null; forma: Forma | null; descricao: string | null; prometeuPara: string | null; avisos: string[] };
export function rascunhoDaIA(bruto: unknown, clientes: Cliente[], hoje: string): Rascunho;
export function validarAnotacao(form: Record<string, string | null | undefined>, clientes: Cliente[], hoje: string): { ok: true; anotacao: Anotacao } | { ok: false; erros: Record<string, string> };
export function avisoLimite(a: Anotacao, clientes: Cliente[], saldoAtual: number): string | null;
export function resumoRascunho(r: Rascunho): string;   // texto curto para o WhatsApp (Task 14)
```
- [ ] **Step 1: Testes:** `rascunhoDaIA({tipo:"fiado", cliente:"maria", valor:50, quando:"sexta"}, [MariaBar, MariaSilva], "2026-11-27")` → `clienteId: null`, `opcoesCliente.length === 2`, `valorCentavos: 5000`, `prometeuPara: "2026-12-04"`; `cliente:"joao"` com João → `clienteId` dele; tipo desconhecido → `tipo: null`; `null`/string → rascunho vazio com aviso. `quando` aceita `"AAAA-MM-DD"`, `"hoje"`, `"amanha"`, dia da semana (próxima ocorrência, nunca hoje) e `"dia 10"` (próximo dia 10). `validarAnotacao`: fiado sem cliente → erro `cliente`; valor `"0"` → erro `valor`; fiado com nome novo e telefone `"(83) 99999-0000"` → `clienteNovo` com `"5583999990000"`; venda sem cliente → ok; data padrão = hoje. `avisoLimite`: limite 10000, saldo 8000, fiado 3000 → texto com `"R$ 100,00"`. `resumoRascunho` com cliente ambíguo lista os nomes e pede para escolher no app.
- [ ] **Step 2–4:** FAIL → implementar → PASS. **Commit** "Valida anotações e monta rascunho a partir da IA".

### Task 9: Adaptador de IA (Groq, reserva Gemini)

**Files:** Create `src/adapters/ia.ts` + teste `src/adapters/ia.test.ts`.

**Interfaces — Produces:**
```ts
export function transcrever(audio: Blob, cfg: { groqKey: string }, f?: typeof fetch): Promise<{ ok: true; texto: string } | { ok: false; motivo: "cota" | "vazio" | "rede" }>;
export function interpretar(texto: string, hoje: string, cfg: { groqKey: string; geminiKey?: string }, f?: typeof fetch): Promise<{ ok: true; bruto: unknown } | { ok: false; motivo: "cota" | "invalido" | "vazio" | "rede" }>;
```
- Transcrição: `POST https://api.groq.com/openai/v1/audio/transcriptions` (multipart: `file`, `model=whisper-large-v3-turbo`, `language=pt`). Interpretação: `POST https://api.groq.com/openai/v1/chat/completions` com `response_format: {type:"json_object"}`, `temperature: 0`; prompt pede `{tipo, cliente, valor (reais), descricao, forma, quando}` e diz para nunca inventar valor. HTTP 429 → tenta Gemini Flash-Lite se `geminiKey`; senão `motivo: "cota"`.
- [ ] **Step 1: Testes** com `fetch` falso: URL, header `Authorization: Bearer`, corpo; texto vazio → `vazio` sem chamar a rede; transcrição vazia → `vazio`; JSON inválido no conteúdo → `invalido`; 429 sem Gemini → `cota`; exceção de rede → `rede`.
- [ ] **Step 2–4:** FAIL → implementar → PASS. **Commit** "Adiciona transcrição e interpretação com Groq".

### Task 10: Banco, repositório e login

**Files:** Create `drizzle.config.ts`, `src/db/schema.ts`, `src/db/index.ts`, `src/adapters/repositorio.ts`, `src/auth.ts`, `src/app/api/auth/[...nextauth]/route.ts`, `src/middleware.ts`, `src/app/bem-vindo/page.tsx`.

**Interfaces — Produces:** tabelas do spec; `obterComerciante(usuarioId)`, `listarClientes`, `criarCliente`, `atualizarCliente`, `apagarCliente`, `listarLancamentos(comercianteId)`, `salvarAnotacao(comercianteId, a: Anotacao, origem)` (transação: cliente novo + lançamento + promessa), `listarPromessas`, `salvarPromessas`, `criarCobranca`, `obterCobrancaPorToken`, `registrarEventoCobranca(token, evento)`, `listarCobrancas`.

- [ ] **Step 1:** Schema com `uuid().defaultRandom()`, `check` de valor > 0, únicos (`comerciantes.usuario_id`, `comerciantes.whatsapp`, `cobrancas.token`, `mensagens_whatsapp.wa_message_id`), índice `lancamentos(comerciante_id, data)`; apagar cliente em cascata.
- [ ] **Step 2:** Auth.js com Google e adaptador Drizzle; middleware protege tudo exceto `/`, `/c/*`, `/api/whatsapp`, `/api/auth/*`, `/das.ics`, estáticos. Primeiro login sem comerciante → `/bem-vindo` (nome do negócio, cidade, chave Pix opcional, aceite do termo do piloto).
- [ ] **Step 3: Verificação (PC do Allan, após `npm install`):** `npm test` PASS, `npx tsc --noEmit` sem erros, `npm run db:generate && npm run db:migrate` cria as tabelas. **Commit** "Conecta banco Neon e login com Google".

### Task 11: Telas do MEI

**Files:** Create `src/app/(app)/layout.tsx` (barra inferior: Início, Anotar, Clientes, Números), `src/app/(app)/inicio/page.tsx`, `src/app/(app)/anotar/page.tsx` + `confere.tsx` + `gravador.tsx`, `src/app/(app)/clientes/page.tsx`, `src/app/(app)/clientes/[id]/page.tsx`, `src/app/(app)/numeros/page.tsx`, `src/app/(app)/ajustes/page.tsx`, `src/app/api/interpretar/route.ts`, `src/app/acoes.ts`, `src/app/globals.css`, `src/app/page.tsx` (apresentação + entrar).

- [ ] **Step 1: Início:** aviso do DAS (quando `avisoDas`), card "Cobrar hoje" (`cobrarHoje`, motivos em texto), caixa de hoje, atalho "Anotar".
- [ ] **Step 2: Anotar:** abas Falar/Escrever/Preencher. Falar: `MediaRecorder` → `/api/interpretar` (multipart) → `transcrever` + `interpretar` → `rascunhoDaIA`. Escrever: textarea → mesma rota. Ambos abrem o "Confere?" (formulário preenchido, opções de cliente quando ambíguo, avisos e `avisoLimite`). Preencher: o mesmo formulário vazio, autocomplete de clientes, "Escolher da agenda" só se `navigator.contacts` existir. Salvar → `validarAnotacao` no servidor → `salvarAnotacao`. Erro da IA → "Não consegui entender agora. Quer preencher?" com o texto em descrição. `?rascunho=<id>` abre um rascunho salvo (Task 14).
- [ ] **Step 3: Clientes:** lista com saldo (devedores primeiro, busca). Cliente: caderninho (`caderno`, quitados riscados, crédito quando saldo < 0), promessa aberta, histórico de cobranças, botões "Cobrar", "Registrar pagamento", "Nova promessa", editar (telefone, limite), apagar (confirmação).
- [ ] **Step 4: Cobrar (folha no cliente):** tom, pré-visualização, "Enviar pelo WhatsApp" (cria cobrança, marca `enviada_em`, abre `linkWhatsApp`), "Compartilhar" (Web Share API quando existir).
- [ ] **Step 5: Números:** seletor hoje/semana/mês; cards de `caixa`, `aReceber`, `recuperadoNoPeriodo`, `tempoMedioAtePagar`, `promessasResumo`, `funilCobrancas`; barras de vendas por dia em SVG próprio.
- [ ] **Step 6: Ajustes:** nome, cidade, chave Pix, baixar `.ics` do DAS, ativar notificações, ligar WhatsApp (Task 14), sair.
- [ ] **Step 7: Verificação no PC:** `npm run dev`; login → bem-vindo → fiado pelo formulário → aparece no cliente → pagamento parcial → promessa aparece em "Cobrar hoje". **Commit** "Cria telas de início, anotação, clientes, números e ajustes".

### Task 12: Página de cobrança, avisos e recibo

**Files:** Create `src/app/c/[token]/page.tsx` + `acoes-cliente.tsx`, `src/app/api/cobranca/[token]/evento/route.ts`, `src/adapters/push.ts`, `src/app/api/push/route.ts`, `public/sw.js`, `src/app/(app)/clientes/[id]/recibo.tsx`, `src/app/das.ics/route.ts`.

- [ ] **Step 1: `/c/<token>`:** inativa → "Esta cobrança não está mais ativa"; ativa → negócio, `primeiroNome`, saldo atual do cliente, QR (`qrcode` → data URL) e copia e cola com valor; registra `aberta_em` na primeira visita; copiar → `pix_copiado`; "Já paguei" → `ja_paguei` + push ao MEI. `robots: noindex`.
- [ ] **Step 2: Push:** `web-push` com VAPID; inscrição em `push_inscricoes`; 404/410 apaga a inscrição.
- [ ] **Step 3: Confirmar pagamento:** banner no cliente "Maria disse que pagou R$ 82" → "Confirmar" cria `pagamento` (pix), marca `confirmada_em`, atualiza promessas.
- [ ] **Step 4: Recibo:** canvas 1080×1350 com negócio, cliente, valor pago, data, saldo restante; compartilhar (Web Share com arquivo) ou baixar.
- [ ] **Step 5: `das.ics`:** `text/calendar; charset=utf-8`, `attachment; filename="das-mei-<ano>.ics"`.
- [ ] **Step 6:** verificar no PC com dois navegadores (MEI e cliente). **Commit** "Adiciona página de cobrança, avisos e recibo".

### Task 13: PWA e deploy

**Files:** Create `src/app/manifest.ts`, ícones em `public/icons/`, registro do `sw.js`; Modify `README.md`.

- [ ] **Step 1:** manifest (`name: "Copiloto do MEI"`, `display: "standalone"`, `start_url: "/inicio"`, ícones 192/512 e maskable).
- [ ] **Step 2:** README: Google OAuth (redirect `/api/auth/callback/google`), chave Groq, Neon, `npx web-push generate-vapid-keys`, variáveis na Vercel, `db:migrate`.
- [ ] **Step 3:** Deploy na Vercel; roteiro no celular: instalar, anotar por voz/texto/formulário, cobrar, abrir a página como cliente em outro aparelho, "Já paguei", confirmar, recibo, números. **Commit** "Torna o app instalável e documenta o deploy".

### Task 14: WhatsApp como canal de anotação

**Files:** Create `src/adapters/whatsapp.ts` + `whatsapp.test.ts`, `src/app/api/whatsapp/route.ts`; Modify `ajustes/page.tsx`.

**Interfaces — Produces:**
```ts
export type WaCfg = { token: string; phoneNumberId: string };
export type MensagemRecebida =
  | { tipo: "texto"; id: string; de: string; texto: string }
  | { tipo: "audio"; id: string; de: string; mediaId: string }
  | { tipo: "botao"; id: string; de: string; botaoId: string }
  | { tipo: "outro"; id: string; de: string };
export function extrairMensagens(payload: unknown): MensagemRecebida[];
export function assinaturaValida(corpo: string, cabecalho: string | null, appSecret: string): boolean;
export function enviarTexto(para: string, texto: string, cfg: WaCfg, f?: typeof fetch): Promise<void>;
export function enviarBotoes(para: string, texto: string, botoes: { id: string; titulo: string }[], cfg: WaCfg, f?: typeof fetch): Promise<void>; // interactive "button", máx 3, título ≤ 20
export function baixarMidia(mediaId: string, token: string, f?: typeof fetch): Promise<Blob>;
```
- Graph API `https://graph.facebook.com/v25.0/{phone-number-id}/messages`; mídia em dois passos (`GET /{media-id}` → `url`, `GET url` com Bearer).
- [ ] **Step 1: Testes:** payloads de texto, áudio, `interactive.button_reply`, status sem `messages` (→ `[]`), malformado (→ `[]`); assinatura HMAC-SHA256 `sha256=<hex>` válida/alterada/ausente; `enviarBotoes` monta o JSON interativo e corta títulos em 20 chars.
- [ ] **Step 2: Vínculo:** em Ajustes, "Ligar meu WhatsApp" gera código de 6 dígitos (10 min) e link `wa.me/<numero-do-copiloto>?text=VINCULAR <código>`; o webhook, ao receber `VINCULAR <código>` válido, grava `comerciantes.whatsapp`.
- [ ] **Step 3: Webhook:** `GET` verifica `hub.verify_token`; `POST` valida assinatura (401), ignora `wa_message_id` repetido, número não vinculado → instrução de vínculo; texto/áudio → `transcrever`/`interpretar` → `rascunhoDaIA` → salva em `rascunhos` → `enviarBotoes(resumoRascunho, [Salvar, Editar no app])`; Salvar com rascunho completo → `validarAnotacao` + `salvarAnotacao` + confirmação com saldo; incompleto ou "Editar no app" → link `PUBLIC_BASE_URL/anotar?rascunho=<id>`. Sempre 200 à Meta; `runtime = "nodejs"`, `maxDuration = 30`.
- [ ] **Step 4:** Webhook na Meta (`/api/whatsapp`, campo `messages`), teste com o número de teste. **Commit** "Liga o WhatsApp como canal de anotação".
