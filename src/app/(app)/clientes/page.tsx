import { carregarCaderno } from "@/adapters/repositorio";
import { hojeSP } from "@/core/datas.ts";
import { exigirComerciante } from "../../sessao";
import { ListaClientes } from "./lista";

export default async function Clientes() {
  const c = await exigirComerciante();
  const { clientes, saldos } = await carregarCaderno(c.id, hojeSP(new Date()));
  const itens = clientes
    .map((x) => ({ id: x.id, nome: x.nome, saldo: saldos.get(x.id) ?? 0 }))
    .sort((a, b) => (b.saldo > 0 ? 1 : 0) - (a.saldo > 0 ? 1 : 0) || b.saldo - a.saldo || a.nome.localeCompare(b.nome, "pt-BR"));
  return (
    <main className="tela">
      <h1>Clientes</h1>
      <ListaClientes itens={itens} />
    </main>
  );
}
