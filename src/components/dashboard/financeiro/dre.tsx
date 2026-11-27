"use client";

import * as React from "react";
import Button from "@mui/material/Button";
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
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { CaretDownIcon } from "@phosphor-icons/react/dist/ssr/CaretDown";
import { CaretLeftIcon } from "@phosphor-icons/react/dist/ssr/CaretLeft";
import { CaretRightIcon } from "@phosphor-icons/react/dist/ssr/CaretRight";
import { CaretUpIcon } from "@phosphor-icons/react/dist/ssr/CaretUp";
import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/ssr/DownloadSimple";
import dayjs from "dayjs";

import { api } from "@/lib/api";
import { baixarCsv } from "@/lib/financeiro";

interface LinhaDre {
	chave: string;
	rotulo: string;
	valores: number[];
	total: number;
	sinal: number;
	destaque: boolean;
	categorias: { chave: string; rotulo: string; valores: number[]; total: number }[];
}

interface Resposta {
	ano: number;
	regime: "competencia" | "caixa";
	meses: string[];
	estrutura: LinhaDre[];
}

const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const numero = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// Linhas de grupo mostram o valor com o sinal da conta (despesa = "−");
// linhas de resultado (sinal 0) mostram o próprio sinal do número.
const fmt = (v: number, sinal: number) => {
	if (v === 0) return "—";
	const negativo = sinal === 0 ? v < 0 : sinal < 0;
	return `${negativo ? "−" : ""}${numero.format(Math.abs(v))}`;
};

export function Dre({ versao }: { versao: number }): React.JSX.Element {
	const [ano, setAno] = React.useState(dayjs().year());
	const [regime, setRegime] = React.useState<"competencia" | "caixa">("competencia");
	const [dados, setDados] = React.useState<Resposta | null>(null);
	const [abertos, setAbertos] = React.useState<Set<string>>(new Set());

	React.useEffect(() => {
		api<Resposta>(`/financeiro/dre?ano=${ano}&regime=${regime}`)
			.then(setDados)
			.catch(() => setDados(null));
	}, [ano, regime, versao]);

	const alternar = (k: string) =>
		setAbertos((s) => {
			const n = new Set(s);
			if (n.has(k)) n.delete(k);
			else n.add(k);
			return n;
		});

	const exportar = () => {
		if (!dados) return;
		baixarCsv(`dre-${ano}-${regime}.csv`, [
			["Linha", ...MESES, "Total"],
			...dados.estrutura.flatMap((l) => [
				[l.rotulo, ...l.valores.map((v) => (l.sinal < 0 ? -v : v)), l.sinal < 0 ? -l.total : l.total],
				...l.categorias.map((c) => [
					`   ${c.rotulo}`,
					...c.valores.map((v) => (l.sinal < 0 ? -v : v)),
					l.sinal < 0 ? -c.total : c.total,
				]),
			]),
		]);
	};

	return (
		<Stack spacing={2}>
			<Stack direction={{ xs: "column", sm: "row" }} sx={{ alignItems: { sm: "center" }, gap: 2 }}>
				<Stack direction="row" sx={{ alignItems: "center" }}>
					<IconButton onClick={() => setAno((a) => a - 1)} aria-label="Ano anterior">
						<CaretLeftIcon />
					</IconButton>
					<Typography variant="h6" sx={{ minWidth: 70, textAlign: "center" }}>
						{ano}
					</Typography>
					<IconButton onClick={() => setAno((a) => a + 1)} aria-label="Próximo ano">
						<CaretRightIcon />
					</IconButton>
				</Stack>
				<ToggleButtonGroup
					exclusive
					size="small"
					value={regime}
					onChange={(_e, v: "competencia" | "caixa" | null) => v && setRegime(v)}
				>
					<ToggleButton value="competencia">Competência</ToggleButton>
					<ToggleButton value="caixa">Caixa</ToggleButton>
				</ToggleButtonGroup>
				<Typography variant="caption" color="text.secondary" sx={{ flex: 1 }}>
					{regime === "competencia"
						? "Pelo mês a que cada lançamento se refere, pago ou não (cancelados ficam de fora)."
						: "Pelo mês em que o dinheiro entrou ou saiu, com o valor efetivamente pago."}
				</Typography>
				<Button size="small" startIcon={<DownloadSimpleIcon />} onClick={exportar} disabled={!dados}>
					Exportar
				</Button>
			</Stack>
			{dados ? (
				<Paper variant="outlined">
					<TableContainer>
						<Table size="small" sx={{ "& td, & th": { whiteSpace: "nowrap" } }}>
							<TableHead>
								<TableRow>
									<TableCell
										sx={{ position: "sticky", left: 0, bgcolor: "background.paper", zIndex: 1, minWidth: 260 }}
									>
										R$
									</TableCell>
									{MESES.map((m) => (
										<TableCell key={m} align="right">
											{m}
										</TableCell>
									))}
									<TableCell align="right" sx={{ fontWeight: 700 }}>
										Total
									</TableCell>
								</TableRow>
							</TableHead>
							<TableBody>
								{dados.estrutura.map((l) => (
									<React.Fragment key={l.chave}>
										<TableRow
											hover={!l.destaque}
											sx={
												l.destaque
													? { bgcolor: "var(--mui-palette-background-level1)", "& td": { fontWeight: 700 } }
													: undefined
											}
										>
											<TableCell
												sx={{
													position: "sticky",
													left: 0,
													bgcolor: l.destaque ? "var(--mui-palette-background-level1)" : "background.paper",
													zIndex: 1,
												}}
											>
												<Stack direction="row" sx={{ alignItems: "center", gap: 0.5 }}>
													{l.categorias.length > 0 ? (
														<IconButton size="small" onClick={() => alternar(l.chave)} aria-label="Ver categorias">
															{abertos.has(l.chave) ? <CaretUpIcon /> : <CaretDownIcon />}
														</IconButton>
													) : (
														<span style={{ width: 30 }} />
													)}
													{l.sinal < 0 ? "(−) " : l.sinal > 0 && !l.destaque ? "(+) " : "(=) "}
													{l.rotulo}
												</Stack>
											</TableCell>
											{l.valores.map((v, i) => (
												<TableCell
													key={dados.meses[i]}
													align="right"
													sx={{ color: l.destaque && v < 0 ? "error.main" : undefined }}
												>
													{fmt(v, l.destaque ? 0 : l.sinal)}
												</TableCell>
											))}
											<TableCell
												align="right"
												sx={{ fontWeight: 700, color: l.destaque && l.total < 0 ? "error.main" : undefined }}
											>
												{fmt(l.total, l.destaque ? 0 : l.sinal)}
											</TableCell>
										</TableRow>
										{abertos.has(l.chave)
											? l.categorias.map((c) => (
													<TableRow key={c.chave}>
														<TableCell
															sx={{
																position: "sticky",
																left: 0,
																bgcolor: "background.paper",
																zIndex: 1,
																pl: 7,
																color: "text.secondary",
															}}
														>
															{c.rotulo}
														</TableCell>
														{c.valores.map((v, i) => (
															<TableCell key={dados.meses[i]} align="right" sx={{ color: "text.secondary" }}>
																{fmt(v, l.sinal)}
															</TableCell>
														))}
														<TableCell align="right" sx={{ color: "text.secondary" }}>
															{fmt(c.total, l.sinal)}
														</TableCell>
													</TableRow>
												))
											: null}
									</React.Fragment>
								))}
							</TableBody>
						</Table>
					</TableContainer>
				</Paper>
			) : (
				<LinearProgress />
			)}
		</Stack>
	);
}
