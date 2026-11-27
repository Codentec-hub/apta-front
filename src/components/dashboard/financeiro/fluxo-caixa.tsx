"use client";

import * as React from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import LinearProgress from "@mui/material/LinearProgress";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/ssr/DownloadSimple";
import dayjs from "dayjs";

import { api } from "@/lib/api";
import { baixarCsv, brl, competenciaBr, dataBr } from "@/lib/financeiro";

interface Linha {
	periodo: string;
	entradasRealizadas: number;
	saidasRealizadas: number;
	entradasPrevistas: number;
	saidasPrevistas: number;
	saldo: number;
}

interface Resposta {
	saldoInicial: number;
	linhas: Linha[];
	vencidosForaDaProjecao: { receber: number; pagar: number };
}

export function FluxoCaixa({ versao }: { versao: number }): React.JSX.Element {
	const [de, setDe] = React.useState(dayjs().startOf("month").subtract(2, "month").format("YYYY-MM-DD"));
	const [ate, setAte] = React.useState(dayjs().add(3, "month").endOf("month").format("YYYY-MM-DD"));
	const [agrupar, setAgrupar] = React.useState<"mes" | "dia">("mes");
	const [dados, setDados] = React.useState<Resposta | null>(null);
	const [erro, setErro] = React.useState<string | null>(null);

	React.useEffect(() => {
		setErro(null);
		api<Resposta>(`/financeiro/fluxo?de=${de}&ate=${ate}&agrupar=${agrupar}`)
			.then(setDados)
			.catch((error: unknown) => setErro(error instanceof Error ? error.message : "Erro"));
	}, [de, ate, agrupar, versao]);

	const rotulo = (p: string) => (agrupar === "mes" ? competenciaBr(p) : dataBr(p));
	const linhas = (dados?.linhas ?? []).filter(
		(l) => agrupar === "mes" || l.entradasRealizadas || l.saidasRealizadas || l.entradasPrevistas || l.saidasPrevistas
	);
	const maior = Math.max(
		1,
		...linhas.map((l) => Math.max(l.entradasRealizadas + l.entradasPrevistas, l.saidasRealizadas + l.saidasPrevistas))
	);
	const hojeMes = dayjs().format(agrupar === "mes" ? "YYYY-MM" : "YYYY-MM-DD");

	return (
		<Stack spacing={2}>
			<Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: { sm: "center" } }}>
				<TextField
					size="small"
					type="date"
					label="De"
					value={de}
					onChange={(e) => setDe(e.target.value)}
					slotProps={{ inputLabel: { shrink: true } }}
				/>
				<TextField
					size="small"
					type="date"
					label="Até"
					value={ate}
					onChange={(e) => setAte(e.target.value)}
					slotProps={{ inputLabel: { shrink: true } }}
				/>
				<TextField
					select
					size="small"
					label="Agrupar"
					value={agrupar}
					onChange={(e) => setAgrupar(e.target.value as "mes" | "dia")}
					sx={{ minWidth: 130 }}
				>
					<MenuItem value="mes">Por mês</MenuItem>
					<MenuItem value="dia">Por dia</MenuItem>
				</TextField>
				<Box sx={{ flex: 1 }} />
				<Button
					size="small"
					startIcon={<DownloadSimpleIcon />}
					disabled={!dados}
					onClick={() =>
						baixarCsv("fluxo-de-caixa.csv", [
							[
								"Período",
								"Entradas realizadas",
								"Saídas realizadas",
								"Entradas previstas",
								"Saídas previstas",
								"Saldo",
							],
							...linhas.map((l) => [
								rotulo(l.periodo),
								l.entradasRealizadas,
								l.saidasRealizadas,
								l.entradasPrevistas,
								l.saidasPrevistas,
								l.saldo,
							]),
						])
					}
				>
					Exportar
				</Button>
			</Stack>
			{erro ? <Alert severity="error">{erro}</Alert> : null}
			{dados ? null : <LinearProgress />}
			{dados && (dados.vencidosForaDaProjecao.receber > 0 || dados.vencidosForaDaProjecao.pagar > 0) ? (
				<Alert severity="warning" variant="outlined">
					Fora da projeção por estarem vencidos e sem baixa: {brl(dados.vencidosForaDaProjecao.receber)} a receber e{" "}
					{brl(dados.vencidosForaDaProjecao.pagar)} a pagar. Dê baixa ou cancele para o fluxo ficar fiel.
				</Alert>
			) : null}
			{dados ? (
				<Paper variant="outlined">
					<Typography variant="body2" sx={{ px: 2, py: 1.5 }}>
						Saldo no início do período: <strong>{brl(dados.saldoInicial)}</strong>. Até hoje vale o que foi pago e
						recebido; daqui para frente, o que está em aberto.
					</Typography>
					<TableContainer>
						<Table size="small">
							<TableHead>
								<TableRow>
									<TableCell>Período</TableCell>
									<TableCell sx={{ width: "30%" }} />
									<TableCell align="right">Entradas</TableCell>
									<TableCell align="right">Saídas</TableCell>
									<TableCell align="right">Resultado</TableCell>
									<TableCell align="right">Saldo</TableCell>
								</TableRow>
							</TableHead>
							<TableBody>
								{linhas.map((l) => {
									const entradas = l.entradasRealizadas + l.entradasPrevistas;
									const saidas = l.saidasRealizadas + l.saidasPrevistas;
									const futuro = l.periodo > hojeMes;
									return (
										<TableRow
											key={l.periodo}
											hover
											sx={{ bgcolor: l.periodo === hojeMes ? "var(--mui-palette-primary-50)" : undefined }}
										>
											<TableCell sx={{ whiteSpace: "nowrap" }}>
												{rotulo(l.periodo)}
												{futuro ? (
													<Typography variant="caption" color="text.secondary" component="div">
														previsto
													</Typography>
												) : null}
											</TableCell>
											<TableCell>
												<Tooltip title={`Entradas ${brl(entradas)} · saídas ${brl(saidas)}`}>
													<Stack spacing={0.5}>
														<Box
															sx={{
																height: 6,
																borderRadius: 3,
																bgcolor: "success.main",
																opacity: futuro ? 0.5 : 1,
																width: `${(entradas / maior) * 100}%`,
															}}
														/>
														<Box
															sx={{
																height: 6,
																borderRadius: 3,
																bgcolor: "error.main",
																opacity: futuro ? 0.5 : 1,
																width: `${(saidas / maior) * 100}%`,
															}}
														/>
													</Stack>
												</Tooltip>
											</TableCell>
											<TableCell align="right" sx={{ color: "success.main", whiteSpace: "nowrap" }}>
												{brl(entradas)}
												{l.entradasPrevistas && l.entradasRealizadas ? (
													<Typography variant="caption" component="div" color="text.secondary">
														{brl(l.entradasPrevistas)} a receber
													</Typography>
												) : null}
											</TableCell>
											<TableCell align="right" sx={{ color: "error.main", whiteSpace: "nowrap" }}>
												{brl(saidas)}
												{l.saidasPrevistas && l.saidasRealizadas ? (
													<Typography variant="caption" component="div" color="text.secondary">
														{brl(l.saidasPrevistas)} a pagar
													</Typography>
												) : null}
											</TableCell>
											<TableCell
												align="right"
												sx={{ whiteSpace: "nowrap", color: entradas - saidas < 0 ? "error.main" : undefined }}
											>
												{brl(entradas - saidas)}
											</TableCell>
											<TableCell
												align="right"
												sx={{ whiteSpace: "nowrap", fontWeight: 600, color: l.saldo < 0 ? "error.main" : undefined }}
											>
												{brl(l.saldo)}
											</TableCell>
										</TableRow>
									);
								})}
							</TableBody>
						</Table>
					</TableContainer>
				</Paper>
			) : null}
		</Stack>
	);
}
