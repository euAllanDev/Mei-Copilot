"use client";
import { useActionState } from "react";
import { atualizarNegocio } from "../../acoes";

export function FormNegocio(p: { nomeNegocio: string; cidade: string; chavePix: string }) {
  const [estado, acao, enviando] = useActionState(atualizarNegocio, { ok: false } as { ok: boolean; erro?: string });
  return (
    <form action={acao} className="card">
      <h2>Seu negócio</h2>
      <div className="campo"><label htmlFor="n">Nome</label><input id="n" name="nomeNegocio" type="text" defaultValue={p.nomeNegocio} required maxLength={60} /></div>
      <div className="campo"><label htmlFor="c">Cidade</label><input id="c" name="cidade" type="text" defaultValue={p.cidade} required maxLength={40} /></div>
      <div className="campo">
        <label htmlFor="pix">Chave Pix</label>
        <input id="pix" name="chavePix" type="text" defaultValue={p.chavePix} placeholder="CPF, celular, e-mail ou aleatória" maxLength={77} />
        <span className="dica">Celular com +55 e DDD, ex.: +5583999990000.</span>
      </div>
      {estado.erro && <span className="erro">{estado.erro}</span>}
      {estado.ok && <span className="aviso verde">Salvo.</span>}
      <button className="btn" disabled={enviando}>Salvar</button>
    </form>
  );
}
