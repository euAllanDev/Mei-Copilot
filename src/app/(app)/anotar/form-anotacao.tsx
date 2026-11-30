"use client";
import Link from "next/link";
import { useActionState, useEffect, useMemo, useState } from "react";
import type { Rascunho } from "@/core/anotacao.ts";
import { chaveNome } from "@/core/clientes.ts";
import { formatarReais, paraCentavos } from "@/core/dinheiro.ts";
import type { Cliente, Forma, TipoLancamento } from "@/core/tipos.ts";
import { salvarAnotacao, type EstadoSalvar } from "../../acoes";

const TIPOS: { v: TipoLancamento; r: string }[] = [
  { v: "fiado", r: "Fiado" },
  { v: "pagamento", r: "Pagou" },
  { v: "venda", r: "Venda" },
  { v: "despesa", r: "Despesa" },
];
const FORMAS: { v: Forma; r: string }[] = [
  { v: "dinheiro", r: "Dinheiro" },
  { v: "pix", r: "Pix" },
  { v: "cartao", r: "Cartão" },
];

type ContatoAgenda = { name?: string[]; tel?: string[] };
type NavComContatos = Navigator & { contacts?: { select: (p: string[], o?: { multiple?: boolean }) => Promise<ContatoAgenda[]> } };

export function FormAnotacao(p: {
  clientes: Cliente[];
  saldos: Record<string, number>;
  hoje: string;
  inicial: Rascunho | null;
  origem: "voz" | "texto" | "formulario";
  rascunhoId: string | null;
  aoSalvar: () => void;
}) {
  const i = p.inicial;
  const [estado, acao, salvando] = useActionState<EstadoSalvar, FormData>(salvarAnotacao, { erros: {}, versao: 0 });
  const [tipo, setTipo] = useState<TipoLancamento>(i?.tipo ?? "fiado");
  const [valor, setValor] = useState(i?.valorCentavos ? (i.valorCentavos / 100).toFixed(2).replace(".", ",") : "");
  const [clienteId, setClienteId] = useState<string>(i?.clienteId ?? "");
  const [clienteNome, setClienteNome] = useState(i?.clienteId ? p.clientes.find((c) => c.id === i.clienteId)?.nome ?? "" : i?.opcoesCliente.length ? "" : i?.clienteNome ?? "");
  const [opcoes, setOpcoes] = useState<Cliente[]>(i?.opcoesCliente ?? []);
  const [telefone, setTelefone] = useState("");
  const [forma, setForma] = useState<Forma | "">(i?.forma ?? "");
  const [descricao, setDescricao] = useState(i?.descricao ?? "");
  const [prometeu, setPrometeu] = useState(i?.prometeuPara ?? "");
  const [temAgenda, setTemAgenda] = useState(false);

  useEffect(() => { setTemAgenda(!!(navigator as NavComContatos).contacts); }, []);
  useEffect(() => { if (estado.salvo) p.aoSalvar(); }, [estado.versao]); // eslint-disable-line react-hooks/exhaustive-deps

  const precisaCliente = tipo === "fiado" || tipo === "pagamento";
  const clienteAtual = p.clientes.find((c) => c.id === clienteId) ?? null;
  const sugestoes = useMemo(() => {
    const k = chaveNome(clienteNome);
    if (!k || clienteAtual) return [];
    return p.clientes.filter((c) => chaveNome(c.nome).includes(k)).slice(0, 5);
  }, [clienteNome, clienteAtual, p.clientes]);
  const exato = p.clientes.find((c) => chaveNome(c.nome) === chaveNome(clienteNome));
  const clienteNovo = precisaCliente && !clienteAtual && !exato && clienteNome.trim().length > 0;

  const valorCent = paraCentavos(valor);
  const idParaSaldo = clienteAtual?.id ?? exato?.id;
  const saldo = idParaSaldo ? p.saldos[idParaSaldo] ?? 0 : 0;
  const limite = (clienteAtual ?? exato)?.limiteCentavos ?? null;
  const passaLimite = tipo === "fiado" && limite !== null && valorCent !== null && saldo + valorCent > limite;

  function escolher(c: Cliente) {
    setClienteId(c.id);
    setClienteNome(c.nome);
    setOpcoes([]);
  }

  async function daAgenda() {
    try {
      const [c] = (await (navigator as NavComContatos).contacts!.select(["name", "tel"], { multiple: false })) ?? [];
      if (!c) return;
      setClienteId("");
      setClienteNome(c.name?.[0] ?? "");
      setTelefone(c.tel?.[0] ?? "");
    } catch { /* cancelado */ }
  }

  if (estado.salvo) {
    return (
      <section className="card">
        <div className="aviso verde"><strong>✓ {estado.salvo.mensagem}.</strong></div>
        <div className="acoes lado">
          <button type="button" className="btn" onClick={() => window.location.assign("/anotar")}>Anotar outra</button>
          {estado.salvo.clienteId
            ? <Link className="btn secundario" href={`/clientes/${estado.salvo.clienteId}`}>Ver cliente</Link>
            : <Link className="btn secundario" href="/inicio">Início</Link>}
        </div>
      </section>
    );
  }

  return (
    <form action={acao} className="card">
      <input type="hidden" name="tipo" value={tipo} />
      <input type="hidden" name="origem" value={p.origem} />
      {p.rascunhoId && <input type="hidden" name="rascunhoId" value={p.rascunhoId} />}

      <div className="segmentos" role="radiogroup" aria-label="Tipo">
        {TIPOS.map((t) => (
          <button key={t.v} type="button" role="radio" aria-checked={tipo === t.v} className={tipo === t.v ? "ativo" : ""} onClick={() => setTipo(t.v)}>
            {t.r}
          </button>
        ))}
      </div>

      {precisaCliente && (
        <div className="campo">
          <label htmlFor="clienteNome">Cliente</label>
          {opcoes.length > 1 && (
            <div className="pilha" style={{ gap: 6 }}>
              <span className="dica">Qual deles?</span>
              <div className="chips">
                {opcoes.map((c) => <button key={c.id} type="button" className="chip" onClick={() => escolher(c)}>{c.nome}</button>)}
              </div>
            </div>
          )}
          <input
            id="clienteNome"
            name="clienteNome"
            type="text"
            autoComplete="off"
            placeholder="Nome do cliente"
            value={clienteNome}
            onChange={(e) => { setClienteNome(e.target.value); setClienteId(""); }}
          />
          <input type="hidden" name="clienteId" value={clienteAtual?.id ?? ""} />
          {sugestoes.length > 0 && !exato && (
            <div className="chips">
              {sugestoes.map((c) => <button key={c.id} type="button" className="chip" onClick={() => escolher(c)}>{c.nome}</button>)}
            </div>
          )}
          {clienteAtual && <span className="dica">Deve hoje: {formatarReais(saldo)}</span>}
          {clienteNovo && <span className="dica">Cliente novo — vai ser cadastrado.</span>}
          {temAgenda && <button type="button" className="btn secundario pequeno" onClick={daAgenda}>Escolher da agenda</button>}
          {estado.erros.cliente && <span className="erro">{estado.erros.cliente}</span>}
        </div>
      )}

      {clienteNovo && (
        <div className="campo">
          <label htmlFor="telefone">WhatsApp do cliente (opcional)</label>
          <input id="telefone" name="telefone" type="tel" inputMode="tel" placeholder="(83) 9 9999-0000" value={telefone} onChange={(e) => setTelefone(e.target.value)} />
          <span className="dica">Com o número, a cobrança já abre na conversa dele.</span>
          {estado.erros.telefone && <span className="erro">{estado.erros.telefone}</span>}
        </div>
      )}

      <div className="campo">
        <label htmlFor="valor">Valor (R$)</label>
        <input id="valor" name="valor" type="text" inputMode="decimal" placeholder="0,00" value={valor} onChange={(e) => setValor(e.target.value)} />
        {estado.erros.valor && <span className="erro">{estado.erros.valor}</span>}
      </div>

      {passaLimite && limite !== null && valorCent !== null && (
        <div className="aviso amarelo">
          Com este fiado, {(clienteAtual ?? exato)!.nome} passa do limite de {formatarReais(limite)} e fica devendo {formatarReais(saldo + valorCent)}.
        </div>
      )}

      {tipo !== "fiado" && (
        <div className="campo">
          <label>Como foi pago?</label>
          <input type="hidden" name="forma" value={forma} />
          <div className="chips">
            {FORMAS.map((f) => (
              <button key={f.v} type="button" className={`chip ${forma === f.v ? "ativo" : ""}`} onClick={() => setForma(forma === f.v ? "" : f.v)}>{f.r}</button>
            ))}
          </div>
        </div>
      )}

      <div className="campo">
        <label htmlFor="descricao">O que foi? (opcional)</label>
        <input id="descricao" name="descricao" type="text" maxLength={140} placeholder={tipo === "despesa" ? "Gás, mercadoria…" : "Pão, bolo…"} value={descricao} onChange={(e) => setDescricao(e.target.value)} />
      </div>

      {tipo === "fiado" && (
        <div className="campo">
          <label htmlFor="prometeuPara">Prometeu pagar quando? (opcional)</label>
          <input id="prometeuPara" name="prometeuPara" type="date" min={p.hoje} value={prometeu} onChange={(e) => setPrometeu(e.target.value)} />
          {estado.erros.prometeuPara && <span className="erro">{estado.erros.prometeuPara}</span>}
        </div>
      )}

      <button className="btn" disabled={salvando}>{salvando ? "Salvando…" : "Salvar"}</button>
    </form>
  );
}
