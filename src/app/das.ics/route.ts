import { gerarIcsDas } from "@/core/das.ts";

export function GET(req: Request) {
  const pedido = Number(new URL(req.url).searchParams.get("ano"));
  const atual = new Date().getFullYear();
  const ano = Number.isInteger(pedido) && pedido >= atual - 1 && pedido <= atual + 2 ? pedido : atual;
  return new Response(gerarIcsDas(ano), {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": `attachment; filename="das-mei-${ano}.ics"`,
    },
  });
}
