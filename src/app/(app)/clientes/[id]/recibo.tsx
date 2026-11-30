"use client";
import { useEffect, useRef, useState } from "react";
import { formatarReais } from "@/core/dinheiro.ts";

export function Recibo(p: { negocio: string; cliente: string; valorCentavos: number; saldoCentavos: number; hoje: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [arquivo, setArquivo] = useState<File | null>(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const W = 1080, H = 1350;
    cv.width = W; cv.height = H;
    const g = cv.getContext("2d")!;
    const fonte = getComputedStyle(document.body).fontFamily;
    g.fillStyle = "#fbfaf7"; g.fillRect(0, 0, W, H);
    g.fillStyle = "#111b40"; g.fillRect(0, 0, W, 300);
    g.fillStyle = "#f07ab0"; g.font = `600 40px ${fonte}`; g.fillText("RECIBO DE PAGAMENTO", 80, 120);
    g.fillStyle = "#ffffff"; g.font = `700 72px ${fonte}`; g.fillText(p.negocio.slice(0, 26), 80, 220);
    g.fillStyle = "#5a6180"; g.font = `500 40px ${fonte}`;
    g.fillText("Recebemos de", 80, 430);
    g.fillStyle = "#111b40"; g.font = `700 64px ${fonte}`; g.fillText(p.cliente.slice(0, 26), 80, 510);
    g.fillStyle = "#5a6180"; g.font = `500 40px ${fonte}`; g.fillText("o valor de", 80, 620);
    g.fillStyle = "#0f6e56"; g.font = `700 120px ${fonte}`; g.fillText(formatarReais(p.valorCentavos).replace(/ /g, " "), 80, 750);
    const [a, m, d] = p.hoje.split("-");
    g.fillStyle = "#5a6180"; g.font = `500 40px ${fonte}`; g.fillText(`em ${d}/${m}/${a}`, 80, 830);
    g.strokeStyle = "#e2ded5"; g.lineWidth = 3; g.beginPath(); g.moveTo(80, 930); g.lineTo(W - 80, 930); g.stroke();
    g.fillStyle = "#111b40"; g.font = `600 44px ${fonte}`;
    g.fillText(p.saldoCentavos > 0 ? `Ainda em aberto: ${formatarReais(p.saldoCentavos).replace(/ /g, " ")}` : "Conta quitada. Obrigado!", 80, 1020);
    g.fillStyle = "#9a9aa6"; g.font = `400 32px ${fonte}`; g.fillText("Gerado pelo Copiloto do MEI", 80, H - 80);
    cv.toBlob((b) => { if (b) setArquivo(new File([b], "recibo.png", { type: "image/png" })); }, "image/png");
  }, [p.negocio, p.cliente, p.valorCentavos, p.saldoCentavos, p.hoje]);

  async function compartilhar() {
    if (!arquivo) return;
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (nav.canShare?.({ files: [arquivo] })) {
      try { await navigator.share({ files: [arquivo], text: `Recibo — ${p.negocio}` }); return; } catch { return; }
    }
    const url = URL.createObjectURL(arquivo);
    const a = document.createElement("a");
    a.href = url; a.download = "recibo.png"; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="card">
      <div className="aviso verde"><strong>Pagamento confirmado.</strong> Mande o recibo para o cliente:</div>
      <canvas ref={ref} style={{ width: "100%", height: "auto", borderRadius: 12, border: "1px solid var(--line)" }} aria-label="Recibo" />
      <button type="button" className="btn verde" onClick={compartilhar} disabled={!arquivo}>Enviar recibo</button>
    </section>
  );
}
