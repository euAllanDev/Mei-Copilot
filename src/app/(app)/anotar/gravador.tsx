"use client";
import { useEffect, useRef, useState } from "react";

const LIMITE_S = 60;

export function Gravador({ aoTerminar, ocupado }: { aoTerminar: (audio: Blob) => void; ocupado: boolean }) {
  const [gravando, setGravando] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const [erro, setErro] = useState("");
  const rec = useRef<MediaRecorder | null>(null);
  const partes = useRef<Blob[]>([]);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => { if (timer.current) clearInterval(timer.current); rec.current?.stream.getTracks().forEach((t) => t.stop()); }, []);

  async function iniciar() {
    setErro("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const tipo = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find((t) => MediaRecorder.isTypeSupported(t));
      const r = new MediaRecorder(stream, tipo ? { mimeType: tipo } : undefined);
      partes.current = [];
      r.ondataavailable = (e) => { if (e.data.size) partes.current.push(e.data); };
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const audio = new Blob(partes.current, { type: r.mimeType || "audio/webm" });
        if (audio.size > 0) aoTerminar(audio);
      };
      r.start();
      rec.current = r;
      setGravando(true);
      setSegundos(0);
      timer.current = setInterval(() => {
        setSegundos((s) => {
          if (s + 1 >= LIMITE_S) parar();
          return s + 1;
        });
      }, 1000);
    } catch {
      setErro("Não consegui usar o microfone. Libere o acesso nas configurações do navegador ou use Escrever.");
    }
  }

  function parar() {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    if (rec.current?.state === "recording") rec.current.stop();
    setGravando(false);
  }

  return (
    <div className="pilha" style={{ justifyItems: "center" }}>
      <button
        type="button"
        className={`mic ${gravando ? "gravando" : ""}`}
        onClick={gravando ? parar : iniciar}
        disabled={ocupado}
        aria-label={gravando ? "Parar e enviar" : "Começar a falar"}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          {gravando ? <rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor" /> : <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>}
        </svg>
      </button>
      <strong>{ocupado ? "Entendendo…" : gravando ? `Gravando… ${segundos}s (toque para parar)` : "Toque e fale"}</strong>
      {erro && <p className="aviso amarelo">{erro}</p>}
    </div>
  );
}
