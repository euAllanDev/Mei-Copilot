import { test } from "node:test";
import assert from "node:assert/strict";
import { atualizarPromessas, type Promessa } from "./promessas.ts";

const p = (clienteId: string, dataPrometida: string, status: Promessa["status"] = "aberta"): Promessa => ({ id: clienteId + dataPrometida, clienteId, dataPrometida, status });

test("atualizarPromessas", () => {
  const saldos = new Map([["a", 0], ["b", 500], ["c", 500]]);
  const r = atualizarPromessas([p("a", "2026-11-30"), p("b", "2026-11-26"), p("c", "2026-11-27"), p("b", "2026-11-01", "cumprida")], saldos, "2026-11-27");
  assert.deepEqual(r.map((x) => x.status), ["cumprida", "quebrada", "aberta", "cumprida"]);
});
