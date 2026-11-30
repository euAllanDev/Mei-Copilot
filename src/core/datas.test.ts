import { test } from "node:test";
import assert from "node:assert/strict";
import { diasEntre, hojeSP, somarDias, diaDaSemana } from "./datas.ts";

test("hojeSP usa o fuso de São Paulo", () => {
  assert.equal(hojeSP(new Date("2026-11-27T02:00:00Z")), "2026-11-26");
  assert.equal(hojeSP(new Date("2026-11-27T03:00:00Z")), "2026-11-27");
});

test("diasEntre e somarDias", () => {
  assert.equal(diasEntre("2026-11-01", "2026-11-16"), 15);
  assert.equal(diasEntre("2026-11-30", "2026-12-01"), 1);
  assert.equal(somarDias("2026-11-30", 1), "2026-12-01");
  assert.equal(somarDias("2026-01-01", -1), "2025-12-31");
});

test("diaDaSemana: 0 = domingo", () => {
  assert.equal(diaDaSemana("2026-11-27"), 5); // sexta
  assert.equal(diaDaSemana("2026-11-29"), 0); // domingo
});
