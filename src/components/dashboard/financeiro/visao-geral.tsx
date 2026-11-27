"use client";

import * as React from "react";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Grid from "@mui/material/Grid";
import IconButton from "@mui/material/IconButton";
import LinearProgress from "@mui/material/LinearProgress";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { CaretLeftIcon } from "@phosphor-icons/react/dist/ssr/CaretLeft";
import { CaretRightIcon } from "@phosphor-icons/react/dist/ssr/CaretRight";

import { api } from "@/lib/api";
import {
	brl,
	dataBr,
	mesAtual,
	mesPorExtenso,
	nomeCliente,
	somarMes,
	type ClienteResumo,
	type TipoLancamento,
} from "@/lib/financeiro";

interface Lado {
	previsto: number;
	realizado: number;
	emAberto: number;
	vencido: number;
	quantidade: number;
}

interface Resumo {
	competencia: string;
	receber: Lado;
	pagar: Lado;
	caixaDoMes: { entradas: number; saidas: number; resultado: number };
	vencidos: { receber: number; receberQtd: number; pagar: number; pagarQtd: number };
	contas: { id: string; nome: string; saldo: number; ativa: boolean }[];
	saldoTotal: number;
	saldoSemConta: number;
	proximos: {
		id: string;
		tipo: TipoLancamento;
		descricao: string;
		valor: number;
		vencimento: string;
		cliente: ClienteResumo | null;
		fornecedor: string | null;
	}[];
	despesasPorCategoria: { nome: string; valor: number }[];
}

interface Props {
	versao: number;
	onIrPara: (aba: string, filtro?: { tipo?: TipoLancamento; situacao?: string }) => void;
}

function Indicador({
	titulo,
	valor,
	detalhe,
	cor,
}: {
	titulo: string;
	valor: number;
	detalhe?: React.ReactNode;
	cor?: string;
}) {
	return (
		<Card variant="outlined" sx={{ height: "100%" }}>
			<CardContent>
				<Typography variant="overline" color="text.secondary">
					{titulo}
				</Typography>
				<Typography variant="h5" sx={{ color: cor }}>
					{brl(valor)}
				</Typography>
				{detalhe ? (
					<Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
						{detalhe}
					</Typography>
				) : null}
			</CardContent>
		</Card>
	);
}

function Progresso({ feito, total, cor }: { feito: number; total: number; cor: "success" | "error" }) {
	const pct = total > 0 ? Math.min(100, (feito / total) * 100) : 0;
	return <LinearProgress variant="determinate" value={pct} color={cor} sx={{ height: 8, borderRadius: 4, mt: 1 }} />;
}

