import { detectarChave } from "@/core/chave-pix.ts";
import type { Metadata } from "next";
import QRCode from "qrcode";
import { obterCobrancaPublica, registrarEventoCobranca } from "@/adapters/repositorio";
import { cobrancaAtiva, primeiroNome } from "@/core/cobranca.ts";
import { formatarReais } from "@/core/dinheiro.ts";
import { gerarPixCopiaECola } from "@/core/pix.ts";
import { AcoesCliente } from "./acoes-cliente";
import { ChavePixCopiavel } from "../../componentes/qr-pix";

export const metadata: Metadata = { title: "Cobrança", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

function chaveNormalizada(bruta: string): string {
  const d = detectarChave(bruta);
  return d.valida ? d.chave : bruta;
}

export default async function PaginaCobranca({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const dados = token.length >= 20 ? await obterCobrancaPublica(token) : null;
  const ativa = dados && cobrancaAtiva({ criadaEm: dados.cobranca.criadaEm, confirmadaEm: dados.cobranca.confirmadaEm }, new Date()) && dados.saldoCentavos > 0;

  if (dados?.cobranca.confirmadaEm) {
    const dia = dados.cobranca.confirmadaEm.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric" });
    return (
      <main className="publica">
        <span className="pequeno muted" style={{ letterSpacing: ".1em", textTransform: "uppercase" }}>{dados.comerciante.nomeNegocio}</span>
        <p className="numero verde" style={{ fontSize: "3rem" }}>✓</p>
        <h1>Pagamento confirmado</h1>
        <p className="muted">{dados.comerciante.nomeNegocio} confirmou o seu pagamento em {dia}. Obrigado, {primeiroNome(dados.cliente.nome)}!</p>
        {dados.saldoCentavos > 0 && <p className="aviso amarelo">Ainda fica em aberto {formatarReais(dados.saldoCentavos)}.</p>}
      </main>
    );
  }

  if (!dados || !ativa) {
    return (
      <main className="publica">
        <h1>Esta cobrança não está mais ativa</h1>
        <p className="muted">Ela pode já ter sido paga ou expirou. Em caso de dúvida, fale direto com a loja.</p>
      </main>
    );
  }

  await registrarEventoCobranca(token, "aberta");
  const { comerciante, cliente, saldoCentavos } = dados;
  const pix = comerciante.chavePix
    ? gerarPixCopiaECola({ chave: chaveNormalizada(comerciante.chavePix), nome: comerciante.nomeNegocio, cidade: comerciante.cidade, valorCentavos: saldoCentavos })
    : null;
  const chaveInfo = comerciante.chavePix ? detectarChave(comerciante.chavePix) : null;
  const qr = pix ? await QRCode.toDataURL(pix, { margin: 1, width: 480, errorCorrectionLevel: "M" }) : null;

  return (
    <main className="publica">
      <span className="pequeno muted" style={{ letterSpacing: ".1em", textTransform: "uppercase" }}>{comerciante.nomeNegocio}</span>
      <h1>Oi, {primeiroNome(cliente.nome)}!</h1>
      <div>
        <p className="muted">Seu saldo em aberto é</p>
        <p className="numero rosa" style={{ fontSize: "2.6rem" }}>{formatarReais(saldoCentavos)}</p>
      </div>
      {qr && pix ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="qr" src={qr} alt="QR Code do Pix" />
          {chaveInfo?.valida && <ChavePixCopiavel rotulo={chaveInfo.rotulo} exibicao={chaveInfo.exibicao} chave={chaveInfo.chave} />}
          <div className="copia" aria-label="Pix copia e cola">{pix}</div>
        </>
      ) : (
        <p className="aviso amarelo">Combine a forma de pagamento direto com a loja.</p>
      )}
      <AcoesCliente token={token} pix={pix} />
      <p className="pequeno muted">Esta página foi enviada por {comerciante.nomeNegocio} pelo Copiloto do MEI. Nunca pedimos senha nem dados do seu banco.</p>
    </main>
  );
}
