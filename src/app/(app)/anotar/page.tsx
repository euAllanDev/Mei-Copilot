import * as repo from "@/adapters/repositorio";
import { rascunhoDaIA, type Rascunho } from "@/core/anotacao.ts";
import { hojeSP } from "@/core/datas.ts";
import { saldoCliente } from "@/core/saldos.ts";
import { exigirComerciante } from "../../sessao";
import { Anotar } from "./anotar";

export default async function PaginaAnotar({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const c = await exigirComerciante();
  const sp = await searchParams;
  const hoje = hojeSP(new Date());
  const [clientes, lancs] = await Promise.all([repo.listarClientes(c.id), repo.listarLancamentos(c.id)]);
  const saldos = Object.fromEntries(clientes.map((x) => [x.id, saldoCliente(x.id, lancs)]));

  let rascunho: Rascunho | null = null;
  let rascunhoId: string | null = null;
  if (sp.rascunho) {
    const r = await repo.obterRascunho(c.id, sp.rascunho);
    if (r && !r.usado) {
      rascunho = rascunhoDaIA(r.dados, clientes, hoje);
      rascunhoId = r.id;
    }
  }
  if (!rascunho && (sp.tipo || sp.cliente)) {
    const cli = clientes.find((x) => x.id === sp.cliente);
    rascunho = rascunhoDaIA({ tipo: sp.tipo, cliente: cli?.nome, valor: sp.valor ? Number(sp.valor) : undefined, forma: sp.forma }, clientes, hoje);
    rascunho.avisos = [];
    if (cli) { rascunho.clienteId = cli.id; rascunho.opcoesCliente = []; }
  }

  return (
    <main className="tela">
      <h1>Anotar</h1>
      <Anotar clientes={clientes} saldos={saldos} hoje={hoje} inicial={rascunho} rascunhoId={rascunhoId} />
    </main>
  );
}
