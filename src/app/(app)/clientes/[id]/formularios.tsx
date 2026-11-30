"use client";
import { useActionState, useState } from "react";
import type { Cliente } from "@/core/tipos.ts";
import { atualizarClienteAcao, criarPromessaAcao } from "../../../acoes";

export function BotaoConfirmar(p: { className: string; pergunta: string; rotulo?: string; children: React.ReactNode }) {
  return (
    <button
      className={p.className}
      aria-label={p.rotulo}
      title={p.rotulo}
      style={p.className === "chip" ? { padding: "2px 8px" } : undefined}
      onClick={(e) => { if (!window.confirm(p.pergunta)) e.preventDefault(); }}
    >
      {p.children}
    </button>
  );
}

export function NovaPromessa({ clienteId, hoje }: { clienteId: string; hoje: string }) {
  const [estado, acao, enviando] = useActionState(criarPromessaAcao, { ok: false } as { ok: boolean; erro?: string });
  return (
    <form action={acao} className="card">
      <h3>Prometeu pagar quando?</h3>
      <input type="hidden" name="clienteId" value={clienteId} />
      <input type="date" name="data" min={hoje} required aria-label="Data prometida" />
      {estado.erro && <span className="erro">{estado.erro}</span>}
      {estado.ok && <span className="aviso verde">Promessa anotada. Eu te lembro no dia.</span>}
      <button className="btn secundario" disabled={enviando}>Anotar promessa</button>
    </form>
  );
}

export function EditarCliente({ cliente }: { cliente: Cliente }) {
  const [aberto, setAberto] = useState(false);
  const [estado, acao, enviando] = useActionState(atualizarClienteAcao, { ok: false } as { ok: boolean; erro?: string });
  if (!aberto) return <button type="button" className="btn secundario" onClick={() => setAberto(true)}>Editar nome, WhatsApp e limite</button>;
  const tel = cliente.telefone ? cliente.telefone.replace(/^55/, "") : "";
  return (
    <form action={acao} className="card">
      <input type="hidden" name="id" value={cliente.id} />
      <div className="campo"><label htmlFor="nome">Nome</label><input id="nome" name="nome" type="text" defaultValue={cliente.nome} required /></div>
      <div className="campo"><label htmlFor="tel">WhatsApp</label><input id="tel" name="telefone" type="tel" inputMode="tel" defaultValue={tel} placeholder="(83) 9 9999-0000" /></div>
      <div className="campo">
        <label htmlFor="lim">Limite de fiado (R$)</label>
        <input id="lim" name="limite" type="text" inputMode="decimal" defaultValue={cliente.limiteCentavos ? (cliente.limiteCentavos / 100).toFixed(2).replace(".", ",") : ""} placeholder="Sem limite" />
        <span className="dica">O app avisa quando um fiado passa do limite.</span>
      </div>
      {estado.erro && <span className="erro">{estado.erro}</span>}
      {estado.ok && <span className="aviso verde">Salvo.</span>}
      <button className="btn" disabled={enviando}>Salvar</button>
    </form>
  );
}
