import Link from "next/link";
import { carregarCaderno } from "@/adapters/repositorio";
import { cobrarHoje, type MotivoCobranca } from "@/core/cobrar-hoje.ts";
import { avisoDas } from "@/core/das.ts";
import { hojeSP } from "@/core/datas.ts";
import { formatarReais } from "@/core/dinheiro.ts";
import { aReceber, caixa } from "@/core/estatisticas.ts";
import { exigirComerciante } from "../../sessao";

const MOTIVO: Record<MotivoCobranca, { texto: string; cor: string }> = {
  prometeu_hoje: { texto: "Prometeu pagar hoje", cor: "rosa" },
  promessa_vencida: { texto: "Promessa vencida", cor: "amarela" },
  parado: { texto: "Há 15 dias sem pagar", cor: "amarela" },
  acima_limite: { texto: "Passou do limite", cor: "rosa" },
};

export default async function Inicio() {
  const c = await exigirComerciante();
  const hoje = hojeSP(new Date());
  const { clientes, lancs, promessas } = await carregarCaderno(c.id, hoje);
  const lista = cobrarHoje({ clientes, lancs, promessas, hoje });
  const das = avisoDas(hoje);
  const dia = caixa(lancs, hoje);
  const receber = aReceber(clientes, lancs, hoje);

  return (
    <main className="tela">
      {das && (
        <section className="card alerta">
          <div className="linha-flex">
            <h3>{das.dias === 0 ? "O DAS vence hoje" : `O DAS vence em ${das.dias} dia${das.dias > 1 ? "s" : ""}`}</h3>
            <span className="etiqueta amarela">dia 20</span>
          </div>
          <p className="pequeno">Pague pelo app MEI ou pelo Portal do Empreendedor. Nunca pague por link recebido em mensagem.</p>
          <a className="btn secundario pequeno" href="https://www8.receita.fazenda.gov.br/SimplesNacional/Aplicacoes/ATSPO/pgmei.app/Identificacao" target="_blank" rel="noopener noreferrer">
            Abrir o portal oficial
          </a>
        </section>
      )}

      <section className="card destaque">
        <span className="muted pequeno">Para receber de fiado</span>
        <span className="numero">{formatarReais(receber.totalCentavos)}</span>
        {receber.atrasadoCentavos > 0 && <span className="muted pequeno">{formatarReais(receber.atrasadoCentavos)} há mais de 15 dias</span>}
      </section>

      <Link href="/receber" className="btn escuro">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/></svg>
        Receber Pix com QR
      </Link>

      <section className="card">
        <div className="linha-flex">
          <h2>Cobrar hoje</h2>
          <span className="etiqueta">{lista.length}</span>
        </div>
        {lista.length === 0 ? (
          <p className="muted">Ninguém para cobrar hoje. 🎉</p>
        ) : (
          <div className="lista">
            {lista.map((i) => (
              <Link key={i.cliente.id} href={`/clientes/${i.cliente.id}`} className="item-cliente">
                <div className="pilha" style={{ gap: 4 }}>
                  <span className="nome">{i.cliente.nome}</span>
                  <span className="chips">
                    {i.motivos.map((m) => <span key={m} className={`etiqueta ${MOTIVO[m].cor}`}>{MOTIVO[m].texto}</span>)}
                  </span>
                </div>
                <span className="valor rosa">{formatarReais(i.saldoCentavos)}</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="card">
        <h2>Hoje no caixa</h2>
        <div className="grade2">
          <div><div className="rotulo">Vendas</div><div className="numero">{formatarReais(dia.vendas)}</div></div>
          <div><div className="rotulo">Fiado recebido</div><div className="numero verde">{formatarReais(dia.recebidoFiado)}</div></div>
          <div><div className="rotulo">Despesas</div><div className="numero">{formatarReais(dia.despesas)}</div></div>
          <div><div className="rotulo">Saldo</div><div className="numero">{formatarReais(dia.saldo)}</div></div>
        </div>
        <Link className="btn" href="/anotar">Anotar agora</Link>
      </section>
    </main>
  );
}
