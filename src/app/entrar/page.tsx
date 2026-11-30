import { redirect } from "next/navigation";
import { auth, signIn } from "@/auth";

export default async function Entrar() {
  const s = await auth();
  if (s?.user) redirect("/inicio");
  async function entrar() {
    "use server";
    await signIn("google", { redirectTo: "/inicio" });
  }
  return (
    <main className="tela" style={{ paddingTop: "18vh" }}>
      <h1>Entrar no <span className="marca">Copiloto</span></h1>
      <p className="muted">Use sua conta Google. A gente não posta nada e não lê seus e-mails.</p>
      <form action={entrar}>
        <button className="btn escuro" type="submit">Entrar com Google</button>
      </form>
    </main>
  );
}
