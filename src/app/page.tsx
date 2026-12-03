import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";

export default async function Inicio() {
  const s = await auth();
  if (s?.user) redirect("/inicio");
  return (
    <main className="hero">
      <div className="pilha" style={{ gap: 20, marginTop: "12vh" }}>
        <span className="pequeno" style={{ letterSpacing: ".12em", textTransform: "uppercase", color: "#e0307e", fontWeight: 700 }}>
          Copiloto do MEI
        </span>
        <h1>O caderninho do fiado, agora <span style={{ background: "linear-gradient(120deg,#ff6fa8,#6d5cf6)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>no celular.</span></h1>
        <p>Anote falando, escrevendo ou preenchendo. Saiba quem cobrar hoje, mande a cobrança com Pix pronto e veja quanto dinheiro voltou.</p>
      </div>
      <div className="pilha">
        <Link className="btn" href="/entrar">Começar agora</Link>
        <p className="pequeno" style={{ color: "#6b6a85", textAlign: "center" }}>Grátis durante o piloto · Feito em Esperança-PB</p>
      </div>
    </main>
  );
}
