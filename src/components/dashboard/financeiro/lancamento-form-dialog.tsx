"use client";

import * as React from "react";
import Alert from "@mui/material/Alert";
import Autocomplete from "@mui/material/Autocomplete";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControlLabel from "@mui/material/FormControlLabel";
import Grid from "@mui/material/Grid";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";

import { api } from "@/lib/api";
import {
	brl,
	FORMAS_PAGAMENTO,
	hojeIso,
	lerValor,
	nomeCliente,
	type Categoria,
	type ClienteResumo,
	type Conta,
	type Lancamento,
	type TipoLancamento,
} from "@/lib/financeiro";

interface Props {
	open: boolean;
	tipo: TipoLancamento;
	lancamento: Lancamento | null;
	categorias: Categoria[];
	contas: Conta[];
	clientes: ClienteResumo[];
	onClose: () => void;
	onSaved: (texto: string) => void;
}

interface Form {
	tipo: TipoLancamento;
	descricao: string;
	valor: string;
	vencimento: string;
	competencia: string;
	categoriaId: string;
	contaId: string;
	cliente: ClienteResumo | null;
	fornecedor: string;
	documento: string;
	formaPagamento: string;
	observacoes: string;
	repetir: "" | "parcelas" | "mensal";
	vezes: string;
	jaPago: boolean;
	dataPagamento: string;
}

function inicial(tipo: TipoLancamento, l: Lancamento | null, contas: Conta[]): Form {
	return {
		tipo: l?.tipo ?? tipo,
		descricao: l?.descricao ?? "",
		valor: l ? String(l.valor).replace(".", ",") : "",
		vencimento: l?.vencimento ?? hojeIso(),
		competencia: l?.competencia ?? "",
		categoriaId: l?.categoriaId ?? "",
		contaId: l?.contaId ?? contas.find((c) => c.ativa)?.id ?? "",
		cliente: l?.cliente ?? null,
		fornecedor: l?.fornecedor ?? "",
		documento: l?.documento ?? "",
		formaPagamento: l?.formaPagamento ?? "",
		observacoes: l?.observacoes ?? "",
		repetir: "",
		vezes: "2",
		jaPago: false,
		dataPagamento: hojeIso(),
	};
}

