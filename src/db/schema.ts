import {
  boolean, check, date, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// ── Tabelas do Auth.js (login com Google) ────────────────────────────────
export const users = pgTable("user", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").unique(),
  emailVerified: timestamp("emailVerified", { mode: "date" }),
  image: text("image"),
});

export const accounts = pgTable("account", {
  userId: text("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  provider: text("provider").notNull(),
  providerAccountId: text("providerAccountId").notNull(),
  refresh_token: text("refresh_token"),
  access_token: text("access_token"),
  expires_at: integer("expires_at"),
  token_type: text("token_type"),
  scope: text("scope"),
  id_token: text("id_token"),
  session_state: text("session_state"),
}, (t) => [primaryKey({ columns: [t.provider, t.providerAccountId] })]);

export const sessions = pgTable("session", {
  sessionToken: text("sessionToken").primaryKey(),
  userId: text("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { mode: "date" }).notNull(),
});

export const verificationTokens = pgTable("verificationToken", {
  identifier: text("identifier").notNull(),
  token: text("token").notNull(),
  expires: timestamp("expires", { mode: "date" }).notNull(),
}, (t) => [primaryKey({ columns: [t.identifier, t.token] })]);

// ── Copiloto ─────────────────────────────────────────────────────────────
export const comerciantes = pgTable("comerciantes", {
  id: uuid("id").primaryKey().defaultRandom(),
  usuarioId: text("usuario_id").notNull().unique().references(() => users.id, { onDelete: "cascade" }),
  nomeNegocio: text("nome_negocio").notNull(),
  cidade: text("cidade").notNull(),
  chavePix: text("chave_pix"),
  whatsapp: text("whatsapp").unique(),
  aceitouTermoEm: timestamp("aceitou_termo_em", { withTimezone: true }).notNull(),
  criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
});

export const clientes = pgTable("clientes", {
  id: uuid("id").primaryKey().defaultRandom(),
  comercianteId: uuid("comerciante_id").notNull().references(() => comerciantes.id, { onDelete: "cascade" }),
  nome: text("nome").notNull(),
  telefone: text("telefone"),
  limiteCentavos: integer("limite_centavos"),
  criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("clientes_comerciante_idx").on(t.comercianteId)]);

export const lancamentos = pgTable("lancamentos", {
  id: uuid("id").primaryKey().defaultRandom(),
  comercianteId: uuid("comerciante_id").notNull().references(() => comerciantes.id, { onDelete: "cascade" }),
  clienteId: uuid("cliente_id").references(() => clientes.id, { onDelete: "cascade" }),
  tipo: text("tipo", { enum: ["venda", "despesa", "fiado", "pagamento"] }).notNull(),
  valorCentavos: integer("valor_centavos").notNull(),
  forma: text("forma", { enum: ["dinheiro", "pix", "cartao"] }),
  descricao: text("descricao"),
  origem: text("origem", { enum: ["voz", "texto", "formulario", "whatsapp"] }).notNull(),
  data: date("data", { mode: "string" }).notNull(),
  criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  check("valor_positivo", sql`${t.valorCentavos} > 0`),
  index("lancamentos_comerciante_data_idx").on(t.comercianteId, t.data),
]);

export const promessas = pgTable("promessas", {
  id: uuid("id").primaryKey().defaultRandom(),
  clienteId: uuid("cliente_id").notNull().references(() => clientes.id, { onDelete: "cascade" }),
  dataPrometida: date("data_prometida", { mode: "string" }).notNull(),
  status: text("status", { enum: ["aberta", "cumprida", "quebrada"] }).notNull().default("aberta"),
  criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
  resolvidaEm: timestamp("resolvida_em", { withTimezone: true }),
});

export const cobrancas = pgTable("cobrancas", {
  id: uuid("id").primaryKey().defaultRandom(),
  clienteId: uuid("cliente_id").notNull().references(() => clientes.id, { onDelete: "cascade" }),
  token: text("token").notNull(),
  valorCentavos: integer("valor_centavos").notNull(),
  tom: text("tom", { enum: ["gentil", "firme"] }).notNull(),
  criadaEm: timestamp("criada_em", { withTimezone: true }).notNull().defaultNow(),
  enviadaEm: timestamp("enviada_em", { withTimezone: true }),
  abertaEm: timestamp("aberta_em", { withTimezone: true }),
  pixCopiadoEm: timestamp("pix_copiado_em", { withTimezone: true }),
  jaPagueiEm: timestamp("ja_paguei_em", { withTimezone: true }),
  confirmadaEm: timestamp("confirmada_em", { withTimezone: true }),
}, (t) => [uniqueIndex("cobrancas_token_idx").on(t.token)]);

export const pushInscricoes = pgTable("push_inscricoes", {
  id: uuid("id").primaryKey().defaultRandom(),
  comercianteId: uuid("comerciante_id").notNull().references(() => comerciantes.id, { onDelete: "cascade" }),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
});

export const rascunhos = pgTable("rascunhos", {
  id: uuid("id").primaryKey().defaultRandom(),
  comercianteId: uuid("comerciante_id").notNull().references(() => comerciantes.id, { onDelete: "cascade" }),
  dados: jsonb("dados").notNull(),
  origem: text("origem").notNull(),
  usado: boolean("usado").notNull().default(false),
  criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
});

export const vinculosWhatsapp = pgTable("vinculos_whatsapp", {
  codigo: text("codigo").primaryKey(),
  comercianteId: uuid("comerciante_id").notNull().references(() => comerciantes.id, { onDelete: "cascade" }),
  expiraEm: timestamp("expira_em", { withTimezone: true }).notNull(),
});

export const mensagensWhatsapp = pgTable("mensagens_whatsapp", {
  waMessageId: text("wa_message_id").primaryKey(),
  recebidaEm: timestamp("recebida_em", { withTimezone: true }).notNull().defaultNow(),
});
