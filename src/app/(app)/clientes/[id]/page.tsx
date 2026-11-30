import Link from "next/link";
import { notFound } from "next/navigation";
import * as repo from "@/adapters/repositorio";
import { hojeSP } from "@/core/datas.ts";
import { formatarReais } from "@/core/dinheiro.ts";
import { caderno } from "@/core/saldos.ts";
import { apagarClienteAcao, apagarLancamentoAcao, confirmarPagamentoAcao } from "../../../acoes";
import { exigirComerciante } from "../../../sessao";
import { Cobrar } from "./cobrar";
import { BotaoConfirmar, EditarCliente, NovaPromessa } from "./formularios";
import { Recibo } from "./recibo";

const ddmm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const hora = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" });

export default async function PaginaCliente({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const c = await exigirComerciante();
  const { id } = await params;
  const sp = await searchParams;
  const hoje = hojeSP(new Date());
  const { clientes, lancs, promessas } = await repo.carregarCaderno(c.id, hoje);
  const cliente = clientes.find((x) => x.id === id);
  if (!cliente) notFound();
  const cad = caderno(id, lancs);
  const promessa = promessas.filter((p) => p.clienteId === id && p.status === "aberta").at(-1);
  const cobrancas = await repo.listarCobrancas(c.id, id);
  const avisoPago = cobrancas.find((x) => x.jaPagueiEm && !x.confirmadaEm);
  const reciboValor = sp.recibo ? Number(sp.recibo) : null;

  return (
    <main className="tela">
      <Link href="/clientes" className="muted pequeno">← Clientes</Link>
      <div className="linha-flex">
        <h1>{cliente.nome}</h1>
        {cliente.limiteCentavos !== null && <span className="etiqueta">limite {formatarReais(cliente.limiteCentavos)}</span>}
      </div>

      {avisoPago && cad.saldoCentavos > 0 && (
        <section className="card alerta">
          <strong>{cliente.nome.split(" ")[0]} disse que pagou {formatarReais(cad.saldoCentavos)} no Pix.</strong>
          <p className="pequeno">Confira no app do banco. Se o dinheiro caiu, confirme aqui.</p>
          <form action={confirmarPagamentoAcao} className="acoes">
            <input type="hidden" name="clienteId" value={id} />
            <input type="hidden" name="valor" value={(cad.saldoCentavos / 100).toFixed(2).replace(".", ",")} />
            <button className="btn verde">Confirmar pagamento</button>
          </form>
        </section>
      )}

      {reciboValor && reciboValor > 0 && (
        <Recibo negocio={c.nomeNegocio} cliente={cliente.nome} valorCentavos={reciboValor} saldoCentavos={cad.saldoCentavos} hoje={hoje} />
      )}

      <section className="card destaque">
        <span className="muted pequeno">{cad.saldoCentavos >= 0 ? "Deve" : "Tem de crédito"}</span>
        <span className="numero">{formatarReais(Math.abs(cad.saldoCentavos))}</span>
        {promessa && <span className="etiqueta rosa" style={{ justifySelf: "start" }}>Prometeu pagar {promessa.dataPrometida === hoje ? "hoje" : ddmm(promessa.dataPrometida)}</span>}
      </section>

      <div className="acoes lado">
        {cad.saldoCentavos > 0 ? <Cobrar clienteId={id} temTelefone={!!cliente.telefone} temPix={!!c.chavePix} /> : <span />}
        <Link className="btn secundario" href={`/anotar?tipo=pagamento&cliente=${id}`}>Registrar pagamento</Link>
      </div>
      <Link className="btn secundario" href={`/anotar?tipo=fiado&cliente=${id}`}>Anotar fiado</Link>

      <section className="pilha">
        <h2>Caderninho</h2>
        {cad.linhas.length === 0 ? <p className="muted">Nada anotado ainda.</p> : (
          <div className="caderno">
            {cad.linhas.map((l) => (
              <div key={l.lancamento.id} className={`linha ${l.quitado ? "quitado" : ""} ${l.lancamento.tipo === "pagamento" ? "pagamento" : ""}`}>
                <span className="texto">
                  <span className="data">{ddmm(l.lancamento.data)}</span>
                  {l.lancamento.tipo === "pagamento" ? `pagou${l.lancamento.forma ? ` (${l.lancamento.forma === "cartao" ? "cartão" : l.lancamento.forma})` : ""}` : l.lancamento.descricao ?? "fiado"}
                </span>
                <span className="linha-flex" style={{ gap: 6 }}>
                  <span className="valor">{l.lancamento.tipo === "pagamento" ? "−" : ""}{formatarReais(l.lancamento.valorCentavos)}</span>
                  <form action={apagarLancamentoAcao}>
                    <input type="hidden" name="id" value={l.lancamento.id} />
                    <BotaoConfirmar className="chip" pergunta="Apagar esta linha do caderninho?" rotulo="Apagar linha">×</BotaoConfirmar>
                  </form>
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {cad.saldoCentavos > 0 && <NovaPromessa clienteId={id} hoje={hoje} />}

      {cobrancas.length > 0 && (
        <section className="card">
          <h2>Cobranças</h2>
          <div className="lista">
            {cobrancas.slice(0, 8).map((x) => (
              <div key={x.id} className="pilha" style={{ gap: 4 }}>
                <div className="linha-flex"><span>{hora(x.criadaEm)} · {x.tom === "firme" ? "firme" : "gentil"}</span><span className="valor">{formatarReais(x.valorCentavos)}</span></div>
                <div className="chips">
                  <span className="etiqueta">enviada</span>
                  {x.abertaEm && <span className="etiqueta">abriu {hora(x.abertaEm)}</span>}
                  {x.pixCopiadoEm && <span className="etiqueta amarela">copiou o Pix</span>}
                  {x.jaPagueiEm && <span className="etiqueta rosa">disse que pagou</span>}
                  {x.confirmadaEm && <span className="etiqueta verde">pago</span>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <EditarCliente cliente={cliente} />

      <form action={apagarClienteAcao} className="card">
        <input type="hidden" name="id" value={id} />
        <p className="pequeno muted">Apagar o cliente apaga também todo o caderninho dele. Não dá para desfazer.</p>
        <BotaoConfirmar className="btn perigo" pergunta={`Apagar ${cliente.nome} e todo o caderninho?`}>Apagar {cliente.nome}</BotaoConfirmar>
      </form>
    </main>
  );
}
