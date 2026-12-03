"use client";
import { useState } from "react";
import type { Tom } from "@/core/cobranca.ts";
import { prepararCobranca } from "../../../acoes";

export function Cobrar({ clienteId, temTelefone, temPix }: { clienteId: string; temTelefone: boolean; temPix: boolean }) {
  const [aberto, setAberto] = useState(false);
  const [tom, setTom] = useState<Tom>("gentil");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  async function enviar(canal: "whatsapp" | "compartilhar") {
    setEnviando(true);
    setErro("");
    const r = await prepararCobranca(clienteId, tom).catch(() => null);
    setEnviando(false);
    if (!r) return setErro("Não consegui preparar a cobrança. Tente de novo.");
    if (!r.ok) return setErro(r.erro);
    if (canal === "compartilhar" && navigator.share) {
      try { await navigator.share({ text: r.mensagem }); } catch { /* cancelado */ }
    } else {
      window.location.href = r.link;
    }
    setAberto(false);
  }

  if (!aberto) return <button type="button" className="btn" onClick={() => setAberto(true)}>Cobrar</button>;
  return (
    <div className="card" style={{ gridColumn: "1 / -1" }}>
      <h3>Como você quer cobrar?</h3>
      <div className="segmentos">
        <button type="button" className={tom === "gentil" ? "ativo" : ""} onClick={() => setTom("gentil")}>Lembrete gentil</button>
        <button type="button" className={tom === "firme" ? "ativo" : ""} onClick={() => setTom("firme")}>Cobrança firme</button>
      </div>
      <p className="pequeno muted">
        A mensagem vai com um link onde o cliente vê o valor{temPix ? " e o Pix pronto" : ""}. Você acompanha aqui se ele abriu e se disse que pagou.
        {!temTelefone && " Como o cliente não tem WhatsApp cadastrado, você escolhe o contato na hora."}
      </p>
      {!temPix && (
        <div className="aviso amarelo pilha" style={{ gap: 8 }}>
          <span><strong>Sem chave Pix:</strong> o cliente não vai ver o QR nem o botão de copiar.</span>
          <a className="btn secundario pequeno" href="/ajustes">Cadastrar chave Pix</a>
        </div>
      )}
      {erro && <span className="aviso amarelo">{erro}</span>}
      <button type="button" className="btn verde" disabled={enviando} onClick={() => enviar("whatsapp")}>{enviando ? "Preparando…" : "Enviar pelo WhatsApp"}</button>
      <button type="button" className="btn secundario" disabled={enviando} onClick={() => enviar("compartilhar")}>Mandar por outro app</button>
      <button type="button" className="btn secundario pequeno" onClick={() => setAberto(false)}>Cancelar</button>
    </div>
  );
}