export function LancamentoFormDialog({
	open,
	tipo,
	lancamento,
	categorias,
	contas,
	clientes,
	onClose,
	onSaved,
}: Props): React.JSX.Element {
	const [form, setForm] = React.useState<Form>(() => inicial(tipo, lancamento, contas));
	const [erro, setErro] = React.useState<string | null>(null);
	const [salvando, setSalvando] = React.useState(false);

	React.useEffect(() => {
		if (!open) return;
		setForm(inicial(tipo, lancamento, contas));
		setErro(null);
	}, [open, tipo, lancamento, contas]);

	const set = <K extends keyof Form>(campo: K, valor: Form[K]) => setForm((f) => ({ ...f, [campo]: valor }));
	const receber = form.tipo === "RECEBER";
	const editando = Boolean(lancamento);
	const valor = lerValor(form.valor);
	const vezes = Number(form.vezes);
	const categoriasDoTipo = categorias.filter((c) => c.tipo === form.tipo && (c.ativa || c.id === form.categoriaId));

	async function salvar(): Promise<void> {
		if (!form.descricao.trim()) return setErro("Informe a descrição.");
		if (!valor || valor <= 0) return setErro("Informe um valor maior que zero.");
		if (form.repetir && (!Number.isInteger(vezes) || vezes < 2 || vezes > 120))
			return setErro("Repetir: de 2 a 120 vezes.");
		setErro(null);
		setSalvando(true);
		const dados = {
			descricao: form.descricao.trim(),
			valor,
			vencimento: form.vencimento,
			competencia: form.competencia || null,
			categoriaId: form.categoriaId || null,
			contaId: form.contaId || null,
			clienteId: form.cliente?.id ?? null,
			fornecedor: form.fornecedor.trim() || null,
			documento: form.documento.trim() || null,
			formaPagamento: form.formaPagamento || null,
			observacoes: form.observacoes.trim() || null,
		};
		try {
			if (lancamento) {
				await api(`/financeiro/lancamentos/${lancamento.id}`, { method: "PUT", body: JSON.stringify(dados) });
				onSaved("Lançamento atualizado.");
			} else {
				await api("/financeiro/lancamentos", {
					method: "POST",
					body: JSON.stringify({
						...dados,
						tipo: form.tipo,
						repetir: form.repetir ? { modo: form.repetir, vezes } : null,
						baixa: form.jaPago && !form.repetir ? { data: form.dataPagamento, contaId: form.contaId || null } : null,
					}),
				});
				onSaved(form.repetir ? `${vezes} lançamentos criados.` : "Lançamento criado.");
			}
		} catch (error) {
			setErro(error instanceof Error ? error.message : "Erro ao salvar");
		} finally {
			setSalvando(false);
		}
	}

	return (
		<Dialog open={open} onClose={salvando ? undefined : onClose} maxWidth="md" fullWidth>
			<DialogTitle>
				{editando ? "Editar lançamento" : receber ? "Nova conta a receber" : "Nova conta a pagar"}
			</DialogTitle>
			<DialogContent dividers>
				<Grid container spacing={2}>
					{editando ? null : (
						<Grid size={12}>
							<ToggleButtonGroup
								exclusive
								size="small"
								color={receber ? "success" : "error"}
								value={form.tipo}
								onChange={(_e, v: TipoLancamento | null) => {
									if (v) setForm((f) => ({ ...f, tipo: v, categoriaId: "" }));
								}}
							>
								<ToggleButton value="RECEBER">A receber</ToggleButton>
								<ToggleButton value="PAGAR">A pagar</ToggleButton>
							</ToggleButtonGroup>
						</Grid>
					)}
					<Grid size={{ xs: 12, md: 8 }}>
						<TextField
							fullWidth
							label="Descrição"
							value={form.descricao}
							onChange={(e) => set("descricao", e.target.value)}
							autoFocus
						/>
					</Grid>
					<Grid size={{ xs: 12, md: 4 }}>
						<TextField
							fullWidth
							label={form.repetir === "parcelas" ? "Valor total (R$)" : "Valor (R$)"}
							value={form.valor}
							onChange={(e) => set("valor", e.target.value)}
							inputMode="decimal"
							helperText={
								form.repetir === "parcelas" && valor && vezes >= 2
									? `${vezes}x de ${brl(Math.floor((valor / vezes) * 100) / 100)}`
									: " "
							}
						/>
					</Grid>
					<Grid size={{ xs: 12, md: 4 }}>
						<TextField
							fullWidth
							type="date"
							label={form.repetir ? "1º vencimento" : "Vencimento"}
							value={form.vencimento}
							onChange={(e) => set("vencimento", e.target.value)}
							slotProps={{ inputLabel: { shrink: true } }}
						/>
					</Grid>
					<Grid size={{ xs: 12, md: 4 }}>
						<TextField
							fullWidth
							type="month"
							label="Competência"
							value={form.competencia}
							onChange={(e) => set("competencia", e.target.value)}
							helperText="Mês a que se refere (DRE). Vazio = mês do vencimento."
							slotProps={{ inputLabel: { shrink: true } }}
						/>
					</Grid>
					<Grid size={{ xs: 12, md: 4 }}>
						<TextField
							select
							fullWidth
							label="Categoria"
							value={form.categoriaId}
							onChange={(e) => set("categoriaId", e.target.value)}
						>
							<MenuItem value="">Sem categoria</MenuItem>
							{categoriasDoTipo.map((c) => (
								<MenuItem key={c.id} value={c.id}>
									{c.nome}
								</MenuItem>
							))}
						</TextField>
					</Grid>
					<Grid size={{ xs: 12, md: 6 }}>
						{receber ? (
							<Autocomplete
								options={clientes}
								value={form.cliente}
								onChange={(_e, v) => set("cliente", v)}
								getOptionLabel={(c) => `${nomeCliente(c)} [${c.codigo}]`}
								isOptionEqualToValue={(a, b) => a.id === b.id}
								renderInput={(params) => <TextField {...params} label="Cliente" />}
							/>
						) : (
							<TextField
								fullWidth
								label="Fornecedor / favorecido"
								value={form.fornecedor}
								onChange={(e) => set("fornecedor", e.target.value)}
							/>
						)}
					</Grid>
					<Grid size={{ xs: 12, md: 6 }}>
						{receber ? (
							<TextField
								fullWidth
								label="Pagador (se não for cliente)"
								value={form.fornecedor}
								onChange={(e) => set("fornecedor", e.target.value)}
							/>
						) : (
							<TextField
								fullWidth
								label="Documento (NF, boleto)"
								value={form.documento}
								onChange={(e) => set("documento", e.target.value)}
							/>
						)}
					</Grid>
					<Grid size={{ xs: 12, md: 6 }}>
						<TextField
							select
							fullWidth
							label="Conta"
							value={form.contaId}
							onChange={(e) => set("contaId", e.target.value)}
						>
							<MenuItem value="">Sem conta</MenuItem>
							{contas
								.filter((c) => c.ativa || c.id === form.contaId)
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
							label="Forma de pagamento"
							value={form.formaPagamento}
							onChange={(e) => set("formaPagamento", e.target.value)}
						>
							<MenuItem value="">—</MenuItem>
							{FORMAS_PAGAMENTO.map((f) => (
								<MenuItem key={f} value={f}>
									{f}
								</MenuItem>
							))}
						</TextField>
					</Grid>
					{receber ? (
						<Grid size={12}>
							<TextField
								fullWidth
								label="Documento (NF, contrato)"
								value={form.documento}
								onChange={(e) => set("documento", e.target.value)}
							/>
						</Grid>
					) : null}
					<Grid size={12}>
						<TextField
							fullWidth
							multiline
							minRows={2}
							label="Observações"
							value={form.observacoes}
							onChange={(e) => set("observacoes", e.target.value)}
						/>
					</Grid>

					{editando ? null : (
						<Grid size={12}>
							<Stack spacing={1.5}>
								<Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: { sm: "center" } }}>
									<TextField
										select
										size="small"
										label="Repetir"
										value={form.repetir}
										onChange={(e) => set("repetir", e.target.value as Form["repetir"])}
										sx={{ minWidth: 240 }}
									>
										<MenuItem value="">Não repetir</MenuItem>
										<MenuItem value="parcelas">Parcelar o valor</MenuItem>
										<MenuItem value="mensal">Repetir todo mês (mesmo valor)</MenuItem>
									</TextField>
									{form.repetir ? (
										<TextField
											size="small"
											label={form.repetir === "parcelas" ? "Parcelas" : "Meses"}
											value={form.vezes}
											onChange={(e) => set("vezes", e.target.value.replaceAll(/\D/g, ""))}
											sx={{ width: 120 }}
										/>
									) : null}
								</Stack>
								{form.repetir ? null : (
									<Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: { sm: "center" } }}>
										<FormControlLabel
											control={<Checkbox checked={form.jaPago} onChange={(e) => set("jaPago", e.target.checked)} />}
											label={receber ? "Já foi recebido" : "Já foi pago"}
										/>
										{form.jaPago ? (
											<TextField
												size="small"
												type="date"
												label={receber ? "Recebido em" : "Pago em"}
												value={form.dataPagamento}
												onChange={(e) => set("dataPagamento", e.target.value)}
												slotProps={{ inputLabel: { shrink: true } }}
											/>
										) : null}
									</Stack>
								)}
								{form.repetir ? (
									<Typography variant="caption" color="text.secondary">
										Cria {Number.isInteger(vezes) && vezes >= 2 ? vezes : "N"} lançamentos, um por mês, todos em aberto.
										Depois dá para cancelar ou excluir &quot;este e os próximos&quot;.
									</Typography>
								) : null}
							</Stack>
						</Grid>
					)}
					{erro ? (
						<Grid size={12}>
							<Alert severity="error">{erro}</Alert>
						</Grid>
					) : null}
				</Grid>
			</DialogContent>
			<DialogActions>
				<Button onClick={onClose} disabled={salvando}>
					Cancelar
				</Button>
				<Button variant="contained" onClick={() => void salvar()} disabled={salvando}>
					Salvar
				</Button>
			</DialogActions>
		</Dialog>
	);
}
