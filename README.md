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
