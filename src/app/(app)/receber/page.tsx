import Link from "next/link";
import { detectarChave } from "@/core/chave-pix.ts";
import { exigirComerciante } from "../../sessao";
import { Receber } from "./receber";

export default async function PaginaReceber() {
  const c = await exigirComerciante();
  const d = detectarChave(c.chavePix ?? "");
  return (
    <main className="tela">
      <Link href="/inicio" className="pequeno muted">← Início</Link>
      <h1>Receber Pix</h1>
      {d.valida ? (
        <Receber chave={d.chave} chaveExibicao={d.exibicao} chaveRotulo={d.rotulo} nome={c.nomeNegocio} cidade={c.cidade} />
      ) : (
        <section className="card">
          <p>Para gerar o QR, cadastre sua chave Pix uma vez.</p>
          <Link className="btn" href="/ajustes">Cadastrar chave Pix</Link>
        </section>
      )}
    </main>
  );
}
