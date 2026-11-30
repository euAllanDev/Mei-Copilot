"use client";
import { useEffect, useState } from "react";
import { salvarPushAcao } from "../../acoes";

function paraUint8(base64: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const bin = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function Notificacoes({ chavePublica }: { chavePublica: string }) {
  const [estado, setEstado] = useState<"carregando" | "sem-suporte" | "desligado" | "ligado" | "negado" | "erro">("carregando");

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !chavePublica) return setEstado("sem-suporte");
    if (Notification.permission === "denied") return setEstado("negado");
    navigator.serviceWorker.getRegistration().then(async (reg) => {
      const sub = await reg?.pushManager.getSubscription();
      setEstado(sub ? "ligado" : "desligado");
    });
  }, [chavePublica]);

  async function ligar() {
    try {
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return setEstado("negado");
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: paraUint8(chavePublica) });
      const r = await salvarPushAcao(sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } });
      setEstado(r.ok ? "ligado" : "erro");
    } catch {
      setEstado("erro");
    }
  }

  return (
    <section className="card">
      <h2>Avisos no celular</h2>
      <p className="pequeno muted">Receba um aviso quando um cliente disser que pagou.</p>
      {estado === "ligado" && <span className="aviso verde">Avisos ligados neste aparelho.</span>}
      {estado === "desligado" && <button type="button" className="btn secundario" onClick={ligar}>Ligar avisos</button>}
      {estado === "negado" && <span className="aviso amarelo">Os avisos estão bloqueados. Libere nas configurações do navegador.</span>}
      {estado === "sem-suporte" && <span className="aviso amarelo">Este navegador não aceita avisos. No iPhone, adicione o app à tela inicial primeiro.</span>}
      {estado === "erro" && <button type="button" className="btn secundario" onClick={ligar}>Tentar de novo</button>}
    </section>
  );
}
