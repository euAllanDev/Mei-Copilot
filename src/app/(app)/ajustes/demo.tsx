"use client";
import { useState } from "react";
import { carregarDemoAcao, limparDemoAcao } from "../../acoes";

export function ModoDemo({ temDemo }: { temDemo: boolean }) {
  const [estado, setEstado] = useState<"" | "carregando" | "ok" | "limpo">("");
  const [erro, setErro] = useState("");

  async function carregar() {
    setEstado("carregando");
    setErro("");
    const r = await carregarDemoAcao().catch(() => ({ ok: false, erro: "Não deu certo. Tente de novo." }));
    if (r.ok) setEstado("ok");
    else { setEstado(""); setErro(r.erro ?? "Não deu certo."); }
  }

  async function limpar() {
    if (!window.confirm("Apagar os clientes e lançamentos de exemplo? O que você anotou de verdade fica.")) return;
    setEstado("carregando");
    await limparDemoAcao().catch(() => null);
    setEstado("limpo");
  }

  return (
    <section className="card">
      <h2>Modo demonstração</h2>
      <p className="pequeno muted">Preenche o app com 8 clientes fictícios e 30 dias de vendas, fiados, promessas e cobranças. Bom para mostrar o app ou gravar um vídeo.</p>
      {estado === "ok" && <span className="aviso verde">Pronto! Veja o Início, os Clientes e os Números.</span>}
      {estado === "limpo" && <span className="aviso verde">Dados de exemplo apagados.</span>}
      {erro && <span className="aviso amarelo">{erro}</span>}
      {temDemo || estado === "ok"
        ? <button type="button" className="btn perigo" disabled={estado === "carregando"} onClick={limpar}>Apagar dados de exemplo</button>
        : <button type="button" className="btn secundario" disabled={estado === "carregando"} onClick={carregar}>{estado === "carregando" ? "Carregando…" : "Carregar dados de exemplo"}</button>}
    </section>
  );
}
