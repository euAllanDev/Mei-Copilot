// Acesso ao banco. Toda função recebe o comercianteId e só enxerga os dados dele.
import { and, asc, desc, eq, gt, inArray, isNull } from "drizzle-orm";
import { gerarDemo } from "@/core/demo.ts";
import { db } from "@/db";
import * as t from "@/db/schema";
import type { Anotacao } from "@/core/anotacao.ts";
import { gerarToken } from "@/core/cobranca.ts";
import type { Tom } from "@/core/cobranca.ts";
import { atualizarPromessas, type Promessa } from "@/core/promessas.ts";
import { saldoCliente } from "@/core/saldos.ts";
import type { Cliente, Lancamento } from "@/core/tipos.ts";

export type Comerciante = typeof t.comerciantes.$inferSelect;
export type Cobranca = typeof t.cobrancas.$inferSelect;
export type Origem = "voz" | "texto" | "formulario" | "whatsapp";

const paraCliente = (r: typeof t.clientes.$inferSelect): Cliente => ({
  id: r.id, nome: r.nome, telefone: r.telefone, limiteCentavos: r.limiteCentavos,
});

const paraLancamento = (r: typeof t.lancamentos.$inferSelect): Lancamento => ({
  id: r.id, tipo: r.tipo, valorCentavos: r.valorCentavos, clienteId: r.clienteId, forma: r.forma,
  descricao: r.descricao, data: r.data, criadoEm: r.criadoEm,
});

// ── Comerciante ──────────────────────────────────────────────────────────
export async function obterComerciante(usuarioId: string): Promise<Comerciante | null> {
  const [c] = await db.select().from(t.comerciantes).where(eq(t.comerciantes.usuarioId, usuarioId));
  return c ?? null;
}

export async function obterComerciantePorWhatsapp(numero: string): Promise<Comerciante | null> {
  const [c] = await db.select().from(t.comerciantes).where(eq(t.comerciantes.whatsapp, numero));
  return c ?? null;
}

export async function criarComerciante(usuarioId: string, d: { nomeNegocio: string; cidade: string; chavePix: string | null }) {
  const [c] = await db.insert(t.comerciantes).values({ usuarioId, ...d, aceitouTermoEm: new Date() }).returning();
  return c;
}

export async function atualizarComerciante(id: string, d: Partial<Pick<Comerciante, "nomeNegocio" | "cidade" | "chavePix" | "whatsapp">>) {
  await db.update(t.comerciantes).set(d).where(eq(t.comerciantes.id, id));
}

// ── Clientes ─────────────────────────────────────────────────────────────
export async function listarClientes(comercianteId: string): Promise<Cliente[]> {
  const rs = await db.select().from(t.clientes).where(eq(t.clientes.comercianteId, comercianteId)).orderBy(asc(t.clientes.nome));
  return rs.map(paraCliente);
}

export async function obterCliente(comercianteId: string, id: string): Promise<Cliente | null> {
  const [r] = await db.select().from(t.clientes).where(and(eq(t.clientes.id, id), eq(t.clientes.comercianteId, comercianteId)));
  return r ? paraCliente(r) : null;
}

export async function atualizarCliente(comercianteId: string, id: string, d: { nome?: string; telefone?: string | null; limiteCentavos?: number | null }) {
  await db.update(t.clientes).set(d).where(and(eq(t.clientes.id, id), eq(t.clientes.comercianteId, comercianteId)));
}

export async function apagarCliente(comercianteId: string, id: string) {
  await db.delete(t.clientes).where(and(eq(t.clientes.id, id), eq(t.clientes.comercianteId, comercianteId)));
}

// ── Lançamentos ──────────────────────────────────────────────────────────
export async function listarLancamentos(comercianteId: string): Promise<Lancamento[]> {
  const rs = await db.select().from(t.lancamentos).where(eq(t.lancamentos.comercianteId, comercianteId))
    .orderBy(asc(t.lancamentos.data), asc(t.lancamentos.criadoEm));
  return rs.map(paraLancamento);
}

