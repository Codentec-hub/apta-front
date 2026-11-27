"use client";

import * as React from "react";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import FormControlLabel from "@mui/material/FormControlLabel";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TablePagination from "@mui/material/TablePagination";
import TableRow from "@mui/material/TableRow";
import Tabs from "@mui/material/Tabs";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { CaretLeftIcon } from "@phosphor-icons/react/dist/ssr/CaretLeft";
import { CaretRightIcon } from "@phosphor-icons/react/dist/ssr/CaretRight";
import { CheckIcon } from "@phosphor-icons/react/dist/ssr/Check";
import { DotsThreeVerticalIcon } from "@phosphor-icons/react/dist/ssr/DotsThreeVertical";
import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/ssr/DownloadSimple";
import { MagnifyingGlassIcon } from "@phosphor-icons/react/dist/ssr/MagnifyingGlass";
import { PlusIcon } from "@phosphor-icons/react/dist/ssr/Plus";
import dayjs from "dayjs";

import { api } from "@/lib/api";
import {
	baixarCsv,
	brl,
	competenciaBr,
	dataBr,
	mesAtual,
	mesPorExtenso,
	nomeCliente,
	rotuloSituacao,
	SITUACAO,
	somarMes,
	type Categoria,
	type ClienteResumo,
	type Conta,
	type Lancamento,
	type TipoLancamento,
} from "@/lib/financeiro";

import { BaixaDialog } from "./baixa-dialog";
import { LancamentoFormDialog } from "./lancamento-form-dialog";

interface Props {
	categorias: Categoria[];
	contas: Conta[];
	clientes: ClienteResumo[];
	versao: number;
	onMudou: (texto: string, erro?: boolean) => void;
	/** Filtro inicial vindo de outra aba (ex.: "vencidos a receber"). */
	filtroInicial?: { tipo?: TipoLancamento | ""; situacao?: string; clienteId?: string } | null;
}

interface Resposta {
	lancamentos: Lancamento[];
	total: number;
	totais: {
		receber: number;
		recebido: number;
		receberEmAberto: number;
		pagar: number;
		pago: number;
		pagarEmAberto: number;
	};
}

type Confirmacao = { acao: "cancelar" | "excluir" | "estornar"; lancamento: Lancamento } | null;

const fimDoMes = (c: string) => dayjs(`${c}-01`).endOf("month").format("YYYY-MM-DD");

