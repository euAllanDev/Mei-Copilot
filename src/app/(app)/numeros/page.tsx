import Link from "next/link";
import * as repo from "@/adapters/repositorio";
import { hojeSP, somarDias } from "@/core/datas.ts";
import { formatarReais } from "@/core/dinheiro.ts";
import { aReceber, caixa, funilCobrancas, inicioPeriodo, promessasResumo, recuperadoNoPeriodo, tempoMedioAtePagar, type Periodo } from "@/core/estatisticas.ts";
import { exigirComerciante } from "../../sessao";

const ROTULO: Record<Periodo, string> = { hoje: "Hoje", semana: "Semana", mes: "Mês" };

export default async function Numeros({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const c = await exigirComerciante();
  const { p } = await searchParams;
  const periodo: Periodo = p === "hoje" || p === "mes" ? p : "semana";
  const hoje = hojeSP(new Date());
  const desde = inicioPeriodo(periodo, hoje);
  const { clientes, lancs, promessas } = await repo.carregarCaderno(c.id, hoje);
  const cobs = await repo.listarCobrancas(c.id);
  const cx = caixa(lancs, desde);
  const rec = aReceber(clientes, lancs, hoje);
  const recuperado = recuperadoNoPeriodo(lancs, desde);
  const tempo = tempoMedioAtePagar(lancs);
  const prom = promessasResumo(promessas);
  const funil = funilCobrancas(cobs.filter((x) => hojeSP(x.criadaEm) >= desde));

  // vendas dos últimos 14 dias
  const dias = Array.from({ length: 14 }, (_, i) => somarDias(hoje, i - 13));
  const vendasDia = dias.map((d) => lancs.filter((l) => l.data === d && l.tipo === "venda").reduce((s, l) => s + l.valorCentavos, 0));
  const max = Math.max(1, ...vendasDia);

  return (
    <main className="tela">
      <h1>Números</h1>
      <div className="segmentos">
        {(["hoje", "semana", "mes"] as Periodo[]).map((x) => (
          <Link key={x} href={`/numeros?p=${x}`} className={x === periodo ? "ativo" : ""}>{ROTULO[x]}</Link>
        ))}
      </div>

      <section className="card destaque">
        <span className="muted pequeno">Fiado recuperado ({ROTULO[periodo].toLowerCase()})</span>
        <span className="numero">{formatarReais(recuperado)}</span>
        <span className="muted pequeno">Ainda a receber: {formatarReais(rec.totalCentavos)} · atrasado: {formatarReais(rec.atrasadoCentavos)}</span>
      </section>

      <section className="card">
        <h2>Caixa</h2>
        <div className="grade2">
          <div><div className="rotulo">Vendas</div><div className="numero">{formatarReais(cx.vendas)}</div></div>
          <div><div className="rotulo">Fiado recebido</div><div className="numero verde">{formatarReais(cx.recebidoFiado)}</div></div>
          <div><div className="rotulo">Despesas</div><div className="numero">{formatarReais(cx.despesas)}</div></div>
          <div><div className="rotulo">Saldo</div><div className={`numero ${cx.saldo < 0 ? "rosa" : ""}`}>{formatarReais(cx.saldo)}</div></div>
        </div>
        <div className="rotulo">Vendas dos últimos 14 dias</div>
        <div className="barras" role="img" aria-label="Vendas por dia nos últimos 14 dias">
          {vendasDia.map((v, i) => <div key={dias[i]} className={v === 0 ? "zero" : ""} style={{ height: `${(v / max) * 100}%` }} title={`${dias[i].slice(8)}/${dias[i].slice(5, 7)}: ${formatarReais(v)}`} />)}
        </div>
      </section>

      <section className="card">
        <h2>Fiado</h2>
        <div className="grade2">
          <div><div className="rotulo">Tempo médio para receber</div><div className="numero">{tempo === null ? "—" : `${String(tempo).replace(".", ",")} dias`}</div></div>
          <div><div className="rotulo">Promessas</div><div className="numero"><span className="verde">{prom.cumpridas}</span> / <span className="rosa">{prom.quebradas}</span></div><div className="rotulo">cumpridas / quebradas</div></div>
        </div>
      </section>

      <section className="card">
        <h2>Cobranças ({ROTULO[periodo].toLowerCase()})</h2>
        <div className="grade2">
          <div><div className="rotulo">Enviadas</div><div className="numero">{funil.enviadas}</div></div>
          <div><div className="rotulo">Abertas pelo cliente</div><div className="numero">{funil.abertas}</div></div>
          <div><div className="rotulo">Copiaram o Pix</div><div className="numero">{funil.pixCopiado}</div></div>
          <div><div className="rotulo">Pagas</div><div className="numero verde">{funil.pagas}</div></div>
        </div>
      </section>
    </main>
  );
}
