"use client";
import { useActionState } from "react";
import { cadastrarNegocio } from "../acoes";

export function FormBemVindo() {
  const [estado, acao, enviando] = useActionState(cadastrarNegocio, { erros: {} as Record<string, string> });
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
      <div className="campo">
        <label htmlFor="chavePix">Chave Pix (opcional)</label>
        <input id="chavePix" name="chavePix" type="text" placeholder="CPF, celular, e-mail ou chave aleatória" maxLength={77} />
        <span className="dica">É ela que vai no Pix das cobranças. O dinheiro cai direto na sua conta.</span>
      </div>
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
