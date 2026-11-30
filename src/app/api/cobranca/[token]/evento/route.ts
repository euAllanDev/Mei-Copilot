import { NextResponse } from "next/server";
import { obterCobrancaPublica, registrarEventoCobranca } from "@/adapters/repositorio";
import { avisarComerciante } from "@/adapters/push";
import { formatarReais } from "@/core/dinheiro.ts";
import { primeiroNome } from "@/core/cobranca.ts";

export const runtime = "nodejs";

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const corpo = (await req.json().catch(() => ({}))) as { evento?: string };
  if (corpo.evento !== "pix_copiado" && corpo.evento !== "ja_paguei") return NextResponse.json({ ok: false }, { status: 400 });
  const novo = await registrarEventoCobranca(token, corpo.evento);
  if (novo && corpo.evento === "ja_paguei") {
    const d = await obterCobrancaPublica(token);
    if (d) {
      await avisarComerciante(d.comerciante.id, {
        titulo: `${primeiroNome(d.cliente.nome)} disse que pagou`,
        corpo: `${formatarReais(d.saldoCentavos)} no Pix. Confira no banco e confirme no app.`,
        url: `/clientes/${d.cliente.id}`,
      });
    }
  }
  return NextResponse.json({ ok: true });
}
