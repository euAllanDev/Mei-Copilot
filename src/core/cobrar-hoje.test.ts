import { test } from "node:test";
import assert from "node:assert/strict";
import { cobrarHoje } from "./cobrar-hoje.ts";
import type { Promessa } from "./promessas.ts";
import type { Cliente, Lancamento, TipoLancamento } from "./tipos.ts";

const cli = (id: string, limiteCentavos: number | null = null): Cliente => ({ id, nome: id, telefone: null, limiteCentavos });
let seq = 0;
const l = (clienteId: string, tipo: TipoLancamento, valorCentavos: number, data: string): Lancamento => ({
  id: String(++seq), tipo, valorCentavos, clienteId, forma: null, descricao: null, data, criadoEm: new Date(seq),
});
const hoje = "2026-11-27";

test("motivos e ordenação", () => {
  const clientes = [cli("prometeu"), cli("parado"), cli("recente"), cli("limite", 1000), cli("quitado"), cli("quebrou")];
  const lancs = [
    l("prometeu", "fiado", 3000, "2026-11-25"),
    l("parado", "fiado", 9000, "2026-11-01"),
    l("recente", "fiado", 9000, "2026-11-01"),
    l("recente", "pagamento", 1000, "2026-11-20"),
    l("limite", "fiado", 2000, "2026-11-26"),
    l("quitado", "fiado", 5000, "2026-10-01"),
    l("quitado", "pagamento", 5000, "2026-10-05"),
    l("quebrou", "fiado", 1500, "2026-11-20"),
  ];
  const promessas: Promessa[] = [
    { id: "1", clienteId: "prometeu", dataPrometida: hoje, status: "aberta" },
    { id: "2", clienteId: "quebrou", dataPrometida: "2026-11-25", status: "quebrada" },
  ];
  const r = cobrarHoje({ clientes, lancs, promessas, hoje });
  assert.deepEqual(
    r.map((x) => [x.cliente.id, x.saldoCentavos, x.motivos]),
    [
      ["prometeu", 3000, ["prometeu_hoje"]],
      ["parado", 9000, ["parado"]],
      ["limite", 2000, ["acima_limite"]],
      ["quebrou", 1500, ["promessa_vencida"]],
    ],
  );
});
