"use client";

import * as React from "react";
import Accordion from "@mui/material/Accordion";
import AccordionDetails from "@mui/material/AccordionDetails";
import AccordionSummary from "@mui/material/AccordionSummary";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Divider from "@mui/material/Divider";
import FormControlLabel from "@mui/material/FormControlLabel";
import Grid from "@mui/material/Grid";
import LinearProgress from "@mui/material/LinearProgress";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { CaretDownIcon } from "@phosphor-icons/react/dist/ssr/CaretDown";
import { FileXlsIcon } from "@phosphor-icons/react/dist/ssr/FileXls";
import dayjs from "dayjs";

import { api } from "@/lib/api";
import {
	ORDEM_SEGMENTOS,
	SEGMENTOS,
	type Campanha,
	type ImportacaoResumo,
	type PreviaImportacao,
	type Segmento,
} from "@/lib/leads";
import { lerPlanilhaLeads, type CampoPlanilha, type PlanilhaLida } from "@/lib/planilha-leads";

interface Props {
	open: boolean;
	onClose: () => void;
	onImportado: (resumo: ImportacaoResumo, enfileirado: boolean) => void;
}

interface Padroes {
	mensagens: Record<Segmento, string>;
}

interface FormCampanha {
	nome: string;
	condicao: string;
	validaAte: string;
	instrucoes: string;
	mensagens: Record<Segmento, string>;
}

const NOVA = "nova";
const NENHUMA = "nenhuma";

const ROTULO_COLUNA: Record<CampoPlanilha, string> = {
	nome: "Nome",
	telefone: "Telefone",
	email: "E-mail",
	tipo: "Tipo de serviço",
	status: "Status",
	observacao: "Observação",
};

function formVazio(padroes: Padroes | null): FormCampanha {
	return {
		nome: `Reativação ${dayjs().format("MM/YYYY")}`,
		condicao: "",
		validaAte: dayjs().add(10, "day").format("YYYY-MM-DD"),
		instrucoes: "",
		mensagens: { ...(padroes?.mensagens ?? ({} as Record<Segmento, string>)) },
	};
}

function formDaCampanha(c: Campanha, padroes: Padroes | null): FormCampanha {
	return {
		nome: c.nome,
		condicao: c.condicao ?? "",
		validaAte: c.validaAte ? dayjs(c.validaAte).format("YYYY-MM-DD") : "",
		instrucoes: c.instrucoes ?? "",
		mensagens: { ...(padroes?.mensagens ?? ({} as Record<Segmento, string>)), ...c.mensagens },
	};
}

/** Motivos agrupados ("Já fechou (planilha: X)" → "Já fechou"). */
function agruparMotivos(previa: PreviaImportacao): [string, number][] {
	const grupos = new Map<string, number>();
	for (const i of previa.ignoradas) {
		const chave = i.motivo.replace(/\s*\(.*\)$/, "");
		grupos.set(chave, (grupos.get(chave) ?? 0) + 1);
	}
	return [...grupos.entries()].sort((a, b) => b[1] - a[1]);
}

