"use client";

import * as React from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";

import { api } from "@/lib/api";
import { brl, FORMAS_PAGAMENTO, hojeIso, lerValor, type Conta, type Lancamento } from "@/lib/financeiro";

interface Props {
	/** Um lançamento ou vários (baixa em lote). */
	lancamentos: Lancamento[];
	contas: Conta[];
	onClose: () => void;
	onDone: (texto: string) => void;
}

export function BaixaDialog({ lancamentos, contas, onClose, onDone }: Props): React.JSX.Element {
	const aberto = lancamentos.length > 0;
	const um = lancamentos.length === 1 ? lancamentos[0]! : null;
	const receber = lancamentos.every((l) => l.tipo === "RECEBER");
	const total = lancamentos.reduce((s, l) => s + l.valor, 0);
	const [data, setData] = React.useState(hojeIso());
	const [valorPago, setValorPago] = React.useState("");
	const [contaId, setContaId] = React.useState("");
	const [forma, setForma] = React.useState("");
	const [erro, setErro] = React.useState<string | null>(null);
	const [salvando, setSalvando] = React.useState(false);

	React.useEffect(() => {
		if (!aberto) return;
		setData(hojeIso());
		setValorPago(um ? String(um.valor).replace(".", ",") : "");
		setContaId(um?.contaId ?? contas.find((c) => c.ativa)?.id ?? "");
		setForma(um?.formaPagamento ?? "");
		setErro(null);
		// eslint-disable-next-line react-hooks/exhaustive-deps -- reinicia ao abrir
	}, [aberto]);

	async function confirmar(): Promise<void> {
		const valor = um ? lerValor(valorPago) : null;
		if (um && (!valor || valor <= 0)) return setErro("Informe o valor pago.");
		setSalvando(true);
		setErro(null);
		const corpo = { data, contaId: contaId || null, formaPagamento: forma || null };
		try {
			await (um
				? api(`/financeiro/lancamentos/${um.id}/baixar`, {
						method: "POST",
						body: JSON.stringify({ ...corpo, valorPago: valor === um.valor ? null : valor }),
					})
				: api("/financeiro/lancamentos/baixar-lote", {
						method: "POST",
						body: JSON.stringify({ ...corpo, ids: lancamentos.map((l) => l.id) }),
					}));
			onDone(
				um
					? receber
						? "Recebimento registrado."
						: "Pagamento registrado."
					: `${lancamentos.length} baixas registradas.`
			);
		} catch (error) {
			setErro(error instanceof Error ? error.message : "Erro ao dar baixa");
		} finally {
			setSalvando(false);
		}
	}

	return (
		<Dialog open={aberto} onClose={salvando ? undefined : onClose} maxWidth="xs" fullWidth>
			<DialogTitle>{receber ? "Registrar recebimento" : "Registrar pagamento"}</DialogTitle>
			<DialogContent dividers>
				<Stack spacing={2}>
					<Typography variant="body2" color="text.secondary">
						{um ? `${um.descricao} · ${brl(um.valor)}` : `${lancamentos.length} lançamentos · total ${brl(total)}`}
					</Typography>
					<TextField
						type="date"
						label={receber ? "Recebido em" : "Pago em"}
						value={data}
						onChange={(e) => setData(e.target.value)}
						slotProps={{ inputLabel: { shrink: true } }}
					/>
					{um ? (
						<TextField
							label="Valor efetivo (R$)"
							value={valorPago}
							onChange={(e) => setValorPago(e.target.value)}
							inputMode="decimal"
							helperText="Mude se houve juros, multa ou desconto."
						/>
					) : null}
					<TextField select label="Conta" value={contaId} onChange={(e) => setContaId(e.target.value)}>
						<MenuItem value="">Sem conta</MenuItem>
						{contas
							.filter((c) => c.ativa)
							.map((c) => (
								<MenuItem key={c.id} value={c.id}>
									{c.nome}
								</MenuItem>
							))}
					</TextField>
					<TextField select label="Forma de pagamento" value={forma} onChange={(e) => setForma(e.target.value)}>
						<MenuItem value="">—</MenuItem>
						{FORMAS_PAGAMENTO.map((f) => (
							<MenuItem key={f} value={f}>
								{f}
							</MenuItem>
						))}
					</TextField>
					{erro ? <Alert severity="error">{erro}</Alert> : null}
				</Stack>
			</DialogContent>
			<DialogActions>
				<Button onClick={onClose} disabled={salvando}>
					Cancelar
				</Button>
				<Button variant="contained" color="success" onClick={() => void confirmar()} disabled={salvando}>
					Confirmar
				</Button>
			</DialogActions>
		</Dialog>
	);
}
