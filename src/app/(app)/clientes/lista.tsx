"use client";
import Link from "next/link";
import { useState } from "react";
import { chaveNome } from "@/core/clientes.ts";
import { formatarReais } from "@/core/dinheiro.ts";

export function ListaClientes({ itens }: { itens: { id: string; nome: string; saldo: number }[] }) {
  const [busca, setBusca] = useState("");
  const k = chaveNome(busca);
  const filtrados = k ? itens.filter((i) => chaveNome(i.nome).includes(k)) : itens;
  return (
    <>
      <input type="search" placeholder="Buscar cliente" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar cliente" />
      <section className="card">
        {itens.length === 0 ? (
          <div className="pilha">
            <p className="muted">Nenhum cliente ainda. Eles aparecem aqui quando você anota um fiado.</p>
            <Link className="btn" href="/anotar">Anotar um fiado</Link>
          </div>
        ) : filtrados.length === 0 ? (
          <p className="muted">Ninguém com esse nome.</p>
        ) : (
          <div className="lista">
            {filtrados.map((i) => (
              <Link key={i.id} href={`/clientes/${i.id}`} className="item-cliente">
                <span className="nome">{i.nome}</span>
                {i.saldo > 0 ? <span className="valor rosa">{formatarReais(i.saldo)}</span>
                  : i.saldo < 0 ? <span className="valor verde">crédito {formatarReais(-i.saldo)}</span>
                  : <span className="etiqueta verde">em dia</span>}
              </Link>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
