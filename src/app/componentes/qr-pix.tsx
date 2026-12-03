"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";

/** Desenha o QR do Pix no próprio celular, na hora, sempre que o código muda. */
export function QrPix({ payload, tamanho = 236 }: { payload: string; tamanho?: number }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    let vivo = true;
    QRCode.toString(payload, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#1b1a33", light: "#ffffff" } })
      .then((s) => { if (vivo) setSvg(s); })
      .catch(() => { if (vivo) setSvg(""); });
    return () => { vivo = false; };
  }, [payload]);
  return (
    <div className="qr qr-vivo" style={{ width: tamanho, height: tamanho }} role="img" aria-label="QR code do Pix"
      dangerouslySetInnerHTML={{ __html: svg }} />
  );
}

async function copiarTexto(texto: string) {
  try { await navigator.clipboard.writeText(texto); } catch {
    const t = document.createElement("textarea");
    t.value = texto; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove();
  }
}

/** Mostra a chave Pix embaixo do QR com botão para copiar só a chave. */
export function ChavePixCopiavel(p: { rotulo: string; exibicao: string; chave: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <div className="chave-copiavel">
      <div className="pilha" style={{ gap: 0, minWidth: 0, textAlign: "left" }}>
        <span className="rotulo">Chave Pix · {p.rotulo}</span>
        <strong className="chave-texto">{p.exibicao}</strong>
      </div>
      <button type="button" className="btn secundario pequeno" onClick={async () => {
        await copiarTexto(p.chave); setCopiado(true); setTimeout(() => setCopiado(false), 2000);
      }}>
        {copiado ? "Copiada ✓" : "Copiar chave"}
      </button>
    </div>
  );
}

export function BotaoCopiar({ texto, rotulo = "Copiar Pix copia e cola", classe = "btn secundario" }: { texto: string; rotulo?: string; classe?: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <button type="button" className={classe} onClick={async () => {
      await copiarTexto(texto); setCopiado(true); setTimeout(() => setCopiado(false), 2000);
    }}>
      {copiado ? "Copiado ✓" : rotulo}
    </button>
  );
}