export function VisaoGeral({ versao, onIrPara }: Props): React.JSX.Element {
	const [mes, setMes] = React.useState(mesAtual());
	const [r, setR] = React.useState<Resumo | null>(null);

	React.useEffect(() => {
		api<Resumo>(`/financeiro/resumo?mes=${mes}`)
			.then(setR)
			.catch(() => setR(null));
	}, [mes, versao]);

	if (!r) return <LinearProgress />;
	const maiorDespesa = r.despesasPorCategoria[0]?.valor ?? 0;

	return (
		<Stack spacing={3}>
			<Stack direction="row" sx={{ alignItems: "center" }}>
				<IconButton onClick={() => setMes((m) => somarMes(m, -1))} aria-label="Mês anterior">
					<CaretLeftIcon />
				</IconButton>
				<Typography variant="h6" sx={{ minWidth: 200, textAlign: "center" }}>
					{mesPorExtenso(mes)}
				</Typography>
				<IconButton onClick={() => setMes((m) => somarMes(m, 1))} aria-label="Próximo mês">
					<CaretRightIcon />
				</IconButton>
			</Stack>

			<Grid container spacing={2}>
				<Grid size={{ xs: 12, sm: 6, lg: 3 }}>
					<Indicador
						titulo="Saldo atual (todas as contas)"
						valor={r.saldoTotal}
						cor={r.saldoTotal < 0 ? "error.main" : undefined}
					/>
				</Grid>
				<Grid size={{ xs: 12, sm: 6, lg: 3 }}>
					<Indicador
						titulo="Resultado de caixa do mês"
						valor={r.caixaDoMes.resultado}
						cor={r.caixaDoMes.resultado < 0 ? "error.main" : "success.main"}
						detalhe={`Entrou ${brl(r.caixaDoMes.entradas)} · saiu ${brl(r.caixaDoMes.saidas)}`}
					/>
				</Grid>
				<Grid size={{ xs: 12, sm: 6, lg: 3 }}>
					<Indicador
						titulo="Vencido a receber"
						valor={r.vencidos.receber}
						cor={r.vencidos.receber > 0 ? "error.main" : undefined}
						detalhe={
							r.vencidos.receberQtd > 0 ? (
								<Link component="button" variant="body2" onClick={() => onIrPara("inadimplencia")}>
									{r.vencidos.receberQtd} cobrança(s) em atraso · ver inadimplência
								</Link>
							) : (
								"Nenhuma cobrança em atraso"
							)
						}
					/>
				</Grid>
				<Grid size={{ xs: 12, sm: 6, lg: 3 }}>
					<Indicador
						titulo="Vencido a pagar"
						valor={r.vencidos.pagar}
						cor={r.vencidos.pagar > 0 ? "warning.main" : undefined}
						detalhe={
							r.vencidos.pagarQtd > 0 ? (
								<Link
									component="button"
									variant="body2"
									onClick={() => onIrPara("lancamentos", { tipo: "PAGAR", situacao: "VENCIDO" })}
								>
									{r.vencidos.pagarQtd} conta(s) atrasada(s) · ver
								</Link>
							) : (
								"Nenhuma conta atrasada"
							)
						}
					/>
				</Grid>

				<Grid size={{ xs: 12, md: 6 }}>
					<Card variant="outlined" sx={{ height: "100%" }}>
						<CardContent>
							<Typography variant="subtitle1">Receitas do mês</Typography>
							<Typography variant="h5" color="success.main">
								{brl(r.receber.realizado)}{" "}
								<Typography component="span" color="text.secondary">
									de {brl(r.receber.previsto)}
								</Typography>
							</Typography>
							<Progresso feito={r.receber.realizado} total={r.receber.previsto} cor="success" />
							<Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
								Em aberto {brl(r.receber.emAberto)}
								{r.receber.vencido > 0 ? ` · ${brl(r.receber.vencido)} já vencido` : ""}
							</Typography>
						</CardContent>
					</Card>
				</Grid>
				<Grid size={{ xs: 12, md: 6 }}>
					<Card variant="outlined" sx={{ height: "100%" }}>
						<CardContent>
							<Typography variant="subtitle1">Despesas do mês</Typography>
							<Typography variant="h5" color="error.main">
								{brl(r.pagar.realizado)}{" "}
								<Typography component="span" color="text.secondary">
									de {brl(r.pagar.previsto)}
								</Typography>
							</Typography>
							<Progresso feito={r.pagar.realizado} total={r.pagar.previsto} cor="error" />
							<Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
								Em aberto {brl(r.pagar.emAberto)}
								{r.pagar.vencido > 0 ? ` · ${brl(r.pagar.vencido)} já vencido` : ""}
							</Typography>
						</CardContent>
					</Card>
				</Grid>

				<Grid size={{ xs: 12, md: 4 }}>
					<Card variant="outlined" sx={{ height: "100%" }}>
						<CardContent>
							<Typography variant="subtitle1" sx={{ mb: 1 }}>
								Contas
							</Typography>
							<Stack spacing={1}>
								{r.contas
									.filter((c) => c.ativa || c.saldo !== 0)
									.map((c) => (
										<Stack key={c.id} direction="row" sx={{ justifyContent: "space-between" }}>
											<Typography variant="body2">{c.nome}</Typography>
											<Typography
												variant="body2"
												sx={{ fontWeight: 600, color: c.saldo < 0 ? "error.main" : undefined }}
											>
												{brl(c.saldo)}
											</Typography>
										</Stack>
									))}
								{r.saldoSemConta === 0 ? null : (
									<Stack direction="row" sx={{ justifyContent: "space-between" }}>
										<Typography variant="body2" color="text.secondary">
											Baixas sem conta
										</Typography>
										<Typography variant="body2" color="text.secondary">
											{brl(r.saldoSemConta)}
										</Typography>
									</Stack>
								)}
							</Stack>
						</CardContent>
					</Card>
				</Grid>
				<Grid size={{ xs: 12, md: 4 }}>
					<Card variant="outlined" sx={{ height: "100%" }}>
						<CardContent>
							<Typography variant="subtitle1" sx={{ mb: 1 }}>
								Vencem nos próximos 7 dias
							</Typography>
							{r.proximos.length === 0 ? (
								<Typography variant="body2" color="text.secondary">
									Nada vencendo.
								</Typography>
							) : (
								<Stack spacing={1}>
									{r.proximos.map((p) => (
										<Stack key={p.id} direction="row" sx={{ justifyContent: "space-between", gap: 1 }}>
											<Box sx={{ minWidth: 0 }}>
												<Typography variant="body2" noWrap>
													{p.descricao}
												</Typography>
												<Typography variant="caption" color="text.secondary" noWrap component="div">
													{dataBr(p.vencimento)} · {p.cliente ? nomeCliente(p.cliente) : (p.fornecedor ?? "")}
												</Typography>
											</Box>
											<Typography
												variant="body2"
												sx={{ whiteSpace: "nowrap", color: p.tipo === "RECEBER" ? "success.main" : "error.main" }}
											>
												{p.tipo === "PAGAR" ? "−" : ""}
												{brl(p.valor)}
											</Typography>
										</Stack>
									))}
								</Stack>
							)}
						</CardContent>
					</Card>
				</Grid>
				<Grid size={{ xs: 12, md: 4 }}>
					<Card variant="outlined" sx={{ height: "100%" }}>
						<CardContent>
							<Typography variant="subtitle1" sx={{ mb: 1 }}>
								Despesas por categoria
							</Typography>
							{r.despesasPorCategoria.length === 0 ? (
								<Typography variant="body2" color="text.secondary">
									Sem despesas no mês.
								</Typography>
							) : (
								<Stack spacing={1.25}>
									{r.despesasPorCategoria.slice(0, 8).map((d) => (
										<Box key={d.nome}>
											<Stack direction="row" sx={{ justifyContent: "space-between", gap: 1 }}>
												<Typography variant="body2" noWrap>
													{d.nome}
												</Typography>
												<Typography variant="body2" sx={{ whiteSpace: "nowrap" }}>
													{brl(d.valor)}
												</Typography>
											</Stack>
											<LinearProgress
												variant="determinate"
												value={maiorDespesa ? (d.valor / maiorDespesa) * 100 : 0}
												sx={{ height: 6, borderRadius: 3 }}
											/>
										</Box>
									))}
								</Stack>
							)}
						</CardContent>
					</Card>
				</Grid>
			</Grid>
		</Stack>
	);
}
