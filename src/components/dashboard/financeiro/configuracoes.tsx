"use client";

import * as React from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import CardHeader from "@mui/material/CardHeader";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControlLabel from "@mui/material/FormControlLabel";
import Grid from "@mui/material/Grid";
import IconButton from "@mui/material/IconButton";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { PencilSimpleIcon } from "@phosphor-icons/react/dist/ssr/PencilSimple";
import { PlusIcon } from "@phosphor-icons/react/dist/ssr/Plus";
import { TrashIcon } from "@phosphor-icons/react/dist/ssr/Trash";

import { api } from "@/lib/api";
import {
	brl,
	dataBr,
	lerValor,
	type Categoria,
	type ConfiguracaoFinanceiro,
	type Conta,
	type TipoLancamento,
} from "@/lib/financeiro";

interface Props {
	categorias: Categoria[];
	grupos: Record<string, { rotulo: string; tipo: TipoLancamento }>;
	contas: Conta[];
	config: ConfiguracaoFinanceiro | null;
	onMudou: (texto: string, erro?: boolean) => void;
}

const TIPO_CONTA = { banco: "Banco", caixa: "Caixa", outro: "Outro" } as const;

export function Configuracoes({ categorias, grupos, contas, config, onMudou }: Props): React.JSX.Element {
	const [cfg, setCfg] = React.useState<ConfiguracaoFinanceiro | null>(config);
	const [conta, setConta] = React.useState<Partial<Conta> | null>(null);
	const [categoria, setCategoria] = React.useState<Partial<Categoria> | null>(null);
	const [erro, setErro] = React.useState<string | null>(null);

	React.useEffect(() => setCfg(config), [config]);

	async function chamar(caminho: string, metodo: string, corpo?: unknown, texto?: string): Promise<boolean> {
		try {
			await api(caminho, { method: metodo, body: corpo ? JSON.stringify(corpo) : undefined });
			onMudou(texto ?? "Salvo.");
			return true;
		} catch (error) {
			const msg = error instanceof Error ? error.message : "Erro";
			setErro(msg);
			onMudou(msg, true);
			return false;
		}
	}

	async function salvarConta(): Promise<void> {
		if (!conta) return;
		setErro(null);
		const corpo = {
			nome: conta.nome ?? "",
			tipo: conta.tipo ?? "banco",
			saldoInicial: lerValor(String(conta.saldoInicial ?? "0")) ?? 0,
			saldoInicialEm: conta.saldoInicialEm || null,
			ativa: conta.ativa ?? true,
		};
		if (
			await chamar(
				conta.id ? `/financeiro/contas/${conta.id}` : "/financeiro/contas",
				conta.id ? "PUT" : "POST",
				corpo,
				"Conta salva."
			)
		)
			setConta(null);
	}

	async function salvarCategoria(): Promise<void> {
		if (!categoria) return;
		setErro(null);
		const corpo = categoria.id
			? { nome: categoria.nome, grupoDre: categoria.grupoDre, ativa: categoria.ativa }
			: { nome: categoria.nome, tipo: categoria.tipo, grupoDre: categoria.grupoDre };
		if (
			await chamar(
				categoria.id ? `/financeiro/categorias/${categoria.id}` : "/financeiro/categorias",
				categoria.id ? "PUT" : "POST",
				corpo,
				"Categoria salva."
			)
		) {
			setCategoria(null);
		}
	}

	const gruposDoTipo = (t: TipoLancamento | undefined) => Object.entries(grupos).filter(([, g]) => g.tipo === t);

	return (
		<Stack spacing={3}>
			{cfg ? (
				<Card variant="outlined">
					<CardHeader title="Honorários" subheader="Cobrança mensal dos clientes com honorário cadastrado" />
					<CardContent>
						<Grid container spacing={2}>
							<Grid size={12}>
								<FormControlLabel
									control={
										<Switch
											checked={cfg.gerarHonorariosAuto}
											onChange={(e) => setCfg({ ...cfg, gerarHonorariosAuto: e.target.checked })}
										/>
									}
									label="Gerar as cobranças de honorário automaticamente todo mês"
								/>
							</Grid>
							<Grid size={{ xs: 12, sm: 6, md: 3 }}>
								<TextField
									fullWidth
									type="number"
									label="Gerar no dia"
									value={cfg.diaGeracao}
									onChange={(e) => setCfg({ ...cfg, diaGeracao: Number(e.target.value) })}
									slotProps={{ htmlInput: { min: 1, max: 28 } }}
									helperText="De 1 a 28"
								/>
							</Grid>
							<Grid size={{ xs: 12, sm: 6, md: 3 }}>
								<TextField
									fullWidth
									type="number"
									label="Vencimento padrão (dia)"
									value={cfg.diaVencimentoPadrao}
									onChange={(e) => setCfg({ ...cfg, diaVencimentoPadrao: Number(e.target.value) })}
									slotProps={{ htmlInput: { min: 1, max: 31 } }}
									helperText="Para quem não tem dia próprio"
								/>
							</Grid>
							<Grid size={{ xs: 12, md: 6 }}>
								<TextField
									fullWidth
									label="Descrição da cobrança"
									value={cfg.descricaoHonorario}
									onChange={(e) => setCfg({ ...cfg, descricaoHonorario: e.target.value })}
									helperText="{competencia} vira o mês, ex.: 11/2026"
								/>
							</Grid>
							<Grid size={{ xs: 12, md: 6 }}>
								<TextField
									select
									fullWidth
									label="Categoria"
									value={cfg.categoriaHonorarioId ?? ""}
									onChange={(e) => setCfg({ ...cfg, categoriaHonorarioId: e.target.value || null })}
								>
									<MenuItem value="">Sem categoria</MenuItem>
									{categorias
										.filter((c) => c.tipo === "RECEBER" && c.ativa)
										.map((c) => (
											<MenuItem key={c.id} value={c.id}>
												{c.nome}
											</MenuItem>
										))}
								</TextField>
							</Grid>
							<Grid size={{ xs: 12, md: 6 }}>
								<TextField
									select
									fullWidth
									label="Conta de recebimento"
									value={cfg.contaPadraoId ?? ""}
									onChange={(e) => setCfg({ ...cfg, contaPadraoId: e.target.value || null })}
								>
									<MenuItem value="">Sem conta</MenuItem>
									{contas
										.filter((c) => c.ativa)
										.map((c) => (
											<MenuItem key={c.id} value={c.id}>
												{c.nome}
											</MenuItem>
										))}
								</TextField>
							</Grid>
							<Grid size={12}>
								<Button
									variant="contained"
									onClick={() =>
										void chamar(
											"/financeiro/configuracao",
											"PUT",
											{
												gerarHonorariosAuto: cfg.gerarHonorariosAuto,
												diaGeracao: cfg.diaGeracao,
												diaVencimentoPadrao: cfg.diaVencimentoPadrao,
												descricaoHonorario: cfg.descricaoHonorario,
												categoriaHonorarioId: cfg.categoriaHonorarioId,
												contaPadraoId: cfg.contaPadraoId,
											},
											"Configuração salva."
										)
									}
								>
									Salvar
								</Button>
							</Grid>
						</Grid>
					</CardContent>
				</Card>
			) : null}

			<Card variant="outlined">
				<CardHeader
					title="Contas bancárias e caixa"
					action={
						<Button startIcon={<PlusIcon />} onClick={() => setConta({ tipo: "banco", ativa: true, saldoInicial: 0 })}>
							Nova conta
						</Button>
					}
				/>
				<Table size="small">
					<TableHead>
						<TableRow>
							<TableCell>Conta</TableCell>
							<TableCell>Tipo</TableCell>
							<TableCell align="right">Saldo inicial</TableCell>
							<TableCell align="right">Saldo atual</TableCell>
							<TableCell />
						</TableRow>
					</TableHead>
					<TableBody>
						{contas.map((c) => (
							<TableRow key={c.id} hover sx={{ opacity: c.ativa ? 1 : 0.55 }}>
								<TableCell>
									{c.nome} {c.ativa ? null : <Chip size="small" label="Inativa" sx={{ ml: 1 }} />}
								</TableCell>
								<TableCell>{TIPO_CONTA[c.tipo]}</TableCell>
								<TableCell align="right">
									{brl(c.saldoInicial)}
									{c.saldoInicialEm ? (
										<Typography variant="caption" component="div" color="text.secondary">
											em {dataBr(c.saldoInicialEm)}
										</Typography>
									) : null}
								</TableCell>
								<TableCell align="right" sx={{ fontWeight: 600, color: c.saldo < 0 ? "error.main" : undefined }}>
									{brl(c.saldo)}
								</TableCell>
								<TableCell align="right">
									<IconButton
										size="small"
										onClick={() => setConta({ ...c, saldoInicial: c.saldoInicial })}
										aria-label="Editar"
									>
										<PencilSimpleIcon />
									</IconButton>
									<IconButton
										size="small"
										onClick={() => void chamar(`/financeiro/contas/${c.id}`, "DELETE", undefined, "Conta excluída.")}
										aria-label="Excluir"
									>
										<TrashIcon />
									</IconButton>
								</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			</Card>

			<Card variant="outlined">
				<CardHeader
					title="Categorias (plano de contas)"
					subheader="O grupo define onde a categoria aparece na DRE"
					action={
						<Stack direction="row" spacing={1}>
							<Button
								startIcon={<PlusIcon />}
								onClick={() => setCategoria({ tipo: "RECEBER", grupoDre: "RECEITA_SERVICOS", ativa: true })}
							>
								Receita
							</Button>
							<Button
								startIcon={<PlusIcon />}
								onClick={() => setCategoria({ tipo: "PAGAR", grupoDre: "ADMINISTRATIVAS", ativa: true })}
							>
								Despesa
							</Button>
						</Stack>
					}
				/>
				<Table size="small">
					<TableHead>
						<TableRow>
							<TableCell>Categoria</TableCell>
							<TableCell>Tipo</TableCell>
							<TableCell>Grupo na DRE</TableCell>
							<TableCell align="right">Lançamentos</TableCell>
							<TableCell />
						</TableRow>
					</TableHead>
					<TableBody>
						{categorias.map((c) => (
							<TableRow key={c.id} hover sx={{ opacity: c.ativa ? 1 : 0.55 }}>
								<TableCell>
									{c.nome} {c.ativa ? null : <Chip size="small" label="Inativa" sx={{ ml: 1 }} />}
								</TableCell>
								<TableCell>
									<Chip
										size="small"
										variant="outlined"
										color={c.tipo === "RECEBER" ? "success" : "error"}
										label={c.tipo === "RECEBER" ? "Receita" : "Despesa"}
									/>
								</TableCell>
								<TableCell>{grupos[c.grupoDre]?.rotulo ?? c.grupoDre}</TableCell>
								<TableCell align="right">{c.lancamentos}</TableCell>
								<TableCell align="right">
									<IconButton size="small" onClick={() => setCategoria(c)} aria-label="Editar">
										<PencilSimpleIcon />
									</IconButton>
									{c.lancamentos === 0 ? (
										<IconButton
											size="small"
											onClick={() =>
												void chamar(`/financeiro/categorias/${c.id}`, "DELETE", undefined, "Categoria excluída.")
											}
											aria-label="Excluir"
										>
											<TrashIcon />
										</IconButton>
									) : null}
								</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			</Card>

			<Dialog open={Boolean(conta)} onClose={() => setConta(null)} maxWidth="xs" fullWidth>
				<DialogTitle>{conta?.id ? "Editar conta" : "Nova conta"}</DialogTitle>
				<DialogContent dividers>
					<Stack spacing={2}>
						<TextField
							label="Nome"
							value={conta?.nome ?? ""}
							onChange={(e) => setConta((c) => ({ ...c, nome: e.target.value }))}
							placeholder="Ex.: Banco Inter, Caixa"
						/>
						<TextField
							select
							label="Tipo"
							value={conta?.tipo ?? "banco"}
							onChange={(e) => setConta((c) => ({ ...c, tipo: e.target.value as Conta["tipo"] }))}
						>
							{Object.entries(TIPO_CONTA).map(([v, r]) => (
								<MenuItem key={v} value={v}>
									{r}
								</MenuItem>
							))}
						</TextField>
						<TextField
							label="Saldo inicial (R$)"
							value={String(conta?.saldoInicial ?? "").replace(".", ",")}
							onChange={(e) => setConta((c) => ({ ...c, saldoInicial: e.target.value as unknown as number }))}
							inputMode="decimal"
						/>
						<TextField
							type="date"
							label="Saldo em"
							value={conta?.saldoInicialEm ?? ""}
							onChange={(e) => setConta((c) => ({ ...c, saldoInicialEm: e.target.value || null }))}
							helperText="Baixas antes desta data não entram no saldo"
							slotProps={{ inputLabel: { shrink: true } }}
						/>
						{conta?.id ? (
							<FormControlLabel
								control={
									<Switch
										checked={conta.ativa ?? true}
										onChange={(e) => setConta((c) => ({ ...c, ativa: e.target.checked }))}
									/>
								}
								label="Ativa"
							/>
						) : null}
						{erro ? <Alert severity="error">{erro}</Alert> : null}
					</Stack>
				</DialogContent>
				<DialogActions>
					<Button onClick={() => setConta(null)}>Cancelar</Button>
					<Button variant="contained" onClick={() => void salvarConta()}>
						Salvar
					</Button>
				</DialogActions>
			</Dialog>

			<Dialog open={Boolean(categoria)} onClose={() => setCategoria(null)} maxWidth="xs" fullWidth>
				<DialogTitle>
					{categoria?.id
						? "Editar categoria"
						: categoria?.tipo === "RECEBER"
							? "Nova categoria de receita"
							: "Nova categoria de despesa"}
				</DialogTitle>
				<DialogContent dividers>
					<Stack spacing={2}>
						<TextField
							label="Nome"
							value={categoria?.nome ?? ""}
							onChange={(e) => setCategoria((c) => ({ ...c, nome: e.target.value }))}
						/>
						<TextField
							select
							label="Grupo na DRE"
							value={categoria?.grupoDre ?? ""}
							onChange={(e) => setCategoria((c) => ({ ...c, grupoDre: e.target.value }))}
						>
							{gruposDoTipo(categoria?.tipo).map(([k, g]) => (
								<MenuItem key={k} value={k}>
									{g.rotulo}
								</MenuItem>
							))}
						</TextField>
						{categoria?.id ? (
							<FormControlLabel
								control={
									<Switch
										checked={categoria.ativa ?? true}
										onChange={(e) => setCategoria((c) => ({ ...c, ativa: e.target.checked }))}
									/>
								}
								label="Ativa (aparece para escolher nos lançamentos)"
							/>
						) : null}
						{erro ? <Alert severity="error">{erro}</Alert> : null}
					</Stack>
				</DialogContent>
				<DialogActions>
					<Button onClick={() => setCategoria(null)}>Cancelar</Button>
					<Button variant="contained" onClick={() => void salvarCategoria()}>
						Salvar
					</Button>
				</DialogActions>
			</Dialog>
		</Stack>
	);
}
