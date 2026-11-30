"use client";
import { useState } from "react";
import { gerarCodigoWhatsapp } from "../../acoes";

export function LigarWhatsapp({ ligado, disponivel }: { ligado: string | null; disponivel: boolean }) {
  const [codigo, setCodigo] = useState<{ codigo: string; link: string } | null>(null);
  const [erro, setErro] = useState("");
  if (!disponivel) return null;

  async function gerar() {
    setErro("");
    const r = await gerarCodigoWhatsapp().catch(() => null);
    if (r?.ok) setCodigo({ codigo: r.codigo, link: r.link });
    else setErro("O WhatsApp do Copiloto ainda não está configurado.");
  }

  return (
    <section className="card">
      <h2>Anotar pelo WhatsApp</h2>
      <p className="pequeno muted">Mande áudio ou texto para o número do Copiloto e a anotação cai aqui. Você confirma com um toque.</p>
      {ligado && <span className="aviso verde">Ligado ao número +{ligado}.</span>}
      {codigo ? (
        <div className="pilha">
          <p>Seu código: <strong style={{ fontSize: "1.4rem", letterSpacing: ".1em" }}>{codigo.codigo}</strong> (vale 10 minutos)</p>
          <a className="btn verde" href={codigo.link}>Abrir o WhatsApp e enviar o código</a>
        </div>
      ) : (
        <button type="button" className="btn secundario" onClick={gerar}>{ligado ? "Trocar número" : "Ligar meu WhatsApp"}</button>
      )}
      {erro && <span className="aviso amarelo">{erro}</span>}
    </section>
  );
}
