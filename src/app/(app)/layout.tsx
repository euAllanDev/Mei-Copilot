import Link from "next/link";
import { exigirComerciante } from "../sessao";
import { Nav } from "./nav";

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const c = await exigirComerciante();
  return (
    <>
      <header className="tela" style={{ paddingBottom: 0, paddingTop: 14 }}>
        <div className="topo">
          <span className="negocio">{c.nomeNegocio}</span>
          <Link href="/ajustes" aria-label="Ajustes" className="btn secundario pequeno">Ajustes</Link>
        </div>
      </header>
      {children}
      <Nav />
    </>
  );
}
