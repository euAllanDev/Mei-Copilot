# Copiloto do MEI — Design

Data: 2026-11-27 · Autor: Jorge Allan (IFPB, Esperança-PB) · Fonte: "Copiloto do MEI — visão do projeto" (PDF)

## Intenção

Um assistente no WhatsApp para o MEI que hoje controla tudo de cabeça ou no caderno. Ele manda um áudio ("vendi 30 reais de bolo", "a Maria levou 50 fiado") e o Copiloto anota no caixa, controla o fiado, gera a cobrança com Pix copia e cola e lembra do DAS. O objetivo imediato é uma demo funcional e um teste real com 10–20 MEIs para o Sebrae Supernova (3ª temporada, 2026): o pitch precisa mostrar o produto funcionando e dados de validação.

## Objetivos

- Registrar venda, despesa, fiado e pagamento de fiado por texto ou áudio, em português do dia a dia.
- Responder "quanto vendi hoje/na semana/no mês" e "quem me deve".
- Gerar cobrança: link `wa.me` com mensagem pronta + Pix copia e cola (BR Code) com o valor devido, enviada pelo próprio WhatsApp do MEI.
- Lembrar do DAS (vence dia 20) sem mensagem paga: aviso "de carona" nas respostas e arquivo de calendário `.ics`.
- Custo zero para rodar a demo e o piloto.

## Não-objetivos (agora)

- Emitir DAS, nota fiscal ou fazer a DASN-SIMEI pelo usuário (só lembrar e orientar).
- Painel web completo para o MEI (só uma página simples do projeto).
- Mensagens iniciadas pelo sistema (templates pagos da Meta).
- Multiusuário por negócio, estoque, integração bancária.

## Anti-objetivos (seria fracasso mesmo funcionando)

- Gravar um valor ou cliente "chutado" pela IA sem confirmação quando há ambiguidade.
- Mandar mensagem ao cliente final em nome do MEI sem ele apertar enviar.
- Usar bibliotecas não oficiais de WhatsApp (risco de banimento do número).
- Qualquer custo recorrente obrigatório.

## Restrições

- WhatsApp Cloud API oficial (Meta), número de teste; respostas dentro da janela de 24h (gratuitas).
- Hospedagem Vercel Hobby (uso não comercial: ok para piloto), banco Neon free (Postgres), IA Gemini API free tier (transcrição de áudio + extração). Free tier pode usar dados para treino: avisar no termo do piloto.
- LGPD: o MEI é dono dos dados dos clientes dele; telefone do cliente é opcional; não guardar o áudio, só o texto transcrito.
- Toda regra de negócio crítica (valores, saldo, Pix, datas) é código determinístico testado; a IA só interpreta a frase.

## Abordagens consideradas

1. **IA decide tudo (agente com ferramentas)** — flexível, mas imprevisível, difícil de testar e pode gravar errado. Descartada.
2. **IA extrai intenção em JSON, código valida e executa** — a IA devolve `{tipo, cliente, valor}`; o código valida, resolve cliente, pergunta quando ambíguo e grava. Testável e confiável. **Escolhida.**
3. **Regras/regex sem IA** — zero custo de IA, mas não entende áudio nem fala natural. Descartada (áudio é o diferencial).

## Arquitetura

```
WhatsApp (MEI) → Meta Cloud API → POST /api/whatsapp (Next.js na Vercel)
  → valida assinatura (X-Hub-Signature-256) e idempotência (id da mensagem)
  → áudio? baixa mídia pela Graph API → Gemini transcreve + extrai intenção
  → texto? Gemini extrai intenção
  → núcleo (src/core) valida intenção, resolve cliente, calcula saldo, monta resposta
  → Postgres (Neon) via Drizzle
  → resposta pela Graph API (texto)
```

- `src/core/`: TypeScript puro, sem dependências, testado com `node --test` (Node 22, `--experimental-strip-types`). Imports com extensão `.ts`, sem `enum`/namespaces/parameter properties.
- `src/adapters/`: WhatsApp (fetch), Gemini (REST via fetch, sem SDK), Postgres (Drizzle + pg).
- `src/app/`: Next.js (rota do webhook, rota `/api/das.ics`, página do projeto).

## Modelo de dados

- `comerciantes`: id, telefone (único, só dígitos), nome, chave_pix, cidade, pendencia (jsonb, conversa em aberto), ultimo_aviso_das (texto `AAAA-MM`), criado_em.
- `clientes`: id, comerciante_id, nome, telefone (opcional), criado_em.
- `lancamentos`: id, comerciante_id, cliente_id (opcional), tipo (`venda`|`despesa`|`fiado`|`pagamento_fiado`), valor_centavos (inteiro > 0), descricao, criado_em.
- `mensagens`: wa_message_id (único), comerciante_id, recebida_em — só idempotência; não guarda conteúdo.

Decisão minha: fiado e pagamento ficam em `lancamentos` com `cliente_id`, e o saldo é derivado (soma de fiados − pagamentos). Evita tabela de saldo que pode divergir.

## Comportamento

- **Primeiro contato:** cria o comerciante e responde boas-vindas com exemplos e o aviso do piloto (dados para teste, IA gratuita).
- **Venda/despesa:** grava e confirma ("Anotado: venda de R$ 30,00 — bolo").
- **Fiado/pagamento:** resolve o cliente pelo nome (sem acento, minúsculas). Um único casamento → usa. Vários → pergunta "Qual Maria? 1) Maria do Bar 2) Maria Silva" e guarda a pendência; a próxima resposta "1"/"2"/nome conclui. Nenhum → cria o cliente. Confirma com o saldo atual do cliente. Pagamento maior que o saldo: grava e avisa que o cliente ficou com crédito.
- **Cobrar:** monta texto com valor devido; se houver chave Pix, gera o BR Code com o valor; envia o link `wa.me/<telefone>?text=` (ou `wa.me/?text=` sem telefone, para o MEI escolher o contato) e, em mensagem separada, o Pix copia e cola. Sem dívida → avisa que o cliente está em dia.
- **Contato compartilhado (vCard):** salva/atualiza o telefone do cliente com aquele nome.
- **Resumo:** vendas, despesas e saldo do período (hoje/semana/mês, fuso America/Sao_Paulo).
- **Fiados:** lista quem deve, maior saldo primeiro, com total.
- **Configurar Pix:** "minha chave pix é ..." grava a chave.
- **Não entendi / valor faltando:** pergunta de novo, nunca grava.
- **DAS de carona:** do dia 15 ao 20, a primeira resposta do mês ganha a linha "Lembrete: o DAS vence dia 20" + link do `.ics`; registra `ultimo_aviso_das`.

## O que fica para quem implementa

Textos exatos das respostas (tom simples, curto, sem jargão), prompt do Gemini, layout da página do projeto, nomes internos não listados no plano.

## Configuração que só o Allan faz

App na Meta for Developers com WhatsApp (número de teste, token, app secret, verify token, webhook apontando para a Vercel), chave gratuita do Gemini (Google AI Studio), projeto Neon (pode reaproveitar a conta free), deploy na Vercel com as variáveis de ambiente, e `npm install` no PC.