export function ImportarLeadsDialog({ open, onClose, onImportado }: Props): React.JSX.Element {
	const [arquivo, setArquivo] = React.useState<File | null>(null);
	const [planilha, setPlanilha] = React.useState<PlanilhaLida | null>(null);
	const [previa, setPrevia] = React.useState<PreviaImportacao | null>(null);
	const [padroes, setPadroes] = React.useState<Padroes | null>(null);
	const [campanhas, setCampanhas] = React.useState<Campanha[]>([]);
	const [escolha, setEscolha] = React.useState<string>(NOVA);
	const [form, setForm] = React.useState<FormCampanha>(formVazio(null));
	const [enfileirar, setEnfileirar] = React.useState(false);
	const [ocupado, setOcupado] = React.useState<string | null>(null);
	const [erro, setErro] = React.useState<string | null>(null);
	const entrada = React.useRef<HTMLInputElement>(null);

	React.useEffect(() => {
		if (!open) return;
		setArquivo(null);
		setPlanilha(null);
		setPrevia(null);
		setEscolha(NOVA);
		setEnfileirar(false);
		setErro(null);
		setOcupado(null);
		Promise.all([api<Padroes>("/campanhas-leads/padroes"), api<Campanha[]>("/campanhas-leads")])
			.then(([p, c]) => {
				setPadroes(p);
				setCampanhas(c.filter((x) => x.ativa));
				setForm(formVazio(p));
			})
			.catch((error: unknown) => setErro(error instanceof Error ? error.message : "Erro ao carregar as campanhas"));
	}, [open]);

	async function escolherArquivo(f: File | undefined): Promise<void> {
		if (!f) return;
		setErro(null);
		setPrevia(null);
		setPlanilha(null);
		setArquivo(f);
		setOcupado("Lendo a planilha…");
		try {
			const lida = await lerPlanilhaLeads(f);
			setPlanilha(lida);
			setOcupado("Conferindo com os leads e clientes cadastrados…");
			setPrevia(
				await api<PreviaImportacao>("/importacoes-leads/previa", {
					method: "POST",
					body: JSON.stringify({ arquivo: f.name, linhas: lida.linhas }),
				})
			);
		} catch (error) {
			setErro(error instanceof Error ? error.message : "Não foi possível ler a planilha");
		} finally {
			setOcupado(null);
		}
	}

	function mudarEscolha(valor: string): void {
		setEscolha(valor);
		const c = campanhas.find((x) => x.id === valor);
		setForm(c ? formDaCampanha(c, padroes) : formVazio(padroes));
	}

	/** Só manda os textos que mudaram em relação ao padrão. */
	function corpoCampanha() {
		const mensagens = Object.fromEntries(
			ORDEM_SEGMENTOS.filter(
				(s) => form.mensagens[s]?.trim() && form.mensagens[s].trim() !== padroes?.mensagens[s]?.trim()
			).map((s) => [s, form.mensagens[s].trim()])
		);
		return {
			nome: form.nome.trim(),
			condicao: form.condicao.trim() || null,
			validaAte: form.validaAte || null,
			instrucoes: form.instrucoes.trim() || null,
			mensagens,
		};
	}

	async function importar(): Promise<void> {
		if (!arquivo || !planilha || !previa) return;
		if (escolha !== NENHUMA && form.nome.trim().length < 2) {
			setErro("Dê um nome à campanha.");
			return;
		}
		setErro(null);
		setOcupado("Importando…");
		try {
			let campanhaId: string | null = null;
			if (escolha !== NENHUMA) {
				const salva = await api<Campanha>(escolha === NOVA ? "/campanhas-leads" : `/campanhas-leads/${escolha}`, {
					method: escolha === NOVA ? "POST" : "PUT",
					body: JSON.stringify(corpoCampanha()),
				});
				campanhaId = salva.id;
			}
			const resumo = await api<ImportacaoResumo>("/importacoes-leads", {
				method: "POST",
				body: JSON.stringify({ arquivo: arquivo.name, linhas: planilha.linhas, campanhaId, enfileirar }),
			});
			onImportado(resumo, enfileirar);
		} catch (error) {
			setErro(error instanceof Error ? error.message : "Erro ao importar");
		} finally {
			setOcupado(null);
		}
	}

	const semCondicao = escolha !== NENHUMA && !form.condicao.trim();
	const segmentosComLeads = previa ? ORDEM_SEGMENTOS.filter((s) => previa.porSegmento[s] > 0) : [];

	return (
		<Dialog open={open} onClose={ocupado ? undefined : onClose} maxWidth="md" fullWidth>
			<DialogTitle>Importar leads de planilha</DialogTitle>
			<DialogContent dividers>
				<Stack spacing={3}>
					<Typography variant="body2" color="text.secondary">
						Envie a planilha do comercial (.xlsx ou .csv) com as colunas NOME e TELEFONE (e, se tiver, STATUS, TIPO DE
						SERVIÇO e OBSERVAÇÃO). Quem já fechou, foi descartado, tem telefone inválido ou já está cadastrado fica de
						fora. Antes de importar você vê o resultado, e depois dá para reverter a importação.
					</Typography>

					<Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
						<Button
							variant="outlined"
							startIcon={<FileXlsIcon />}
							onClick={() => entrada.current?.click()}
							disabled={Boolean(ocupado)}
						>
							{arquivo ? "Trocar arquivo" : "Escolher planilha"}
						</Button>
						<Typography variant="body2">{arquivo?.name ?? "Nenhum arquivo escolhido"}</Typography>
						<input
							ref={entrada}
							type="file"
							hidden
							accept=".xlsx,.csv"
							onChange={(e) => {
								void escolherArquivo(e.target.files?.[0]);
								e.target.value = "";
							}}
						/>
					</Stack>

					{ocupado ? (
						<Stack spacing={1}>
							<LinearProgress />
							<Typography variant="caption" color="text.secondary">
								{ocupado}
							</Typography>
						</Stack>
					) : null}

					{planilha && previa ? (
						<>
							<Box>
								<Typography variant="subtitle2" sx={{ mb: 1 }}>
									Colunas encontradas{planilha.aba ? ` (aba ${planilha.aba})` : ""}
								</Typography>
								<Stack direction="row" sx={{ flexWrap: "wrap", gap: 1 }}>
									{(Object.keys(ROTULO_COLUNA) as CampoPlanilha[]).map((c) => (
										<Chip
											key={c}
											size="small"
											variant="outlined"
											color={planilha.colunas[c] ? "success" : "default"}
											label={`${ROTULO_COLUNA[c]}: ${planilha.colunas[c] ?? "não encontrada"}`}
										/>
									))}
								</Stack>
							</Box>

							<Alert severity={previa.importar > 0 ? "info" : "warning"} variant="outlined">
								<strong>{previa.importar}</strong> de {previa.totalLinhas} linhas entram como leads;{" "}
								<strong>{previa.ignorar}</strong> ficam de fora.
							</Alert>

							{previa.importar > 0 ? (
								<Box>
									<Typography variant="subtitle2" sx={{ mb: 1 }}>
										Por grupo (é a ordem de envio)
									</Typography>
									<Stack direction="row" sx={{ flexWrap: "wrap", gap: 1 }}>
										{segmentosComLeads.map((s) => (
											<Chip key={s} size="small" label={`${SEGMENTOS[s]}: ${previa.porSegmento[s]}`} />
										))}
									</Stack>
								</Box>
							) : null}

							{previa.ignorar > 0 ? (
								<Accordion variant="outlined" disableGutters>
									<AccordionSummary expandIcon={<CaretDownIcon />}>
										<Typography variant="body2">
											Ficam de fora:{" "}
											{agruparMotivos(previa)
												.map(([m, n]) => `${m} (${n})`)
												.join(" · ")}
										</Typography>
									</AccordionSummary>
									<AccordionDetails sx={{ maxHeight: 240, overflow: "auto" }}>
										{previa.ignoradas.map((i) => (
											<Typography key={`${i.linha}-${i.motivo}`} variant="caption" component="div">
												Linha {i.linha} · {i.nome}: {i.motivo}
											</Typography>
										))}
									</AccordionDetails>
								</Accordion>
							) : null}

							{previa.importar > 0 ? (
								<>
									<Divider />
									<Stack spacing={2}>
										<Typography variant="subtitle1">Campanha</Typography>
										<Typography variant="body2" color="text.secondary">
											A campanha define a primeira mensagem de cada grupo e a condição especial que o assistente pode
											citar na conversa.
										</Typography>
										<TextField
											select
											label="Campanha"
											value={escolha}
											onChange={(e) => mudarEscolha(e.target.value)}
											size="small"
										>
											<MenuItem value={NOVA}>Nova campanha</MenuItem>
											{campanhas.map((c) => (
												<MenuItem key={c.id} value={c.id}>
													{c.nome} ({c.total} leads)
												</MenuItem>
											))}
											<MenuItem value={NENHUMA}>Sem campanha (mensagem padrão do assistente)</MenuItem>
										</TextField>

										{escolha === NENHUMA ? null : (
											<Grid container spacing={2}>
												<Grid size={{ xs: 12, md: 6 }}>
													<TextField
														fullWidth
														size="small"
														label="Nome da campanha"
														value={form.nome}
														onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))}
													/>
												</Grid>
												<Grid size={{ xs: 12, md: 6 }}>
													<TextField
														fullWidth
														size="small"
														type="date"
														label="Condição válida até"
														value={form.validaAte}
														onChange={(e) => setForm((f) => ({ ...f, validaAte: e.target.value }))}
														slotProps={{ inputLabel: { shrink: true } }}
													/>
												</Grid>
												<Grid size={12}>
													<TextField
														fullWidth
														size="small"
														label="Condição especial"
														placeholder="Ex.: 3 meses com 50% de desconto na mensalidade"
														value={form.condicao}
														onChange={(e) => setForm((f) => ({ ...f, condicao: e.target.value }))}
														helperText={
															semCondicao
																? 'Sem condição, as mensagens dizem apenas "uma condição especial" e o assistente não fala de valores.'
																: "O assistente cita a condição exatamente como está escrita aqui."
														}
													/>
												</Grid>
												<Grid size={12}>
													<Typography variant="subtitle2" sx={{ mb: 1 }}>
														Primeira mensagem por grupo
													</Typography>
													<Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 1.5 }}>
														Use {"{primeiroNome}"}, {"{condicao}"}, {"{validade}"} e {"{escritorio}"}: são trocados
														pelos dados de cada lead e da campanha.
													</Typography>
													<Stack spacing={2}>
														{segmentosComLeads.map((s) => (
															<TextField
																key={s}
																fullWidth
																multiline
																minRows={2}
																size="small"
																label={`${SEGMENTOS[s]} (${previa.porSegmento[s]})`}
																value={form.mensagens[s] ?? ""}
																onChange={(e) =>
																	setForm((f) => ({ ...f, mensagens: { ...f.mensagens, [s]: e.target.value } }))
																}
															/>
														))}
													</Stack>
												</Grid>
												<Grid size={12}>
													<TextField
														fullWidth
														multiline
														minRows={2}
														size="small"
														label="Orientação extra ao assistente (opcional)"
														placeholder="Ex.: se perguntarem, a condição vale para planos a partir do Simples Nacional."
														value={form.instrucoes}
														onChange={(e) => setForm((f) => ({ ...f, instrucoes: e.target.value }))}
													/>
												</Grid>
											</Grid>
										)}

										<FormControlLabel
											control={<Checkbox checked={enfileirar} onChange={(e) => setEnfileirar(e.target.checked)} />}
											label="Já colocar na fila do assistente (envia aos poucos, no horário e no limite diário configurados, começando por quem estava negociando)"
										/>
									</Stack>
								</>
							) : null}
						</>
					) : null}

					{erro ? <Alert severity="error">{erro}</Alert> : null}
				</Stack>
			</DialogContent>
			<DialogActions>
				<Button onClick={onClose} disabled={Boolean(ocupado)}>
					Cancelar
				</Button>
				<Button
					variant="contained"
					onClick={() => void importar()}
					disabled={!previa || previa.importar === 0 || Boolean(ocupado)}
				>
					{previa && previa.importar > 0 ? `Importar ${previa.importar} leads` : "Importar"}
				</Button>
			</DialogActions>
		</Dialog>
	);
}
