"use client";

import * as React from "react";
import RouterLink from "next/link";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Grid from "@mui/material/Grid";
import IconButton from "@mui/material/IconButton";
import LinearProgress from "@mui/material/LinearProgress";
import Link from "@mui/material/Link";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { CaretLeftIcon } from "@phosphor-icons/react/dist/ssr/CaretLeft";
import { CaretRightIcon } from "@phosphor-icons/react/dist/ssr/CaretRight";

import { paths } from "@/paths";
import { api } from "@/lib/api";
import {
	brl,
	dataBr,
	mesAtual,
	mesPorExtenso,
	nomeCliente,
	rotuloSituacao,
	SITUACAO,
	somarMes,
	type ClienteResumo,
	type Conta,
	type Lancamento,
	type Situacao,
} from "@/lib/financeiro";

import { BaixaDialog } from "./baixa-dialog";

interface Linha {
	cliente: ClienteResumo;
	honorario: number;
	diaVencimento: number;
	lancamento: {
		id: string;
		valor: number;
		valorPago: number | null;
		vencimento: string;
		liquidadoEm: string | null;
		situacao: Situacao;
	} | null;
}

interface Resposta {
	competencia: string;
	linhas: Linha[];
	totais: {
		clientes: number;
		previsto: number;
		gerado: number;
		recebido: number;
		emAberto: number;
		vencidos: number;
		semCobranca: number;
	};
}

interface Props {
	contas: Conta[];
	versao: number;
	configAuto: { ativo: boolean; dia: number } | null;
	onMudou: (texto: string, erro?: boolean) => void;
}

