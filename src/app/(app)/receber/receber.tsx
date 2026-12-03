"use client";
import Link from "next/link";
import { useState } from "react";
import { formatarReais } from "@/core/dinheiro.ts";
import { gerarPixCopiaECola } from "@/core/pix.ts";
import { BotaoCopiar, ChavePixCopiavel, QrPix } from "../../componentes/qr-pix";

const ATALHOS = [500, 1000, 2000, 5000];
const MAX = 99_999_99;

export function Receber(p: { chave: string; chaveExibicao: string; chaveRotulo: string; nome: string; cidade: string }) {
  const [centavos, setCentavos] = useState(0);
  const payload = gerarPixCopiaECola({ chave: p.chave, nome: p.nome, cidade: p.cidade, valorCentavos: centavos || undefined });

  return (
    <>
      <section className="card destaque" style={{ gap: 6 }}>
        <label htmlFor="valor" className="muted">Valor</label>
        {/* Igual app de banco: cada número entra pela direita (5 → 0,05 → 0,50 → 5,00) */}
        <input
          id="valor" className="valor-grande" inputMode="numeric" autoComplete="off"
          value={formatarReais(centavos)}
          onChange={(e) => {
            const digitos = e.target.value.replace(/\D/g, "").replace(/^0+/, "");
            setCentavos(Math.min(Number(digitos || "0"), MAX));
          }}
        />
        <div className="chips">
          {ATALHOS.map((v) => (
            <button key={v} type="button" className="chip chip-claro" onClick={() => setCentavos(v)}>{formatarReais(v)}</button>
          ))}
          {centavos > 0 && <button type="button" className="chip chip-claro" onClick={() => setCentavos(0)}>Limpar</button>}
        </div>
      </section>

      <section className="card" style={{ justifyItems: "center", textAlign: "center" }}>
        <QrPix payload={payload} tamanho={252} />
        <ChavePixCopiavel rotulo={p.chaveRotulo} exibicao={p.chaveExibicao} chave={p.chave} />
        <div className="pilha" style={{ gap: 2 }}>
          <strong>{p.nome}</strong>
          <span className="pequeno muted">
            {centavos > 0 ? `O cliente aponta a câmera e o valor de ${formatarReais(centavos)} já vem preenchido.` : "Sem valor: o cliente digita quanto vai pagar."}
          </span>
        </div>
        <div className="acoes" style={{ width: "100%" }}>
          <BotaoCopiar texto={payload} />
          <Link className="btn verde" href={`/anotar?tipo=venda&forma=pix${centavos > 0 ? `&valor=${(centavos / 100).toFixed(2)}` : ""}`}>
            Recebi! Anotar venda
          </Link>
        </div>
      </section>
    </>
  );
}
