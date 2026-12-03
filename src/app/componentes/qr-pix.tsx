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

export function BotaoCopiar({ texto, rotulo = "Copiar Pix copia e cola", classe = "btn secundario" }: { texto: string; rotulo?: string; classe?: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <button type="button" className={classe} onClick={async () => {
      try { await navigator.clipboard.writeText(texto); setCopiado(true); setTimeout(() => setCopiado(false), 2000); } catch { /* sem permissão */ }
    }}>
      {copiado ? "Copiado ✓" : rotulo}
    </button>
  );
}
