"use client";

import * as React from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Collapse from "@mui/material/Collapse";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react/dist/ssr/ArrowCounterClockwise";
import { PaperPlaneTiltIcon } from "@phosphor-icons/react/dist/ssr/PaperPlaneTilt";
import dayjs from "dayjs";

import { api } from "@/lib/api";
import type { Campanha, ImportacaoResumo, UltimaImportacao } from "@/lib/leads";

interface Props {
	/** Muda quando a lista de leads muda (recarrega o resumo). */
	versao: number;
	onAviso: (texto: string, erro?: boolean) => void;
}

interface Resposta {
	ultima: UltimaImportacao | null;
	historico: ImportacaoResumo[];
}

const data = (iso: string) => dayjs(iso).format("DD/MM/YYYY [às] HH:mm");

function descreverHistorico(i: ImportacaoResumo): string {
	const base = `${data(i.createdAt)} · ${i.arquivo} · ${i.importados} importados, ${i.ignorados} de fora${i.importadoPor ? ` · ${i.importadoPor.nome}` : ""}`;
	if (!i.revertidaEm) return base;
	return `${base} — revertida em ${data(i.revertidaEm)}${i.revertidaPor ? ` por ${i.revertidaPor.nome}` : ""} (${i.removidos ?? 0} removidos, ${i.mantidos ?? 0} mantidos)`;
}

/** Última importação de planilha: enviar a campanha para a fila ou reverter. */
export function ImportacoesLeads({ versao, onAviso }: Props): React.JSX.Element | null {
	const [dados, setDados] = React.useState<Resposta | null>(null);
	const [campanhas, setCampanhas] = React.useState<Campanha[]>([]);
	const [confirmar, setConfirmar] = React.useState(false);
	const [historico, setHistorico] = React.useState(false);
	const [ocupado, setOcupado] = React.useState(false);

	React.useEffect(() => {
		api<Resposta>("/importacoes-leads")
			.then(setDados)
			.catch(() => setDados(null));
		api<Campanha[]>("/campanhas-leads")
			.then(setCampanhas)
			.catch(() => setCampanhas([]));
	}, [versao]);

	if (!dados || dados.historico.length === 0) return null;
	const ultima = dados.ultima;
	const campanha = ultima?.campanha ? campanhas.find((c) => c.id === ultima.campanha?.id) : null;
	const novos = campanha?.porStatus.NOVO ?? 0;

	async function reverter(): Promise<void> {
		if (!ultima) return;
		setOcupado(true);
		try {
			const r = await api<ImportacaoResumo>(`/importacoes-leads/${ultima.id}/reverter`, { method: "POST" });
			setConfirmar(false);
			onAviso(
				`Importação revertida: ${r.removidos ?? 0} lead(s) removido(s)${r.mantidos ? `; ${r.mantidos} já chamado(s) continuam na lista` : ""}.`
			);
		} catch (error) {
			onAviso(error instanceof Error ? error.message : "Erro ao reverter", true);
		} finally {
			setOcupado(false);
		}
	}

	async function enfileirar(): Promise<void> {
		if (!campanha) return;
		setOcupado(true);
		try {
			const r = await api<{ enfileirados: number }>(`/campanhas-leads/${campanha.id}/enfileirar`, { method: "POST" });
			onAviso(`${r.enfileirados} lead(s) da campanha entraram na fila do assistente.`);
		} catch (error) {
			onAviso(error instanceof Error ? error.message : "Erro ao colocar na fila", true);
		} finally {
			setOcupado(false);
		}
	}

	return (
		<Paper variant="outlined" sx={{ p: 2 }}>
			<Stack spacing={1.5}>
				<Stack
					direction={{ xs: "column", md: "row" }}
					sx={{ justifyContent: "space-between", gap: 1.5, alignItems: { md: "center" } }}
				>
					<Stack spacing={0.5}>
						<Typography variant="subtitle2">
							{ultima ? `Última importação: ${ultima.arquivo}` : "Nenhuma importação para reverter"}
						</Typography>
						{ultima ? (
							<Typography variant="body2" color="text.secondary">
								{data(ultima.createdAt)}
								{ultima.importadoPor ? ` por ${ultima.importadoPor.nome}` : ""} · {ultima.importados} importados,{" "}
								{ultima.ignorados} de fora
								{ultima.campanha ? ` · campanha ${ultima.campanha.nome}` : ""}
								{novos > 0 ? ` · ${novos} ainda não enviados ao assistente` : ""}
							</Typography>
						) : null}
					</Stack>
					<Stack direction="row" spacing={1} sx={{ flexShrink: 0 }}>
						{campanha && novos > 0 ? (
							<Button
								size="small"
								variant="contained"
								startIcon={<PaperPlaneTiltIcon />}
								disabled={ocupado}
								onClick={() => void enfileirar()}
							>
								Colocar {novos} na fila
							</Button>
						) : null}
						{ultima ? (
							<Button
								size="small"
								color="error"
								variant="outlined"
								startIcon={<ArrowCounterClockwiseIcon />}
								disabled={ocupado}
								onClick={() => setConfirmar(true)}
							>
								Reverter importação
							</Button>
						) : null}
						<Button size="small" onClick={() => setHistorico((h) => !h)}>
							{historico ? "Ocultar histórico" : "Histórico"}
						</Button>
					</Stack>
				</Stack>
				<Collapse in={historico} unmountOnExit>
					<Stack spacing={0.5}>
						{dados.historico.map((i) => (
							<Typography key={i.id} variant="caption" color={i.revertidaEm ? "text.disabled" : "text.secondary"}>
								{descreverHistorico(i)}
							</Typography>
						))}
					</Stack>
				</Collapse>
			</Stack>

			<Dialog open={confirmar} onClose={ocupado ? undefined : () => setConfirmar(false)} maxWidth="sm" fullWidth>
				<DialogTitle>Reverter a última importação?</DialogTitle>
				<DialogContent>
					{ultima ? (
						<Stack spacing={2}>
							<DialogContentText>
								Planilha <strong>{ultima.arquivo}</strong>, importada em {data(ultima.createdAt)}.
							</DialogContentText>
							<Alert severity="warning" variant="outlined">
								{ultima.removiveis} lead(s) que ainda não foram chamados serão <strong>apagados</strong>, inclusive os
								que estão na fila.
							</Alert>
							{ultima.jaChamados > 0 ? (
								<Alert severity="info" variant="outlined">
									{ultima.jaChamados} lead(s) já receberam mensagem do assistente e <strong>continuam</strong> na lista:
									a mensagem enviada não tem como ser desfeita. Se precisar, descarte esses leads um a um.
								</Alert>
							) : null}
							<DialogContentText variant="body2">
								Depois de reverter, você pode importar a planilha corrigida de novo. A campanha não é apagada.
							</DialogContentText>
						</Stack>
					) : null}
				</DialogContent>
				<DialogActions>
					<Button onClick={() => setConfirmar(false)} disabled={ocupado}>
						Cancelar
					</Button>
					<Button color="error" variant="contained" onClick={() => void reverter()} disabled={ocupado}>
						Reverter
					</Button>
				</DialogActions>
			</Dialog>
		</Paper>
	);
}
