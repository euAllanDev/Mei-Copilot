"use client";
import { useState } from "react";
import type { Rascunho } from "@/core/anotacao.ts";
import type { Cliente } from "@/core/tipos.ts";
import { interpretarAnotacao } from "../../acoes";
import { FormAnotacao } from "./form-anotacao";
import { Gravador } from "./gravador";

type Modo = "falar" | "escrever" | "preencher";

export function Anotar(p: { clientes: Cliente[]; saldos: Record<string, number>; hoje: string; inicial: Rascunho | null; rascunhoId: string | null }) {
  const [modo, setModo] = useState<Modo>(p.inicial ? "preencher" : "falar");
  const [rascunho, setRascunho] = useState<Rascunho | null>(p.inicial);
  const [origem, setOrigem] = useState<"voz" | "texto" | "formulario">("formulario");
  const [texto, setTexto] = useState("");
  const [ouvido, setOuvido] = useState("");
  const [erro, setErro] = useState("");
  const [pensando, setPensando] = useState(false);
  const [chave, setChave] = useState(0);

  async function entender(fd: FormData, de: "voz" | "texto") {
    setPensando(true);
    setErro("");
    const r = await interpretarAnotacao(fd).catch(() => null);
    setPensando(false);
    if (!r) { setErro("Algo deu errado. Quer preencher?"); return; }
    setOuvido(r.texto);
    if (r.ok) {
      setRascunho(r.rascunho);
      setOrigem(de);
      setModo("preencher");
      setChave((k) => k + 1);
    } else {
      setErro(r.mensagem);
      if (r.texto) setRascunho({ tipo: null, valorCentavos: null, clienteNome: null, opcoesCliente: [], clienteId: null, forma: null, descricao: r.texto.slice(0, 140), prometeuPara: null, avisos: [] });
    }
  }

  function trocar(m: Modo) {
    setModo(m);
    setErro("");
    if (m === "preencher" && !rascunho) setOrigem("formulario");
  }

  return (
    <div className="pilha" style={{ gap: 16 }}>
      <div className="segmentos" role="tablist">
        {(["falar", "escrever", "preencher"] as Modo[]).map((m) => (
          <button key={m} type="button" role="tab" aria-selected={modo === m} className={modo === m ? "ativo" : ""} onClick={() => trocar(m)}>
            {m === "falar" ? "🎤 Falar" : m === "escrever" ? "⌨️ Escrever" : "📝 Preencher"}
          </button>
        ))}
      </div>

      {erro && (
        <div className="aviso amarelo pilha" style={{ gap: 8 }}>
          <span>{erro}</span>
          <button type="button" className="btn secundario pequeno" onClick={() => { setErro(""); setModo("preencher"); setChave((k) => k + 1); }}>
            Preencher agora
          </button>
        </div>
      )}

      {modo === "falar" && (
        <section className="card" style={{ textAlign: "center" }}>
          <Gravador
            ocupado={pensando}
            aoTerminar={(audio) => {
              const fd = new FormData();
              fd.append("audio", audio, "audio");
              entender(fd, "voz");
            }}
          />
          <p className="muted pequeno">Ex.: “A Maria levou 37 fiado, paga sexta” · “Vendi 80 no Pix” · “O João pagou 20 em dinheiro”</p>
        </section>
      )}

      {modo === "escrever" && (
        <form
          className="card"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData();
            fd.append("texto", texto);
            entender(fd, "texto");
          }}
        >
          <div className="campo">
            <label htmlFor="frase">Escreva do seu jeito</label>
            <textarea id="frase" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="maria 37 fiado bolo, paga sexta" maxLength={500} />
          </div>
          <button className="btn" disabled={pensando || !texto.trim()}>{pensando ? "Entendendo…" : "Continuar"}</button>
        </form>
      )}

      {modo === "preencher" && (
        <>
          {ouvido && origem !== "formulario" && (
            <div className="aviso verde"><strong>Confere?</strong> Entendi: “{ouvido}”. Corrija o que estiver errado antes de salvar.</div>
          )}
          {rascunho?.avisos.map((a) => <div key={a} className="aviso amarelo">{a}</div>)}
          <FormAnotacao
            key={chave}
            clientes={p.clientes}
            saldos={p.saldos}
            hoje={p.hoje}
            inicial={rascunho}
            origem={origem}
            rascunhoId={p.rascunhoId}
            aoSalvar={() => { setRascunho(null); setOuvido(""); setTexto(""); setOrigem("formulario"); }}
          />
        </>
      )}
    </div>
  );
}