/** Salva a anotação já validada: cria o cliente novo, o lançamento e a promessa, numa transação. */
export async function salvarAnotacao(comercianteId: string, a: Anotacao, origem: Origem): Promise<{ clienteId: string | null }> {
  return db.transaction(async (tx) => {
    let clienteId = a.clienteId;
    if (clienteId) {
      const [ok] = await tx.select({ id: t.clientes.id }).from(t.clientes)
        .where(and(eq(t.clientes.id, clienteId), eq(t.clientes.comercianteId, comercianteId)));
      if (!ok) throw new Error("Cliente não pertence a este comerciante");
    } else if (a.clienteNovo) {
      const [novo] = await tx.insert(t.clientes)
        .values({ comercianteId, nome: a.clienteNovo.nome, telefone: a.clienteNovo.telefone })
        .returning({ id: t.clientes.id });
      clienteId = novo.id;
    }
    await tx.insert(t.lancamentos).values({
      comercianteId, clienteId, tipo: a.tipo, valorCentavos: a.valorCentavos, forma: a.forma,
      descricao: a.descricao, origem, data: a.data,
    });
    if (a.prometeuPara && clienteId) {
      await tx.update(t.promessas).set({ status: "quebrada", resolvidaEm: new Date() })
        .where(and(eq(t.promessas.clienteId, clienteId), eq(t.promessas.status, "aberta")));
      await tx.insert(t.promessas).values({ clienteId, dataPrometida: a.prometeuPara });
    }
    return { clienteId };
  });
}

export async function apagarLancamento(comercianteId: string, id: string) {
  await db.delete(t.lancamentos).where(and(eq(t.lancamentos.id, id), eq(t.lancamentos.comercianteId, comercianteId)));
}

// ── Promessas ────────────────────────────────────────────────────────────
async function listarPromessasCru(clienteIds: string[]) {
  if (clienteIds.length === 0) return [];
  return db.select().from(t.promessas).where(inArray(t.promessas.clienteId, clienteIds)).orderBy(asc(t.promessas.dataPrometida));
}

export async function criarPromessa(comercianteId: string, clienteId: string, dataPrometida: string) {
  const c = await obterCliente(comercianteId, clienteId);
  if (!c) throw new Error("Cliente não encontrado");
  await db.update(t.promessas).set({ status: "quebrada", resolvidaEm: new Date() })
    .where(and(eq(t.promessas.clienteId, clienteId), eq(t.promessas.status, "aberta")));
  await db.insert(t.promessas).values({ clienteId, dataPrometida });
}

/**
 * Carrega tudo que as telas precisam e resolve promessas vencidas/cumpridas,
 * gravando as mudanças de status.
 */
export async function carregarCaderno(comercianteId: string, hoje: string) {
  const [clientes, lancs] = await Promise.all([listarClientes(comercianteId), listarLancamentos(comercianteId)]);
  const cru = await listarPromessasCru(clientes.map((c) => c.id));
  const antes: Promessa[] = cru.map((p) => ({ id: p.id, clienteId: p.clienteId, dataPrometida: p.dataPrometida, status: p.status }));
  const saldos = new Map(clientes.map((c) => [c.id, saldoCliente(c.id, lancs)]));
  const promessas = atualizarPromessas(antes, saldos, hoje);
  const mudaram = promessas.filter((p, i) => p.status !== antes[i].status);
  for (const p of mudaram) {
    await db.update(t.promessas).set({ status: p.status, resolvidaEm: new Date() }).where(eq(t.promessas.id, p.id));
  }
  return { clientes, lancs, promessas, saldos };
}

// ── Cobranças ────────────────────────────────────────────────────────────
export async function criarCobranca(comercianteId: string, clienteId: string, valorCentavos: number, tom: Tom): Promise<Cobranca> {
  const c = await obterCliente(comercianteId, clienteId);
  if (!c) throw new Error("Cliente não encontrado");
  const [cob] = await db.insert(t.cobrancas)
    .values({ clienteId, valorCentavos, tom, token: gerarToken(), enviadaEm: new Date() })
    .returning();
  return cob;
}

export async function listarCobrancas(comercianteId: string, clienteId?: string): Promise<Cobranca[]> {
  const rs = await db.select({ c: t.cobrancas }).from(t.cobrancas)
    .innerJoin(t.clientes, eq(t.cobrancas.clienteId, t.clientes.id))
    .where(clienteId
      ? and(eq(t.clientes.comercianteId, comercianteId), eq(t.cobrancas.clienteId, clienteId))
      : eq(t.clientes.comercianteId, comercianteId))
    .orderBy(desc(t.cobrancas.criadaEm));
  return rs.map((r) => r.c);
}

