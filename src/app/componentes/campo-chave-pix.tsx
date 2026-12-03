"use client";
import { detectarChave, type ChaveDetectada } from "@/core/chave-pix.ts";

/** Campo de chave Pix que reconhece o tipo enquanto a pessoa digita. */
export function CampoChavePix(p: { id: string; valor: string; aoMudar: (v: string) => void; erro?: string }) {
  const d: ChaveDetectada = detectarChave(p.valor);
  const completo = d.valida;
  return (
    <div className="campo">
      <div className="linha-flex">
        <label htmlFor={p.id}>Chave Pix</label>
        {d.tipo !== "vazia" && (
          <span className={"etiqueta " + (completo ? "verde" : "amarela")}>{completo ? `${d.rotulo} ✓` : d.rotulo}</span>
        )}
      </div>
      <input
        id={p.id} name="chavePix" type="text" inputMode={/^[\d\s().+\-/]*$/.test(p.valor) && p.valor ? "tel" : "text"}
        autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={77}
        placeholder="CPF, CNPJ, celular, e-mail ou aleatória"
        value={p.valor}
        onChange={(e) => p.aoMudar(e.target.value)}
        onBlur={() => { if (completo && d.exibicao !== p.valor) p.aoMudar(d.exibicao); }}
      />
      {p.erro ? <span className="erro">{p.erro}</span>
        : d.tipo !== "vazia" && !completo && d.dica ? <span className="dica">{d.dica}</span>
        : <span className="dica">É ela que vai no QR. O dinheiro cai direto na sua conta.</span>}
    </div>
  );
}
