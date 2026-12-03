"use client";
import { useActionState, useState } from "react";
import { CampoChavePix } from "../componentes/campo-chave-pix";
import { cadastrarNegocio } from "../acoes";

export function FormBemVindo() {
  const [estado, acao, enviando] = useActionState(cadastrarNegocio, { erros: {} as Record<string, string> });
  const [chave, setChave] = useState("");
  return (
    <form action={acao} className="card">
      <div className="campo">
        <label htmlFor="nomeNegocio">Nome do negócio</label>
        <input id="nomeNegocio" name="nomeNegocio" type="text" placeholder="Mercearia do Zé" required maxLength={60} />
        {estado.erros.nomeNegocio && <span className="erro">{estado.erros.nomeNegocio}</span>}
      </div>
      <div className="campo">
        <label htmlFor="cidade">Cidade</label>
        <input id="cidade" name="cidade" type="text" placeholder="Esperança" required maxLength={40} />
      </div>
      <CampoChavePix id="chavePix" valor={chave} aoMudar={setChave} erro={estado.erros.chavePix} />
      <label className="check">
        <input type="checkbox" name="termo" required />
        <span>
          Entendo que este é um piloto gratuito. As frases que eu falar ou escrever para anotar passam por uma
          inteligência artificial gratuita (Groq), que pode usá-las para melhorar o serviço. Os dados dos meus
          clientes são meus e posso apagá-los quando quiser.
        </span>
      </label>
      {estado.erros.termo && <span className="erro">{estado.erros.termo}</span>}
      <button className="btn" disabled={enviando}>{enviando ? "Salvando…" : "Começar"}</button>
    </form>
  );
}
