"use client";
import { useState } from "react";

function evento(token: string, nome: "pix_copiado" | "ja_paguei") {
  return fetch(`/api/cobranca/${token}/evento`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ evento: nome }),
    keepalive: true,
  }).catch(() => null);
}

export function AcoesCliente({ token, pix }: { token: string; pix: string | null }) {
  const [copiado, setCopiado] = useState(false);
  const [avisou, setAvisou] = useState(false);

  async function copiar() {
    if (!pix) return;
    try { await navigator.clipboard.writeText(pix); } catch {
      const t = document.createElement("textarea");
      t.value = pix; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove();
    }
    setCopiado(true);
    evento(token, "pix_copiado");
  }

  async function paguei() {
    setAvisou(true);
    await evento(token, "ja_paguei");
  }

  return (
    <div className="acoes">
      {pix && <button type="button" className="btn" onClick={copiar}>{copiado ? "✓ Pix copiado — cole no app do banco" : "Copiar Pix copia e cola"}</button>}
      {avisou
        ? <p className="aviso verde">Obrigado! A loja foi avisada e vai confirmar.</p>
        : <button type="button" className="btn secundario" onClick={paguei}>Já paguei</button>}
    </div>
  );
}
