"use client";

import * as React from "react";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Collapse from "@mui/material/Collapse";
import Grid from "@mui/material/Grid";
import IconButton from "@mui/material/IconButton";
import LinearProgress from "@mui/material/LinearProgress";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { CaretDownIcon } from "@phosphor-icons/react/dist/ssr/CaretDown";
import { CaretUpIcon } from "@phosphor-icons/react/dist/ssr/CaretUp";
import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/ssr/DownloadSimple";

import { api } from "@/lib/api";
import { baixarCsv, brl, dataBr, type ClienteResumo } from "@/lib/financeiro";

interface Devedor {
	cliente: ClienteResumo | null;
	nome: string;
	quantidade: number;
	total: number;
	maisAntigo: string;
	diasAtraso: number;
	lancamentos: { id: string; descricao: string; valor: number; vencimento: string; diasAtraso: number }[];
}

interface Resposta {
	total: number;
	quantidade: number;
	clientes: number;
	faixas: { ate30: number; de31a60: number; de61a90: number; acima90: number };
	devedores: Devedor[];
}

interface Props {
	versao: number;
	onVerLancamentos: (clienteId: string) => void;
}

function Linha({ d, onVer }: { d: Devedor; onVer: () => void }) {
	const [aberto, setAberto] = React.useState(false);
	return (
		<>
			<TableRow hover>
				<TableCell padding="checkbox">
					<IconButton size="small" onClick={() => setAberto((a) => !a)} aria-label="Detalhes">
						{aberto ? <CaretUpIcon /> : <CaretDownIcon />}
					</IconButton>
				</TableCell>
				<TableCell>
					<Typography variant="body2" sx={{ fontWeight: 500 }}>
						{d.nome}
					</Typography>
					{d.cliente ? (
						<Typography variant="caption" color="text.secondary">
							[{d.cliente.codigo}]
						</Typography>
					) : null}
				</TableCell>
				<TableCell align="right">{d.quantidade}</TableCell>
				<TableCell>{dataBr(d.maisAntigo)}</TableCell>
				<TableCell
					align="right"
					sx={{ color: d.diasAtraso > 60 ? "error.main" : d.diasAtraso > 30 ? "warning.main" : undefined }}
				>
					{d.diasAtraso} dias
				</TableCell>
				<TableCell align="right" sx={{ fontWeight: 600 }}>
					{brl(d.total)}
				</TableCell>
				<TableCell align="right">
					{d.cliente ? (
						<Button size="small" onClick={onVer}>
							Ver lançamentos
						</Button>
					) : null}
				</TableCell>
			</TableRow>
			<TableRow>
				<TableCell colSpan={7} sx={{ py: 0, borderBottom: aberto ? undefined : "none" }}>
					<Collapse in={aberto} unmountOnExit>
						<Stack spacing={0.5} sx={{ py: 1.5, pl: 6 }}>
							{d.lancamentos.map((l) => (
								<Typography key={l.id} variant="body2" color="text.secondary">
									{dataBr(l.vencimento)} · {l.descricao} · {brl(l.valor)} · {l.diasAtraso} dias
								</Typography>
							))}
						</Stack>
					</Collapse>
				</TableCell>
			</TableRow>
		</>
	);
}

export function Inadimplencia({ versao, onVerLancamentos }: Props): React.JSX.Element {
	const [dados, setDados] = React.useState<Resposta | null>(null);

	React.useEffect(() => {
		api<Resposta>("/financeiro/inadimplencia")
			.then(setDados)
			.catch(() => setDados(null));
	}, [versao]);

	if (!dados) return <LinearProgress />;

	const exportar = () =>
		baixarCsv("inadimplencia.csv", [
			["Cliente", "Código", "Descrição", "Vencimento", "Dias de atraso", "Valor"],
			...dados.devedores.flatMap((d) =>
				d.lancamentos.map((l) => [
					d.nome,
					d.cliente?.codigo ?? "",
					l.descricao,
					dataBr(l.vencimento),
					l.diasAtraso,
					l.valor,
				])
			),
		]);

	return (
		<Stack spacing={3}>
			<Grid container spacing={2}>
				<Grid size={{ xs: 12, md: 4 }}>
					<Card variant="outlined" sx={{ height: "100%" }}>
						<CardContent>
							<Typography variant="overline" color="text.secondary">
								Total em atraso
							</Typography>
							<Typography variant="h5" color={dados.total > 0 ? "error.main" : undefined}>
								{brl(dados.total)}
							</Typography>
							<Typography variant="body2" color="text.secondary">
								{dados.quantidade} cobrança(s) de {dados.clientes} cliente(s)
							</Typography>
						</CardContent>
					</Card>
				</Grid>
				<Grid size={{ xs: 12, md: 8 }}>
					<Card variant="outlined" sx={{ height: "100%" }}>
						<CardContent>
							<Typography variant="overline" color="text.secondary">
								Por tempo de atraso
							</Typography>
							<Grid container spacing={2} sx={{ mt: 0.5 }}>
								{[
									["Até 30 dias", dados.faixas.ate30],
									["31 a 60 dias", dados.faixas.de31a60],
									["61 a 90 dias", dados.faixas.de61a90],
									["Mais de 90 dias", dados.faixas.acima90],
								].map(([t, v]) => (
									<Grid key={t as string} size={{ xs: 6, md: 3 }}>
										<Typography variant="body2" color="text.secondary">
											{t}
										</Typography>
										<Typography variant="subtitle1">{brl(v as number)}</Typography>
									</Grid>
								))}
							</Grid>
						</CardContent>
					</Card>
				</Grid>
			</Grid>

			<Paper variant="outlined">
				<Stack direction="row" sx={{ px: 2, py: 1.5, justifyContent: "space-between", alignItems: "center" }}>
					<Typography variant="subtitle1">Clientes em atraso</Typography>
					<Button
						size="small"
						startIcon={<DownloadSimpleIcon />}
						onClick={exportar}
						disabled={dados.devedores.length === 0}
					>
						Exportar
					</Button>
				</Stack>
				<TableContainer>
					<Table size="small">
						<TableHead>
							<TableRow>
								<TableCell padding="checkbox" />
								<TableCell>Cliente</TableCell>
								<TableCell align="right">Cobranças</TableCell>
								<TableCell>Mais antiga</TableCell>
								<TableCell align="right">Atraso</TableCell>
								<TableCell align="right">Total</TableCell>
								<TableCell />
							</TableRow>
						</TableHead>
						<TableBody>
							{dados.devedores.length === 0 ? (
								<TableRow>
									<TableCell colSpan={7}>
										<Typography color="text.secondary" variant="body2" sx={{ fontStyle: "italic", py: 2 }}>
											Nenhum cliente em atraso. 🎉
										</Typography>
									</TableCell>
								</TableRow>
							) : (
								dados.devedores.map((d) => (
									<Linha
										key={d.cliente?.id ?? d.nome}
										d={d}
										onVer={() => d.cliente && onVerLancamentos(d.cliente.id)}
									/>
								))
							)}
						</TableBody>
					</Table>
				</TableContainer>
			</Paper>
		</Stack>
	);
}