export function Lancamentos({
	categorias,
	contas,
	clientes,
	versao,
	onMudou,
	filtroInicial,
}: Props): React.JSX.Element {
	const [tipo, setTipo] = React.useState<TipoLancamento | "">(filtroInicial?.tipo ?? "");
	const [situacao, setSituacao] = React.useState(filtroInicial?.situacao ?? "");
	const [mes, setMes] = React.useState<string | null>(filtroInicial?.situacao === "VENCIDO" ? null : mesAtual());
	const [busca, setBusca] = React.useState("");
	const [categoriaId, setCategoriaId] = React.useState("");
	const [contaId, setContaId] = React.useState("");
	const [clienteId, setClienteId] = React.useState(filtroInicial?.clienteId ?? "");
	const [pagina, setPagina] = React.useState(0);
	const [porPagina, setPorPagina] = React.useState(50);
	const [dados, setDados] = React.useState<Resposta | null>(null);
	const [selecionados, setSelecionados] = React.useState<Set<string>>(new Set());
	const [form, setForm] = React.useState<{ aberto: boolean; lancamento: Lancamento | null; tipo: TipoLancamento }>({
		aberto: false,
		lancamento: null,
		tipo: "PAGAR",
	});
	const [baixa, setBaixa] = React.useState<Lancamento[]>([]);
	const [menu, setMenu] = React.useState<{ el: HTMLElement; lancamento: Lancamento } | null>(null);
	const [confirmar, setConfirmar] = React.useState<Confirmacao>(null);
	const [seguintes, setSeguintes] = React.useState(false);
	const [interno, setInterno] = React.useState(0);

	React.useEffect(() => {
		if (!filtroInicial) return;
		setTipo(filtroInicial.tipo ?? "");
		setSituacao(filtroInicial.situacao ?? "");
		setClienteId(filtroInicial.clienteId ?? "");
		if (filtroInicial.situacao === "VENCIDO" || filtroInicial.clienteId) setMes(null);
		setPagina(0);
	}, [filtroInicial]);

	const consulta = React.useMemo(() => {
		const q = new URLSearchParams({ pagina: String(pagina), porPagina: String(porPagina) });
		if (tipo) q.set("tipo", tipo);
		if (situacao) q.set("situacao", situacao);
		if (mes) {
			q.set("de", `${mes}-01`);
			q.set("ate", fimDoMes(mes));
		}
		if (busca.trim()) q.set("busca", busca.trim());
		if (categoriaId) q.set("categoriaId", categoriaId);
		if (contaId) q.set("contaId", contaId);
		if (clienteId) q.set("clienteId", clienteId);
		return q;
	}, [tipo, situacao, mes, busca, categoriaId, contaId, clienteId, pagina, porPagina]);

	React.useEffect(() => {
		const t = setTimeout(
			() => {
				api<Resposta>(`/financeiro/lancamentos?${consulta.toString()}`)
					.then((r) => {
						setDados(r);
						setSelecionados(new Set());
					})
					.catch((error: unknown) => onMudou(error instanceof Error ? error.message : "Erro ao carregar", true));
			},
			busca ? 250 : 0
		);
		return () => clearTimeout(t);
		// eslint-disable-next-line react-hooks/exhaustive-deps -- onMudou é estável o bastante
	}, [consulta, versao, interno]);

	const recarregar = (texto: string, erro?: boolean) => {
		setInterno((v) => v + 1);
		onMudou(texto, erro);
	};

	async function exportar(): Promise<void> {
		const q = new URLSearchParams(consulta);
		q.set("pagina", "0");
		q.set("porPagina", "500");
		const r = await api<Resposta>(`/financeiro/lancamentos?${q.toString()}`);
		baixarCsv(`lancamentos-${mes ?? "todos"}.csv`, [
			[
				"Tipo",
				"Situação",
				"Vencimento",
				"Competência",
				"Descrição",
				"Cliente/Fornecedor",
				"Categoria",
				"Conta",
				"Valor",
				"Pago em",
				"Valor pago",
				"Forma",
				"Documento",
			],
			...r.lancamentos.map((l) => [
				l.tipo === "RECEBER" ? "Receber" : "Pagar",
				rotuloSituacao(l.situacao, l.tipo),
				dataBr(l.vencimento),
				competenciaBr(l.competencia),
				l.descricao,
				l.cliente ? nomeCliente(l.cliente) : l.fornecedor,
				l.categoriaFinanceira?.nome ?? l.categoria,
				l.conta?.nome,
				l.valor,
				l.liquidadoEm ? dataBr(l.liquidadoEm) : "",
				l.liquidadoEm ? (l.valorPago ?? l.valor) : "",
				l.formaPagamento,
				l.documento,
			]),
		]);
		if (r.total > r.lancamentos.length)
			onMudou(
				`Exportados os primeiros ${r.lancamentos.length} de ${r.total}. Filtre por período para exportar o resto.`
			);
	}

	async function executar(): Promise<void> {
		if (!confirmar) return;
		const { acao, lancamento: l } = confirmar;
		try {
			if (acao === "estornar") {
				await api(`/financeiro/lancamentos/${l.id}/estornar`, { method: "POST" });
				recarregar("Baixa estornada: o lançamento voltou a ficar em aberto.");
			} else if (acao === "cancelar") {
				const r = await api<{ cancelados: number }>(`/financeiro/lancamentos/${l.id}/cancelar`, {
					method: "POST",
					body: JSON.stringify({ seguintes }),
				});
				recarregar(`${r.cancelados} lançamento(s) cancelado(s).`);
			} else {
				const r = await api<{ excluidos: number }>(
					`/financeiro/lancamentos/${l.id}${seguintes ? "?seguintes=1" : ""}`,
					{ method: "DELETE" }
				);
				recarregar(`${r.excluidos} lançamento(s) excluído(s).`);
			}
		} catch (error) {
			onMudou(error instanceof Error ? error.message : "Erro", true);
		}
		setConfirmar(null);
	}

	async function reativar(l: Lancamento): Promise<void> {
		try {
			await api(`/financeiro/lancamentos/${l.id}/reativar`, { method: "POST" });
			recarregar("Lançamento reativado.");
		} catch (error) {
			onMudou(error instanceof Error ? error.message : "Erro", true);
		}
	}

	const lista = dados?.lancamentos ?? [];
	const pendentesNaPagina = lista.filter((l) => l.situacao === "ABERTO" || l.situacao === "VENCIDO");
	const escolhidos = lista.filter((l) => selecionados.has(l.id));
	const alternar = (id: string) =>
		setSelecionados((s) => {
			const n = new Set(s);
			if (n.has(id)) n.delete(id);
			else n.add(id);
			return n;
		});

	return (
		<Stack spacing={2}>
			<Stack
				direction={{ xs: "column", md: "row" }}
				sx={{ justifyContent: "space-between", gap: 1.5, alignItems: { md: "center" } }}
			>
				<Stack direction="row" sx={{ alignItems: "center" }}>
					<IconButton onClick={() => setMes((m) => somarMes(m ?? mesAtual(), -1))} aria-label="Mês anterior">
						<CaretLeftIcon />
					</IconButton>
					<Typography variant="subtitle1" sx={{ minWidth: 170, textAlign: "center" }}>
						{mes ? mesPorExtenso(mes) : "Todo o período"}
					</Typography>
					<IconButton onClick={() => setMes((m) => somarMes(m ?? mesAtual(), 1))} aria-label="Próximo mês">
						<CaretRightIcon />
					</IconButton>
					<Button size="small" onClick={() => setMes((m) => (m ? null : mesAtual()))}>
						{mes ? "Ver todo o período" : "Voltar ao mês"}
					</Button>
				</Stack>
				<Stack direction="row" spacing={1}>
					<Button variant="outlined" startIcon={<DownloadSimpleIcon />} onClick={() => void exportar()}>
						Exportar
					</Button>
					<Button
						variant="contained"
						color="success"
						startIcon={<PlusIcon />}
						onClick={() => setForm({ aberto: true, lancamento: null, tipo: "RECEBER" })}
					>
						A receber
					</Button>
					<Button
						variant="contained"
						color="error"
						startIcon={<PlusIcon />}
						onClick={() => setForm({ aberto: true, lancamento: null, tipo: "PAGAR" })}
					>
						A pagar
					</Button>
				</Stack>
			</Stack>

			<Paper variant="outlined">
				<Stack sx={{ px: 2, pt: 1 }} spacing={1}>
					<Tabs
						value={tipo}
						onChange={(_e, v: TipoLancamento | "") => {
							setTipo(v);
							setPagina(0);
						}}
					>
						<Tab value="" label="Todos" />
						<Tab value="RECEBER" label="A receber" />
						<Tab value="PAGAR" label="A pagar" />
					</Tabs>
					<Stack direction={{ xs: "column", md: "row" }} spacing={1.5} sx={{ pb: 1.5 }}>
						<TextField
							size="small"
							placeholder="Buscar descrição, cliente, fornecedor ou documento"
							value={busca}
							onChange={(e) => {
								setBusca(e.target.value);
								setPagina(0);
							}}
							sx={{ flex: 2 }}
							slotProps={{
								input: {
									startAdornment: (
										<InputAdornment position="start">
											<MagnifyingGlassIcon />
										</InputAdornment>
									),
								},
							}}
						/>
						<TextField
							select
							size="small"
							label="Situação"
							value={situacao}
							onChange={(e) => {
								setSituacao(e.target.value);
								setPagina(0);
							}}
							sx={{ flex: 1, minWidth: 150 }}
						>
							<MenuItem value="">Todas (sem canceladas)</MenuItem>
							<MenuItem value="PENDENTE">Pendentes</MenuItem>
							<MenuItem value="ABERTO">Em aberto (no prazo)</MenuItem>
							<MenuItem value="VENCIDO">Vencidas</MenuItem>
							<MenuItem value="PAGO">Pagas / recebidas</MenuItem>
							<MenuItem value="CANCELADO">Canceladas</MenuItem>
						</TextField>
						<TextField
							select
							size="small"
							label="Categoria"
							value={categoriaId}
							onChange={(e) => {
								setCategoriaId(e.target.value);
								setPagina(0);
							}}
							sx={{ flex: 1, minWidth: 150 }}
						>
							<MenuItem value="">Todas</MenuItem>
							<MenuItem value="nenhum">Sem categoria</MenuItem>
							{categorias
								.filter((c) => !tipo || c.tipo === tipo)
								.map((c) => (
									<MenuItem key={c.id} value={c.id}>
										{c.nome}
									</MenuItem>
								))}
						</TextField>
						<TextField
							select
							size="small"
							label="Conta"
							value={contaId}
							onChange={(e) => {
								setContaId(e.target.value);
								setPagina(0);
							}}
							sx={{ flex: 1, minWidth: 130 }}
						>
							<MenuItem value="">Todas</MenuItem>
							{contas.map((c) => (
								<MenuItem key={c.id} value={c.id}>
									{c.nome}
								</MenuItem>
							))}
						</TextField>
						{clienteId ? (
							<Chip
								label={`Cliente: ${(() => {
									const c = clientes.find((x) => x.id === clienteId);
									return c ? nomeCliente(c) : "…";
								})()}`}
								onDelete={() => setClienteId("")}
								sx={{ alignSelf: "center" }}
							/>
						) : null}
					</Stack>
				</Stack>

				{dados ? (
					<Stack
						direction="row"
						sx={{ px: 2, py: 1, gap: 3, flexWrap: "wrap", bgcolor: "var(--mui-palette-background-level1)" }}
					>
						{tipo === "PAGAR" ? null : (
							<Typography variant="body2">
								A receber <strong>{brl(dados.totais.receber)}</strong> · recebido {brl(dados.totais.recebido)} · em
								aberto {brl(dados.totais.receberEmAberto)}
							</Typography>
						)}
						{tipo === "RECEBER" ? null : (
							<Typography variant="body2">
								A pagar <strong>{brl(dados.totais.pagar)}</strong> · pago {brl(dados.totais.pago)} · em aberto{" "}
								{brl(dados.totais.pagarEmAberto)}
							</Typography>
						)}
					</Stack>
				) : null}

				{escolhidos.length > 0 ? (
					<Stack
						direction="row"
						spacing={2}
						sx={{ px: 2, py: 1, alignItems: "center", bgcolor: "var(--mui-palette-primary-50)" }}
					>
						<Typography variant="body2">
							{escolhidos.length} selecionado(s) · {brl(escolhidos.reduce((s, l) => s + l.valor, 0))}
						</Typography>
						<Button size="small" variant="contained" startIcon={<CheckIcon />} onClick={() => setBaixa(escolhidos)}>
							Dar baixa
						</Button>
						<Button size="small" onClick={() => setSelecionados(new Set())}>
							Limpar
						</Button>
					</Stack>
				) : null}

				<TableContainer>
					<Table size="small">
						<TableHead>
							<TableRow>
								<TableCell padding="checkbox">
									<Checkbox
										size="small"
										disabled={pendentesNaPagina.length === 0}
										checked={pendentesNaPagina.length > 0 && pendentesNaPagina.every((l) => selecionados.has(l.id))}
										onChange={(e) =>
											setSelecionados(e.target.checked ? new Set(pendentesNaPagina.map((l) => l.id)) : new Set())
										}
									/>
								</TableCell>
								<TableCell>Vencimento</TableCell>
								<TableCell>Descrição</TableCell>
								<TableCell>Cliente / fornecedor</TableCell>
								<TableCell>Categoria</TableCell>
								<TableCell align="right">Valor</TableCell>
								<TableCell>Situação</TableCell>
								<TableCell align="right" />
							</TableRow>
						</TableHead>
						<TableBody>
							{dados && lista.length === 0 ? (
								<TableRow>
									<TableCell colSpan={8}>
										<Typography color="text.secondary" variant="body2" sx={{ fontStyle: "italic", py: 2 }}>
											Nenhum lançamento com esses filtros.
										</Typography>
									</TableCell>
								</TableRow>
							) : (
								lista.map((l) => {
									const pendente = l.situacao === "ABERTO" || l.situacao === "VENCIDO";
									return (
										<TableRow key={l.id} hover sx={{ opacity: l.situacao === "CANCELADO" ? 0.55 : 1 }}>
											<TableCell padding="checkbox">
												<Checkbox
													size="small"
													disabled={!pendente}
													checked={selecionados.has(l.id)}
													onChange={() => alternar(l.id)}
												/>
											</TableCell>
											<TableCell sx={{ whiteSpace: "nowrap" }}>
												<Typography variant="body2">{dataBr(l.vencimento)}</Typography>
												{l.liquidadoEm ? (
													<Typography variant="caption" color="success.main">
														{l.tipo === "RECEBER" ? "Recebido" : "Pago"} {dataBr(l.liquidadoEm)}
													</Typography>
												) : null}
											</TableCell>
											<TableCell>
												<Typography variant="body2" sx={{ fontWeight: 500 }}>
													{l.descricao}
												</Typography>
												<Typography variant="caption" color="text.secondary">
													{[
														l.tipo === "RECEBER" ? "Receita" : "Despesa",
														`comp. ${competenciaBr(l.competencia)}`,
														l.conta?.nome,
														l.documento,
													]
														.filter(Boolean)
														.join(" · ")}
												</Typography>
											</TableCell>
											<TableCell>{l.cliente ? nomeCliente(l.cliente) : (l.fornecedor ?? "—")}</TableCell>
											<TableCell>{l.categoriaFinanceira?.nome ?? l.categoria ?? "—"}</TableCell>
											<TableCell
												align="right"
												sx={{
													whiteSpace: "nowrap",
													color: l.tipo === "RECEBER" ? "success.main" : "error.main",
													fontWeight: 600,
												}}
											>
												{l.tipo === "PAGAR" ? "−" : ""}
												{brl(l.valor)}
												{l.valorPago !== null && l.valorPago !== l.valor ? (
													<Typography variant="caption" component="div" color="text.secondary">
														pago {brl(l.valorPago)}
													</Typography>
												) : null}
											</TableCell>
											<TableCell>
												<Tooltip title={l.motivoCancelamento ?? ""}>
													<Chip
														size="small"
														label={rotuloSituacao(l.situacao, l.tipo)}
														color={SITUACAO[l.situacao].cor}
													/>
												</Tooltip>
											</TableCell>
											<TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
												{pendente ? (
													<Button size="small" onClick={() => setBaixa([l])}>
														{l.tipo === "RECEBER" ? "Receber" : "Pagar"}
													</Button>
												) : null}
												<IconButton
													size="small"
													onClick={(e) => setMenu({ el: e.currentTarget, lancamento: l })}
													aria-label="Mais ações"
												>
													<DotsThreeVerticalIcon />
												</IconButton>
											</TableCell>
										</TableRow>
									);
								})
							)}
						</TableBody>
					</Table>
				</TableContainer>
				<TablePagination
					component="div"
					count={dados?.total ?? 0}
					page={pagina}
					rowsPerPage={porPagina}
					rowsPerPageOptions={[25, 50, 100, 200]}
					onPageChange={(_e, p) => setPagina(p)}
					onRowsPerPageChange={(e) => {
						setPorPagina(Number(e.target.value));
						setPagina(0);
					}}
					labelRowsPerPage="Por página"
					labelDisplayedRows={({ from, to, count }) => `${from}–${to} de ${count}`}
				/>
			</Paper>

			<Menu anchorEl={menu?.el} open={Boolean(menu)} onClose={() => setMenu(null)}>
				{menu && menu.lancamento.situacao !== "CANCELADO" ? (
					<MenuItem
						onClick={() => {
							setForm({ aberto: true, lancamento: menu.lancamento, tipo: menu.lancamento.tipo });
							setMenu(null);
						}}
					>
						Editar
					</MenuItem>
				) : null}
				{menu?.lancamento.situacao === "PAGO" ? (
					<MenuItem
						onClick={() => {
							setConfirmar({ acao: "estornar", lancamento: menu.lancamento });
							setMenu(null);
						}}
					>
						Estornar baixa
					</MenuItem>
				) : null}
				{menu && (menu.lancamento.situacao === "ABERTO" || menu.lancamento.situacao === "VENCIDO") ? (
					<MenuItem
						onClick={() => {
							setSeguintes(false);
							setConfirmar({ acao: "cancelar", lancamento: menu.lancamento });
							setMenu(null);
						}}
					>
						Cancelar
					</MenuItem>
				) : null}
				{menu?.lancamento.situacao === "CANCELADO" ? (
					<MenuItem
						onClick={() => {
							void reativar(menu.lancamento);
							setMenu(null);
						}}
					>
						Reativar
					</MenuItem>
				) : null}
				{menu && menu.lancamento.situacao !== "PAGO" && menu.lancamento.origem !== "HONORARIO" ? (
					<MenuItem
						sx={{ color: "error.main" }}
						onClick={() => {
							setSeguintes(false);
							setConfirmar({ acao: "excluir", lancamento: menu.lancamento });
							setMenu(null);
						}}
					>
						Excluir
					</MenuItem>
				) : null}
			</Menu>

			<Dialog open={Boolean(confirmar)} onClose={() => setConfirmar(null)} maxWidth="xs" fullWidth>
				<DialogTitle>
					{confirmar?.acao === "estornar"
						? "Estornar a baixa?"
						: confirmar?.acao === "cancelar"
							? "Cancelar lançamento?"
							: "Excluir lançamento?"}
				</DialogTitle>
				<DialogContent>
					<DialogContentText>
						{confirmar?.lancamento.descricao} · {brl(confirmar?.lancamento.valor)}
					</DialogContentText>
					<DialogContentText variant="body2" sx={{ mt: 1 }}>
						{confirmar?.acao === "estornar"
							? "O lançamento volta a ficar em aberto e sai do saldo da conta."
							: confirmar?.acao === "cancelar"
								? "Fica no histórico como cancelado e sai dos totais, da DRE e do fluxo de caixa."
								: "O lançamento é apagado de vez."}
					</DialogContentText>
					{confirmar && confirmar.acao !== "estornar" && confirmar.lancamento.grupoId ? (
						<FormControlLabel
							sx={{ mt: 1 }}
							control={<Checkbox checked={seguintes} onChange={(e) => setSeguintes(e.target.checked)} />}
							label="Este e os próximos em aberto da mesma série"
						/>
					) : null}
				</DialogContent>
				<DialogActions>
					<Button onClick={() => setConfirmar(null)}>Voltar</Button>
					<Button
						color={confirmar?.acao === "excluir" ? "error" : "primary"}
						variant="contained"
						onClick={() => void executar()}
					>
						Confirmar
					</Button>
				</DialogActions>
			</Dialog>

			<LancamentoFormDialog
				open={form.aberto}
				tipo={form.tipo}
				lancamento={form.lancamento}
				categorias={categorias}
				contas={contas}
				clientes={clientes}
				onClose={() => setForm((f) => ({ ...f, aberto: false }))}
				onSaved={(texto) => {
					setForm((f) => ({ ...f, aberto: false }));
					recarregar(texto);
				}}
			/>
			<BaixaDialog
				lancamentos={baixa}
				contas={contas}
				onClose={() => setBaixa([])}
				onDone={(texto) => {
					setBaixa([]);
					recarregar(texto);
				}}
			/>
		</Stack>
	);
}
