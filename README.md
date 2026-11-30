# Copiloto do MEI

O caderninho do fiado, agora no celular. App (PWA) em que o MEI anota vendas, despesas e fiado **falando, escrevendo ou preenchendo**, vê quem cobrar hoje, manda a cobrança com Pix pelo próprio WhatsApp, acompanha se o cliente abriu e pagou, e vê quanto dinheiro voltou. O WhatsApp também funciona como mais um jeito de anotar. Custo zero no piloto.

Projeto para o Sebrae Supernova 2026 — Jorge Allan (IFPB, Esperança-PB).

- Design: `docs/superpowers/specs/2026-11-27-copiloto-mei-design.md`
- Plano do MVP: `docs/superpowers/plans/2026-11-27-copiloto-mei-mvp.md`

## Rodando

```bash
npm install
cp .env.example .env.local   # preencha as variáveis
npm test                     # testes do núcleo (rodam até sem npm install)
npm run dev
```

## Configuração (uma vez)

Crie `.env.local` a partir de `.env.example`:

| Variável | De onde vem |
|---|---|
| `DATABASE_URL` | Neon → projeto → Connect (string *pooled*). Opcional: `DATABASE_URL_UNPOOLED` para as migrações |
| `AUTH_SECRET` | `npx auth secret` (ou qualquer texto aleatório longo) |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | Google Cloud Console → APIs e serviços → Credenciais → ID do cliente OAuth (Aplicativo da Web). URI de redirecionamento: `http://localhost:3000/api/auth/callback/google` e `https://<seu-app>.vercel.app/api/auth/callback/google` |
| `GROQ_API_KEY` | console.groq.com → API Keys |
| `GEMINI_API_KEY` | opcional, aistudio.google.com (reserva quando a Groq esgota) |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | `npx web-push generate-vapid-keys` |
| `PUBLIC_BASE_URL` | `http://localhost:3000` no PC; a URL da Vercel em produção |
| `WHATSAPP_*` | Meta for Developers → app → WhatsApp → Configuração da API (token, phone number id), Configurações do app → Básico (app secret); `WHATSAPP_VERIFY_TOKEN` é um texto que você inventa |
| `WHATSAPP_NUMERO_PUBLICO` | número do Copiloto, só dígitos (número de teste da Meta) |

Depois:

```bash
npm run db:generate   # gera a migração a partir de src/db/schema.ts
npm run db:migrate    # cria as tabelas no Neon
npm run dev
```

## Deploy (Vercel)

1. Importe o repositório na Vercel e cole as mesmas variáveis (com `PUBLIC_BASE_URL` = URL da Vercel).
2. Adicione a URL de callback da Vercel no OAuth do Google.
3. WhatsApp: Meta → WhatsApp → Configuração → Webhook: URL `https://<seu-app>.vercel.app/api/whatsapp`, token de verificação = `WHATSAPP_VERIFY_TOKEN`, assine o campo `messages`.

## Roteiro de teste

1. Instale no celular (menu do navegador → Adicionar à tela inicial) e entre com Google.
2. Anote por voz ("a Maria levou 37 fiado, paga sexta"), por texto e pelo formulário.
3. No cliente, toque em Cobrar → o WhatsApp abre com a mensagem. Abra o link em outro aparelho, copie o Pix e toque em "Já paguei".
4. Volte ao app: confirme o pagamento e envie o recibo. Veja tudo em Números.
5. Em Ajustes → Ligar meu WhatsApp, envie o código e mande um áudio para o número do Copiloto.
