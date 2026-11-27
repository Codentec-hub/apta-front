// Tipos e utilidades do Financeiro do escritório.
import dayjs from "dayjs";

export type TipoLancamento = "PAGAR" | "RECEBER";
export type Situacao = "ABERTO" | "VENCIDO" | "PAGO" | "CANCELADO";

type Cor = "default" | "primary" | "secondary" | "error" | "info" | "success" | "warning";

export const SITUACAO: Record<Situacao, { rotulo: string; rotuloPagar: string; rotuloReceber: string; cor: Cor }> = {
	ABERTO: { rotulo: "Em aberto", rotuloPagar: "A pagar", rotuloReceber: "A receber", cor: "info" },
	VENCIDO: { rotulo: "Vencido", rotuloPagar: "Vencido", rotuloReceber: "Vencido", cor: "error" },
	PAGO: { rotulo: "Pago", rotuloPagar: "Pago", rotuloReceber: "Recebido", cor: "success" },
	CANCELADO: { rotulo: "Cancelado", rotuloPagar: "Cancelado", rotuloReceber: "Cancelado", cor: "default" },
};

export const rotuloSituacao = (s: Situacao, tipo: TipoLancamento) =>
	tipo === "PAGAR" ? SITUACAO[s].rotuloPagar : SITUACAO[s].rotuloReceber;

export interface ClienteResumo {
	id: string;
	razaoSocial: string;
	nomeFantasia: string | null;
	codigo: number;
	cnpj: string;
}

export const nomeCliente = (c: Pick<ClienteResumo, "razaoSocial" | "nomeFantasia">) => c.nomeFantasia || c.razaoSocial;

export interface Lancamento {
	id: string;
	tipo: TipoLancamento;
	descricao: string;
	categoria: string | null;
	valor: number;
	valorPago: number | null;
	vencimento: string;
	liquidadoEm: string | null;
	competencia: string;
	fornecedor: string | null;
	documento: string | null;
	observacoes: string | null;
	formaPagamento: string | null;
	canceladoEm: string | null;
	motivoCancelamento: string | null;
	origem: "MANUAL" | "HONORARIO";
	grupoId: string | null;
	parcela: number | null;
	totalParcelas: number | null;
	situacao: Situacao;
	createdAt: string;
	cliente: ClienteResumo | null;
	categoriaFinanceira: { id: string; nome: string; grupoDre: string } | null;
	conta: { id: string; nome: string } | null;
	clienteId: string | null;
	categoriaId: string | null;
	contaId: string | null;
}

export interface Categoria {
	id: string;
	nome: string;
	tipo: TipoLancamento;
	grupoDre: string;
	ativa: boolean;
	lancamentos: number;
}

export interface Conta {
	id: string;
	nome: string;
	tipo: "banco" | "caixa" | "outro";
	ativa: boolean;
	saldoInicial: number;
	saldoInicialEm: string | null;
	saldo: number;
}

export interface ConfiguracaoFinanceiro {
	gerarHonorariosAuto: boolean;
	diaGeracao: number;
	diaVencimentoPadrao: number;
	descricaoHonorario: string;
	categoriaHonorarioId: string | null;
	contaPadraoId: string | null;
}

export const FORMAS_PAGAMENTO = [
	"Pix",
	"Boleto",
	"Transferência",
	"Cartão de crédito",
	"Cartão de débito",
	"Dinheiro",
	"Débito automático",
];

const MOEDA = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const brl = (v: number | null | undefined) => MOEDA.format(v ?? 0);

/** "2026-11-05" → "05/11/2026" */
export const dataBr = (dia: string | null | undefined) =>
	dia ? `${dia.slice(8, 10)}/${dia.slice(5, 7)}/${dia.slice(0, 4)}` : "—";

/** "2026-11" → "11/2026" */
export const competenciaBr = (c: string) => `${c.slice(5, 7)}/${c.slice(0, 4)}`;

/** "2026-11" → "novembro de 2026" */
export const mesPorExtenso = (c: string) => {
	const t = dayjs(`${c}-01`).locale("pt-br").format("MMMM [de] YYYY");
	return t.charAt(0).toUpperCase() + t.slice(1);
};

export const hojeIso = () => dayjs().format("YYYY-MM-DD");
export const mesAtual = () => dayjs().format("YYYY-MM");
export const somarMes = (c: string, n: number) => dayjs(`${c}-01`).add(n, "month").format("YYYY-MM");

/** Valor digitado ("1.234,56", "1234.56") → número; null se inválido. */
export function lerValor(texto: string): number | null {
	const t = texto.trim().replaceAll(/\s|R\$/g, "");
	if (!t) return null;
	const normal = t.includes(",") ? t.replaceAll(".", "").replace(",", ".") : t;
	const n = Number(normal);
	return Number.isFinite(n) ? n : null;
}

function celulaCsv(v: string | number | null | undefined): string {
	if (v === null || v === undefined) return "";
	const t = typeof v === "number" ? String(v).replace(".", ",") : v;
	return /[;"\n]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t;
}

/** Baixa uma tabela como CSV (abre no Excel em português). */
export function baixarCsv(nome: string, linhas: (string | number | null | undefined)[][]): void {
	const csv = "\uFEFF" + linhas.map((l) => l.map((c) => celulaCsv(c)).join(";")).join("\r\n");
	const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
	const a = document.createElement("a");
	a.href = url;
	a.download = nome;
	a.click();
	URL.revokeObjectURL(url);
}
