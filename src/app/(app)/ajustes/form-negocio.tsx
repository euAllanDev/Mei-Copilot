"use client";
import { useActionState, useState } from "react";
import { atualizarNegocio } from "../../acoes";
import { detectarChave } from "@/core/chave-pix.ts";
import { gerarPixCopiaECola } from "@/core/pix.ts";
import { CampoChavePix } from "../../componentes/campo-chave-pix";
import { ChavePixCopiavel, QrPix } from "../../componentes/qr-pix";

export function FormNegocio(p: { nomeNegocio: string; cidade: string; chavePix: string }) {
  const [estado, acao, enviando] = useActionState(atualizarNegocio, { ok: false } as { ok: boolean; erro?: string });
  const [nome, setNome] = useState(p.nomeNegocio);
  const [cidade, setCidade] = useState(p.cidade);
  const [chave, setChave] = useState(() => detectarChave(p.chavePix).exibicao || p.chavePix);
  const d = detectarChave(chave);
  const payload = d.valida ? gerarPixCopiaECola({ chave: d.chave, nome: nome || "Recebedor", cidade: cidade || "Brasil" }) : "";
  return (
    <form action={acao} className="card">
      <h2>Seu negócio</h2>
      <div className="campo"><label htmlFor="n">Nome</label><input id="n" name="nomeNegocio" type="text" value={nome} onChange={(e) => setNome(e.target.value)} required maxLength={60} /></div>
      <div className="campo"><label htmlFor="c">Cidade</label><input id="c" name="cidade" type="text" value={cidade} onChange={(e) => setCidade(e.target.value)} required maxLength={40} /></div>
      <CampoChavePix id="pix" valor={chave} aoMudar={setChave} />
      <div className={"previa-qr" + (payload ? " pronta" : "")}>
        {payload ? (
          <>
            <QrPix payload={payload} tamanho={168} />
            <div className="pilha" style={{ gap: 4 }}>
              <strong>{nome || "Seu negócio"}</strong>
              <span className="pequeno muted">{d.rotulo}: {d.exibicao}</span>
              <span className="pequeno muted">Teste: aponte a câmera do app do banco.</span>
            </div>
          </>
        ) : (
          <span className="pequeno muted">O QR do seu Pix aparece aqui assim que a chave estiver completa.</span>
        )}
      </div>
      {payload && <ChavePixCopiavel rotulo={d.rotulo} exibicao={d.exibicao} chave={d.chave} />}
      {estado.erro && <span className="erro">{estado.erro}</span>}
      {estado.ok && <span className="aviso verde">Salvo.</span>}
      <button className="btn" disabled={enviando || (d.tipo !== "vazia" && !d.valida)}>{enviando ? "Salvando…" : "Salvar"}</button>
    </form>
  );
}