/** Dados da página pública de cobrança (sem sessão). */
export async function obterCobrancaPublica(token: string) {
  const [r] = await db.select({ cobranca: t.cobrancas, cliente: t.clientes, comerciante: t.comerciantes })
    .from(t.cobrancas)
    .innerJoin(t.clientes, eq(t.cobrancas.clienteId, t.clientes.id))
    .innerJoin(t.comerciantes, eq(t.clientes.comercianteId, t.comerciantes.id))
    .where(eq(t.cobrancas.token, token));
  if (!r) return null;
  const lancs = await db.select().from(t.lancamentos).where(eq(t.lancamentos.clienteId, r.cliente.id));
  return { ...r, saldoCentavos: saldoCliente(r.cliente.id, lancs.map(paraLancamento)) };
}

export type EventoCobranca = "aberta" | "pix_copiado" | "ja_paguei";

/** Registra o evento só na primeira vez. Retorna true se foi registrado agora. */
export async function registrarEventoCobranca(token: string, evento: EventoCobranca): Promise<boolean> {
  const coluna = evento === "aberta" ? t.cobrancas.abertaEm : evento === "pix_copiado" ? t.cobrancas.pixCopiadoEm : t.cobrancas.jaPagueiEm;
  const campo = evento === "aberta" ? "abertaEm" : evento === "pix_copiado" ? "pixCopiadoEm" : "jaPagueiEm";
  const rs = await db.update(t.cobrancas).set({ [campo]: new Date() })
    .where(and(eq(t.cobrancas.token, token), isNull(coluna), isNull(t.cobrancas.confirmadaEm)))
    .returning({ id: t.cobrancas.id });
  return rs.length > 0;
}

/** O MEI confirma que o Pix caiu: lança o pagamento e fecha as cobranças em aberto do cliente. */
export async function confirmarPagamento(comercianteId: string, clienteId: string, valorCentavos: number, data: string) {
  const c = await obterCliente(comercianteId, clienteId);
  if (!c) throw new Error("Cliente não encontrado");
  await db.transaction(async (tx) => {
    await tx.insert(t.lancamentos).values({
      comercianteId, clienteId, tipo: "pagamento", valorCentavos, forma: "pix", descricao: "Pix confirmado", origem: "formulario", data,
    });
    await tx.update(t.cobrancas).set({ confirmadaEm: new Date() })
      .where(and(eq(t.cobrancas.clienteId, clienteId), isNull(t.cobrancas.confirmadaEm)));
  });
}

// ── Notificações ─────────────────────────────────────────────────────────
export async function salvarInscricaoPush(comercianteId: string, s: { endpoint: string; p256dh: string; auth: string }) {
  await db.insert(t.pushInscricoes).values({ comercianteId, ...s })
    .onConflictDoUpdate({ target: t.pushInscricoes.endpoint, set: { comercianteId, p256dh: s.p256dh, auth: s.auth } });
}

export async function listarInscricoesPush(comercianteId: string) {
  return db.select().from(t.pushInscricoes).where(eq(t.pushInscricoes.comercianteId, comercianteId));
}

export async function apagarInscricaoPush(endpoint: string) {
  await db.delete(t.pushInscricoes).where(eq(t.pushInscricoes.endpoint, endpoint));
}

// ── WhatsApp ─────────────────────────────────────────────────────────────
/** Marca a mensagem como processada. false = já tinha sido (reenvio da Meta). */
export async function marcarMensagemWhatsapp(waMessageId: string): Promise<boolean> {
  const rs = await db.insert(t.mensagensWhatsapp).values({ waMessageId }).onConflictDoNothing().returning();
  return rs.length > 0;
}

export async function criarCodigoVinculo(comercianteId: string): Promise<string> {
  const codigo = String(Math.floor(100000 + Math.random() * 900000));
  await db.delete(t.vinculosWhatsapp).where(eq(t.vinculosWhatsapp.comercianteId, comercianteId));
  await db.insert(t.vinculosWhatsapp).values({ codigo, comercianteId, expiraEm: new Date(Date.now() + 10 * 60_000) });
  return codigo;
}

