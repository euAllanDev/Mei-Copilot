# Copiloto do MEI — Design (v2: app próprio)

Data: 2026-11-29 · Autor: Jorge Allan (IFPB, Esperança-PB) · Fonte: "Copiloto do MEI — visão do projeto v2" (PDF)

> v1 (27/11) usava só o WhatsApp Cloud API. Em 29/11 o app próprio (PWA) virou o produto principal, porque permite estatísticas e cobrança acompanhada. O WhatsApp entra como **mais uma forma de anotar** (número de teste já configurado na Meta), ligado depois da base do app e sobre o mesmo núcleo.

## Intenção

Um app no celular que funciona como o caderninho do fiado do MEI. Ele anota falando, escrevendo uma frase ou preenchendo campos; o Copiloto organiza caixa e fiado, diz quem cobrar hoje, gera a cobrança com Pix pronto que o MEI manda pelo próprio WhatsApp, acompanha se o cliente abriu e pagou, e mostra quanto dinheiro voltou. Objetivo imediato: demo funcional e piloto com 10–20 MEIs para o Sebrae Supernova (3ª temporada, 2026), com números reais de fiado recuperado no pitch.

## Objetivos

- Anotar venda, despesa, fiado e pagamento de três jeitos: **falar** (áudio), **escrever** (texto livre) ou **preencher** (formulário com tipo, cliente, WhatsApp opcional, valor, descrição, forma de pagamento, data prometida).
- Áudio e texto passam pela IA, que devolve um rascunho do formulário; **nada é salvo sem o MEI confirmar** na tela "Confere?".
- Caderninho por cliente: lançamentos em ordem, pagos riscados, saldo, limite de fiado, promessas, histórico de cobranças.
- Tela "Cobrar hoje": promessas que vencem hoje (ou vencidas), clientes com dívida parada há ≥ 15 dias, clientes acima do limite.
- Cobrança: o MEI escolhe o tom (gentil/firme); o app abre `wa.me` com o texto pronto e um link para a página pública de cobrança (valor, QR Code e Pix copia e cola, botão "Já paguei"). O app registra abertura, Pix copiado e "Já paguei", e notifica o MEI (Web Push), que confirma o pagamento com um toque.
- Recibo em imagem após confirmar pagamento.
- Estatísticas: a receber (e atrasado), recuperado no mês, tempo médio até pagar, promessas cumpridas/quebradas, funil das cobranças (enviadas → abertas → Pix copiado → pagas), caixa por dia/semana/mês.
- DAS: aviso na tela inicial do dia 15 ao 20, evento mensal no calendário (`.ics`) e notificação opcional.
- **Canal WhatsApp:** o MEI manda áudio ou texto ao número do Copiloto; a anotação chega como rascunho, o Copiloto responde com o resumo e botões "Salvar"/"Editar no app" (mensagem interativa de botões, dentro da janela de 24h). "Salvar" grava; "Editar no app" abre o "Confere?" no PWA. O número do WhatsApp do MEI fica vinculado à conta no app (código de 6 dígitos gerado no app e enviado pelo WhatsApp).
- Custo zero para demo e piloto.

## Não-objetivos (agora)

- Enviar mensagem ao cliente sem o MEI apertar enviar; SMS ou WhatsApp pago.
- Baixa automática do Pix (exige banco/intermediário com taxa).
- Emitir DAS, nota ou declaração; app nativo nas lojas; multiusuário por negócio; estoque.

## Anti-objetivos

- Gravar valor ou cliente interpretado pela IA sem confirmação.
- Página de cobrança que exponha o cliente (sobrenome, telefone, histórico) ou seja adivinhável.
- Qualquer custo recorrente obrigatório.

## Restrições

- Next.js na Vercel Hobby (não comercial: ok para piloto), Neon free (Postgres), login com Google (Auth.js), IA na Groq free (Whisper `whisper-large-v3-turbo` para áudio; modelo de texto da Groq para extrair), Gemini Flash-Lite como reserva. O formulário não depende de IA.
- LGPD: o MEI é dono dos dados dos clientes; telefone opcional; apagar cliente apaga seus lançamentos; o áudio não é guardado. Termo do piloto avisa que o texto da anotação passa por IA gratuita.
- Regra de negócio crítica (centavos, saldos, Pix, datas, estatísticas) é código determinístico testado; a IA só preenche rascunho.

## Abordagens consideradas

1. **Só WhatsApp Cloud API** — sem app para instalar, mas a interface fica limitada a texto e não há estatísticas visuais nem página de cobrança própria. Vira canal de entrada do app.
2. **Bot no Telegram** — setup fácil, mas pouco usado pelo MEI brasileiro. Descartado.
3. **App próprio (PWA) + WhatsApp como entrada** — interface rica (formulário, caderninho, gráficos), cobrança acompanhada por página própria, e o MEI ainda pode anotar pelo WhatsApp que já usa. **Escolhido.**

