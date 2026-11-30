import { redirect } from "next/navigation";
import { obterComerciante } from "@/adapters/repositorio";
import { exigirUsuario } from "../sessao";
import { FormBemVindo } from "./form";

export default async function BemVindo() {
  const usuarioId = await exigirUsuario();
  if (await obterComerciante(usuarioId)) redirect("/inicio");
  return (
    <main className="tela">
      <h1>Bem-vindo ao <span className="marca">Copiloto</span></h1>
      <p className="muted">Só três coisas sobre o seu negócio. Dá para mudar depois.</p>
      <FormBemVindo />
    </main>
  );
}
