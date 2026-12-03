export type TipoChave = "vazia" | "cpf" | "cnpj" | "celular" | "email" | "aleatoria" | "desconhecida";

export type ChaveDetectada = {
  tipo: TipoChave;
  /** A chave no formato que vai dentro do Pix (sem pontuação, celular com +55). */
  chave: string;
  /** Como mostrar para a pessoa (com pontuação). */
  exibicao: string;
  valida: boolean;
  /** Nome do tipo para a tela. */
  rotulo: string;
  /** Explica o que falta quando ainda não é válida. */
  dica?: string;
};

const ROTULO: Record<TipoChave, string> = {
  vazia: "",
  cpf: "CPF",
  cnpj: "CNPJ",
  celular: "Celular",
  email: "E-mail",
  aleatoria: "Chave aleatória",
  desconhecida: "Chave",
};

function digitoMod11(base: string, pesoInicial: number, pesoMax?: number): number {
  let soma = 0;
  let peso = pesoInicial;
  for (const d of base) {
    soma += Number(d) * peso;
    peso--;
    if (pesoMax && peso < 2) peso = pesoMax;
  }
  const r = soma % 11;
  return r < 2 ? 0 : 11 - r;
}

export function cpfValido(d: string): boolean {
  if (!/^\d{11}$/.test(d) || /^(\d)\1{10}$/.test(d)) return false;
  const d1 = digitoMod11(d.slice(0, 9), 10);
  const d2 = digitoMod11(d.slice(0, 10), 11);
  return d1 === Number(d[9]) && d2 === Number(d[10]);
}

export function cnpjValido(d: string): boolean {
  if (!/^\d{14}$/.test(d) || /^(\d)\1{13}$/.test(d)) return false;
  const d1 = digitoMod11(d.slice(0, 12), 5, 9);
  const d2 = digitoMod11(d.slice(0, 13), 6, 9);
  return d1 === Number(d[12]) && d2 === Number(d[13]);
}

function celularValido(nacional: string): boolean {
  // DDD (11–99, sem zero) + 9 dígitos começando com 9, ou fixo de 8 dígitos
  return /^[1-9][1-9](9\d{8}|[2-5]\d{7})$/.test(nacional);
}

const fmtCpf = (d: string) => d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
const fmtCnpj = (d: string) => d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
const fmtCel = (n: string) =>
  n.length === 11 ? n.replace(/^(\d{2})(\d{5})(\d{4})$/, "($1) $2-$3") : n.replace(/^(\d{2})(\d{4})(\d{4})$/, "($1) $2-$3");

function resultado(tipo: TipoChave, chave: string, exibicao: string, valida: boolean, dica?: string): ChaveDetectada {
  return { tipo, chave, exibicao, valida, rotulo: ROTULO[tipo], dica: valida ? undefined : dica };
}

function celular(nacional: string): ChaveDetectada {
  const ok = celularValido(nacional);
  return resultado("celular", "+55" + nacional, ok ? fmtCel(nacional) : nacional, ok, "Coloque o DDD e o número, ex.: (83) 99999-0000");
}

/** Reconhece o tipo de chave Pix enquanto a pessoa digita e devolve a forma certa de usar. */
export function detectarChave(texto: string): ChaveDetectada {
  const t = texto.trim();
  if (!t) return resultado("vazia", "", "", false);

  if (t.includes("@")) {
    const e = t.toLowerCase();
    const ok = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(e) && e.length <= 77;
    return resultado("email", e, e, ok, "Confira o e-mail, ex.: nome@gmail.com");
  }

  const hex = t.replace(/-/g, "");
  if (/[a-f]/i.test(t) && /^[0-9a-f-]+$/i.test(t)) {
    const ok = /^[0-9a-f]{32}$/i.test(hex) && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t);
    return resultado("aleatoria", t.toLowerCase(), t.toLowerCase(), ok, "A chave aleatória tem 32 letras e números com hífens");
  }

  if (!/^[\d\s().+\-/]+$/.test(t)) {
    return resultado("desconhecida", t, t, false, "Use CPF, CNPJ, celular, e-mail ou chave aleatória");
  }

  const d = t.replace(/\D/g, "");
  const pareceTelefone = t.startsWith("+") || /[()\s]/.test(t);
  const pareceDocumento = /[./]/.test(t);

  if (pareceTelefone && !pareceDocumento) {
    const nacional = d.startsWith("55") && d.length >= 12 ? d.slice(2) : d;
    return celular(nacional);
  }
  if (d.length === 14 || t.includes("/")) {
    const ok = cnpjValido(d);
    return resultado("cnpj", d, ok ? fmtCnpj(d) : t, ok, "Confira os 14 números do CNPJ");
  }
  if (pareceDocumento) {
    const ok = cpfValido(d);
    return resultado("cpf", d, ok ? fmtCpf(d) : t, ok, "Confira os 11 números do CPF");
  }
  if (d.length === 11 && cpfValido(d)) return resultado("cpf", d, fmtCpf(d), true);
  if (d.length === 13 && d.startsWith("55")) return celular(d.slice(2));
  if (d.length === 10 || d.length === 11) return celular(d);
  return resultado("desconhecida", d, t, false, "Faltam números: CPF tem 11, CNPJ tem 14, celular tem DDD + 9");
}
