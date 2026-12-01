import { temDadosDemo } from "@/adapters/repositorio";
import { sair } from "../../acoes";
import { exigirComerciante } from "../../sessao";
import { FormNegocio } from "./form-negocio";
import { Notificacoes } from "./notificacoes";
import { LigarWhatsapp } from "./whatsapp";
import { ModoDemo } from "./demo";

export default async function Ajustes() {
  const c = await exigirComerciante();
  const ano = new Date().getFullYear();
  return (
    <main className="tela">
      <h1>Ajustes</h1>
      <FormNegocio nomeNegocio={c.nomeNegocio} cidade={c.cidade} chavePix={c.chavePix ?? ""} />

      <section className="card">
        <h2>Lembrete do DAS</h2>
        <p className="pequeno muted">Adiciona ao calendário do celular um lembrete todo dia 20, com aviso 2 dias antes.</p>
        <a className="btn secundario" href={`/das.ics?ano=${ano}`}>Adicionar ao calendário</a>
      </section>

      <Notificacoes chavePublica={process.env.VAPID_PUBLIC_KEY ?? ""} />
      <LigarWhatsapp ligado={c.whatsapp} disponivel={!!process.env.WHATSAPP_PHONE_NUMBER_ID} />
      <ModoDemo temDemo={await temDadosDemo(c.id)} />

      <form action={sair}>
        <button className="btn perigo">Sair</button>
      </form>
    </main>
  );
}
