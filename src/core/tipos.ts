export type TipoLancamento = "venda" | "despesa" | "fiado" | "pagamento";
export type Forma = "dinheiro" | "pix" | "cartao";

export type Cliente = {
  id: string;
  nome: string;
  telefone: string | null;
  limiteCentavos: number | null;
};

export type Lancamento = {
  id: string;
  tipo: TipoLancamento;
  valorCentavos: number;
  clienteId: string | null;
  forma: Forma | null;
  descricao: string | null;
  /** Dia do lançamento, "AAAA-MM-DD" (fuso de São Paulo). */
  data: string;
  criadoEm: Date;
};

export type LinhaCaderno = {
  lancamento: Lancamento;
  quitado: boolean;
  quitadoEm: string | null;
  /** Quanto ainda falta pagar deste fiado (0 se quitado ou se for pagamento). */
  restaCentavos: number;
};