export function Honorarios({ contas, versao, configAuto, onMudou }: Props): React.JSX.Element {
	const [mes, setMes] = React.useState(mesAtual());
	const [dados, setDados] = React.useState<Resposta | null>(null);
	const [gerando, setGerando] = React.useState(false);
	const [baixa, setBaixa] = React.useState<Lancamento[]>([]);
	const [interno, setInterno] = React.useState(0);

	React.useEffect(() => {
		api<Resposta>(`/financeiro/honorarios?competencia=${mes}`)
			.then(setDados)
			.catch((error: unknown) => onMudou(error instanceof Error ? error.message : "Erro ao carregar", true));
		// eslint-disable-next-line react-hooks/exhaustive-deps -- onMudou é estável o bastante
	}, [mes, versao, interno]);

	async function gerar(): Promise<void> {
		setGerando(true);
		try {
			const r = await api<{ criados: number; jaExistiam: number }>("/financeiro/honorarios/gerar", {
				method: "POST",
				body: JSON.stringify({ competencia: mes }),
			});
			setInterno((v) => v + 1);
			onMudou(
				r.criados
					? `${r.criados} cobrança(s) de honorário gerada(s).`
					: "Todas as cobranças deste mês já tinham sido geradas."
			);
		} catch (error) {
			onMudou(error instanceof Error ? error.message : "Erro ao gerar", true);
		} finally {
			setGerando(false);
		}
	}

	// Para a baixa, monta um "lançamento" mínimo a partir da linha.
	const comoLancamento = (l: Linha): Lancamento =>
		({
			id: l.lancamento!.id,
			tipo: "RECEBER",
			descricao: `Honorário ${nomeCliente(l.cliente)}`,
			valor: l.lancamento!.valor,
			contaId: null,
			formaPagamento: null,
		}) as unknown as Lancamento;

	const pendentes = (dados?.linhas ?? []).filter(
		(l) => l.lancamento && (l.lancamento.situacao === "ABERTO" || l.lancamento.situacao === "VENCIDO")
	);

	return (
		<Stack spacing={3}>
			<Stack
				direction={{ xs: "column", md: "row" }}
				sx={{ justifyContent: "space-between", gap: 1.5, alignItems: { md: "center" } }}
			>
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
				<Stack direction="row" spacing={1}>
					{pendentes.length > 1 ? (
						<Button variant="outlined" onClick={() => setBaixa(pendentes.map((l) => comoLancamento(l)))}>
							Receber todos os pendentes ({pendentes.length})
						</Button>
					) : null}
					<Button
						variant="contained"
						onClick={() => void gerar()}
						disabled={gerando || !dados || dados.totais.semCobranca === 0}
					>
						{dados && dados.totais.semCobranca > 0
							? `Gerar cobranças (${dados.totais.semCobranca})`
							: "Cobranças geradas"}
					</Button>
				</Stack>
			</Stack>

			<Alert severity="info" variant="outlined">
				O honorário de cada cliente fica no cadastro do cliente (valor e dia de vencimento).{" "}
				{configAuto?.ativo
					? `As cobranças do mês são geradas sozinhas no dia ${configAuto.dia}.`
					: 'A geração automática está desligada: use "Gerar cobranças" ou ligue em Configurações.'}{" "}
				<Link component={RouterLink} href={paths.dashboard.clientes}>
					Abrir clientes
				</Link>
			</Alert>

			{dados ? (
				<Grid container spacing={2}>
					{[
						["Clientes com honorário", String(dados.totais.clientes)],
						["Previsto no mês", brl(dados.totais.previsto)],
						["Recebido", brl(dados.totais.recebido)],
						[
							"Em aberto",
							`${brl(dados.totais.emAberto)}${dados.totais.vencidos ? ` · ${dados.totais.vencidos} vencido(s)` : ""}`,
						],
					].map(([t, v]) => (
						<Grid key={t} size={{ xs: 12, sm: 6, lg: 3 }}>
							<Card variant="outlined">
								<CardContent>
									<Typography variant="overline" color="text.secondary">
										{t}
									</Typography>
									<Typography variant="h6">{v}</Typography>
								</CardContent>
							</Card>
						</Grid>
					))}
				</Grid>
			) : (
				<LinearProgress />
			)}

			<Paper variant="outlined">
				<TableContainer>
					<Table size="small">
						<TableHead>
							<TableRow>
								<TableCell>Cliente</TableCell>
								<TableCell align="right">Honorário</TableCell>
								<TableCell>Vencimento</TableCell>
								<TableCell>Situação</TableCell>
								<TableCell align="right" />
							</TableRow>
						</TableHead>
						<TableBody>
							{dados && dados.linhas.length === 0 ? (
								<TableRow>
									<TableCell colSpan={5}>
										<Typography color="text.secondary" variant="body2" sx={{ fontStyle: "italic", py: 2 }}>
											Nenhum cliente com honorário cadastrado. Informe o valor no cadastro de cada cliente.
										</Typography>
									</TableCell>
								</TableRow>
							) : (
								(dados?.linhas ?? []).map((l) => (
									<TableRow key={l.cliente.id} hover>
										<TableCell>
											<Typography variant="body2" sx={{ fontWeight: 500 }}>
												{nomeCliente(l.cliente)}
											</Typography>
											<Typography variant="caption" color="text.secondary">
												[{l.cliente.codigo}]
											</Typography>
										</TableCell>
										<TableCell align="right">
											{brl(l.lancamento?.valor ?? l.honorario)}
											{l.lancamento?.valorPago !== null &&
											l.lancamento?.valorPago !== undefined &&
											l.lancamento.valorPago !== l.lancamento.valor ? (
												<Typography variant="caption" component="div" color="text.secondary">
													pago {brl(l.lancamento.valorPago)}
												</Typography>
											) : null}
										</TableCell>
										<TableCell>
											{l.lancamento ? dataBr(l.lancamento.vencimento) : `dia ${l.diaVencimento}`}
											{l.lancamento?.liquidadoEm ? (
												<Typography variant="caption" component="div" color="success.main">
													recebido {dataBr(l.lancamento.liquidadoEm)}
												</Typography>
											) : null}
										</TableCell>
										<TableCell>
											{l.lancamento ? (
												<Chip
													size="small"
													label={rotuloSituacao(l.lancamento.situacao, "RECEBER")}
													color={SITUACAO[l.lancamento.situacao].cor}
												/>
											) : (
												<Chip size="small" variant="outlined" label="Não gerado" />
											)}
										</TableCell>
										<TableCell align="right">
											{l.lancamento && (l.lancamento.situacao === "ABERTO" || l.lancamento.situacao === "VENCIDO") ? (
												<Button size="small" onClick={() => setBaixa([comoLancamento(l)])}>
													Receber
												</Button>
											) : null}
										</TableCell>
									</TableRow>
								))
							)}
						</TableBody>
					</Table>
				</TableContainer>
			</Paper>

			<BaixaDialog
				lancamentos={baixa}
				contas={contas}
				onClose={() => setBaixa([])}
				onDone={(texto) => {
					setBaixa([]);
					setInterno((v) => v + 1);
					onMudou(texto);
				}}
			/>
		</Stack>
	);
}
