import { test } from "node:test";
import assert from "node:assert/strict";
import { buscarClientes, chaveNome } from "./clientes.ts";
import type { Cliente } from "./tipos.ts";

const c = (id: string, nome: string): Cliente => ({ id, nome, telefone: null, limiteCentavos: null });
const clientes = [c("1", "Maria do Bar"), c("2", "Maria Silva"), c("3", "João")];

test("chaveNome normaliza", () => {
  assert.equal(chaveNome("  Zé  da Silva "), "ze da silva");
});

test("buscarClientes", () => {
  assert.deepEqual(buscarClientes("maria", clientes).map((x) => x.id), ["1", "2"]);
  assert.deepEqual(buscarClientes("Maria Silva", clientes).map((x) => x.id), ["2"]);
  assert.deepEqual(buscarClientes("joao", clientes).map((x) => x.id), ["3"]);
  assert.deepEqual(buscarClientes("Pedro", clientes), []);
  assert.deepEqual(buscarClientes("   ", clientes), []);
});

test("igualdade exata vence prefixo", () => {
  const cs = [c("1", "Maria"), c("2", "Maria Silva")];
  assert.deepEqual(buscarClientes("maria", cs).map((x) => x.id), ["1"]);
});
