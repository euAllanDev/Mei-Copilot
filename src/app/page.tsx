import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";

export default async function Inicio() {
  const s = await auth();
  if (s?.user) redirect("/inicio");
  return (
    <main className="hero">
      <div className="pilha" style={{ gap: 20, marginTop: "12vh" }}>
        <span className="pequeno" style={{ letterSpacing: ".12em", textTransform: "uppercase", color: "#f0a8c9" }}>
          Copiloto do MEI
        </span>
        <h1>O caderninho do fiado, agora no celular.</h1>
        <p>Anote falando, escrevendo ou preenchendo. Saiba quem cobrar hoje, mande a cobrança com Pix pronto e veja quanto dinheiro voltou.</p>
      </div>
      <div className="pilha">
        <Link className="btn" href="/entrar">Começar agora</Link>
        <p className="pequeno" style={{ color: "#aab0c6", textAlign: "center" }}>Grátis durante o piloto · Feito em Esperança-PB</p>
      </div>
    </main>
  );
}