## Arquitetura

```
PWA (Next.js) ── áudio/texto ──> /api/interpretar ──> Groq (Whisper + LLM) ──> rascunho ──> "Confere?"
      │                                                                                    │
      └── formulário ─────────────────────────────────────────────────────────────────────┘
                                         │ salvar (server action)
                                         ▼
                              núcleo src/core (puro, testado) ──> Postgres (Neon, Drizzle)

WhatsApp do MEI ──> Meta Cloud API v25.0 ──> /api/whatsapp (webhook, assinatura) ──> mesmo /interpretar ──> rascunho + botões

Cliente final: /c/<token> (página pública) ──> eventos (aberta, pix_copiado, ja_paguei) ──> Web Push ao MEI
```

- `src/core/`: TypeScript puro, sem dependências, testado com `node --test` (Node 22, `--experimental-strip-types`).
- `src/adapters/`: Groq/Gemini (fetch), WhatsApp Cloud API (fetch), Postgres (Drizzle + pg), Web Push.
- `src/app/`: telas e rotas Next.js.

## Modelo de dados

- `comerciantes`: id, usuario_id (Auth.js), nome_negocio, chave_pix, cidade, whatsapp (dígitos, opcional, único), criado_em.
- `rascunhos`: id, comerciante_id, dados (jsonb da anotação), origem, criado_em — anotações vindas do WhatsApp aguardando "Salvar".
- `vinculos_whatsapp`: comerciante_id, codigo (6 dígitos), expira_em.
- `mensagens_whatsapp`: wa_message_id (único), recebida_em — idempotência.
- `clientes`: id, comerciante_id, nome, telefone (opcional, dígitos `55DDD…`), limite_centavos (opcional), criado_em.
- `lancamentos`: id, comerciante_id, cliente_id (opcional), tipo (`venda`|`despesa`|`fiado`|`pagamento`), valor_centavos (> 0), forma (`dinheiro`|`pix`|`cartao`|null), descricao, origem (`voz`|`texto`|`formulario`), data (dia), criado_em.
- `promessas`: id, cliente_id, data_prometida, status (`aberta`|`cumprida`|`quebrada`), criado_em, resolvida_em.
- `cobrancas`: id, cliente_id, token (aleatório, 22+ chars), valor_centavos, tom, enviada_em, aberta_em, pix_copiado_em, ja_paguei_em, confirmada_em, expira_em.
- `push_inscricoes`: id, comerciante_id, endpoint, chaves.
- Tabelas do Auth.js.

Decisões minhas: saldo derivado (fiados − pagamentos), sem tabela de saldo. Pagamento quita os fiados mais antigos primeiro (FIFO) para riscar linhas no caderninho e calcular "tempo até pagar". Uma promessa aberta vira `cumprida` quando o saldo zera até a data, `quebrada` quando a data passa com saldo > 0.

## Comportamento-chave

- **Cliente por nome:** autocomplete com os clientes existentes; ao salvar com nome novo, cria. Na IA, nome que casa com vários clientes deixa o campo cliente em aberto no "Confere?" com as opções sugeridas.
- **Contato do celular:** onde o navegador suporta (Contact Picker API, Android Chrome), botão "escolher da agenda" preenche nome e telefone; senão, digitação.
- **Limite:** ao anotar fiado que passa do limite, aviso no "Confere?" (não bloqueia).
- **Cobrança sem telefone:** `wa.me/?text=` para o MEI escolher o contato; botão de compartilhar (Web Share API) como alternativa.
- **Página `/c/<token>`:** mostra nome do negócio, primeiro nome do cliente, valor em aberto atual, QR + copia e cola (Pix com valor), "Já paguei". Expira 30 dias após criada ou após confirmação; expirada mostra "Esta cobrança não está mais ativa".
- **Recibo:** imagem PNG gerada no navegador (canvas) com negócio, cliente, valor, data e saldo restante; compartilhável.

## O que fica para quem implementa

Textos exatos, prompt da IA, visual (seguir design simples, alto contraste, botões grandes), escolha do modelo de texto da Groq (o mais capaz no free tier com saída JSON), detalhes do service worker.

## Configuração que só o Allan faz

Projeto no Google Cloud com OAuth (login Google), chave grátis da Groq (console.groq.com), projeto Neon, deploy na Vercel com variáveis, `npm install` no PC. Na Meta (já feito em 29/11): app com WhatsApp, número de teste e destinatário cadastrados; falta App Secret, token permanente (usuário do sistema) e webhook apontando para `/api/whatsapp` com o campo `messages`.