export async function usarCodigoVinculo(codigo: string, numero: string): Promise<Comerciante | null> {
  const [v] = await db.delete(t.vinculosWhatsapp)
    .where(and(eq(t.vinculosWhatsapp.codigo, codigo), gt(t.vinculosWhatsapp.expiraEm, new Date())))
    .returning();
  if (!v) return null;
  await db.update(t.comerciantes).set({ whatsapp: null }).where(eq(t.comerciantes.whatsapp, numero));
  const [c] = await db.update(t.comerciantes).set({ whatsapp: numero }).where(eq(t.comerciantes.id, v.comercianteId)).returning();
  return c ?? null;
}

export async function salvarRascunho(comercianteId: string, dados: unknown, origem: string): Promise<string> {
  const [r] = await db.insert(t.rascunhos).values({ comercianteId, dados, origem }).returning({ id: t.rascunhos.id });
  return r.id;
}

export async function obterRascunho(comercianteId: string, id: string) {
  const [r] = await db.select().from(t.rascunhos).where(and(eq(t.rascunhos.id, id), eq(t.rascunhos.comercianteId, comercianteId)));
  return r ?? null;
}

export async function marcarRascunhoUsado(id: string): Promise<boolean> {
  const rs = await db.update(t.rascunhos).set({ usado: true }).where(and(eq(t.rascunhos.id, id), eq(t.rascunhos.usado, false))).returning();
  return rs.length > 0;
}

// ── Dados de exemplo ─────────────────────────────────────────────────────
/** Marca as linhas criadas pelo modo demonstração (criado_em nunca é mostrado nas telas). */
const MARCA_DEMO = new Date("2001-01-01T00:00:00Z");
const meioDia = (dia: string) => new Date(`${dia}T15:00:00Z`);

export async function temDadosDemo(comercianteId: string): Promise<boolean> {
  const [r] = await db.select({ id: t.clientes.id }).from(t.clientes)
    .where(and(eq(t.clientes.comercianteId, comercianteId), eq(t.clientes.criadoEm, MARCA_DEMO))).limit(1);
  return !!r;
}

/** Cria o caderninho de exemplo. Só roda para quem ainda não tem nenhum cliente. */
export async function carregarDemo(comercianteId: string, hoje: string): Promise<boolean> {
  const demo = gerarDemo(hoje);
  return db.transaction(async (tx) => {
    const [existe] = await tx.select({ id: t.clientes.id }).from(t.clientes).where(eq(t.clientes.comercianteId, comercianteId)).limit(1);
    if (existe) return false;
    const ids: string[] = [];
    for (const c of demo.clientes) {
      const [r] = await tx.insert(t.clientes).values({ comercianteId, ...c, criadoEm: MARCA_DEMO }).returning({ id: t.clientes.id });
      ids.push(r.id);
    }
    await tx.insert(t.lancamentos).values(demo.lancamentos.map((l) => ({
      comercianteId, clienteId: l.cliente === null ? null : ids[l.cliente], tipo: l.tipo, valorCentavos: l.valorCentavos,
      forma: l.forma, descricao: l.descricao, origem: "formulario" as const, data: l.data, criadoEm: MARCA_DEMO,
    })));
    await tx.insert(t.promessas).values(demo.promessas.map((p) => ({
      clienteId: ids[p.cliente], dataPrometida: p.data, status: p.status, resolvidaEm: p.status === "aberta" ? null : meioDia(p.data),
    })));
    await tx.insert(t.cobrancas).values(demo.cobrancas.map((c) => ({
      clienteId: ids[c.cliente], token: gerarToken(), valorCentavos: c.valorCentavos, tom: c.tom,
      criadaEm: meioDia(c.enviada), enviadaEm: meioDia(c.enviada),
      abertaEm: c.aberta ? meioDia(c.aberta) : null, pixCopiadoEm: c.pixCopiado ? meioDia(c.pixCopiado) : null,
      jaPagueiEm: c.jaPaguei ? meioDia(c.jaPaguei) : null, confirmadaEm: c.confirmada ? meioDia(c.confirmada) : null,
    })));
    return true;
  });
}

/** Apaga só o que o modo demonstração criou. */
export async function limparDemo(comercianteId: string) {
  await db.transaction(async (tx) => {
    await tx.delete(t.lancamentos).where(and(eq(t.lancamentos.comercianteId, comercianteId), eq(t.lancamentos.criadoEm, MARCA_DEMO)));
    await tx.delete(t.clientes).where(and(eq(t.clientes.comercianteId, comercianteId), eq(t.clientes.criadoEm, MARCA_DEMO)));
  });
}
