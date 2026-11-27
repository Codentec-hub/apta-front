"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Alert from "@mui/material/Alert";
import Snackbar from "@mui/material/Snackbar";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Typography from "@mui/material/Typography";

import { api } from "@/lib/api";
import type { Categoria, ClienteResumo, ConfiguracaoFinanceiro, Conta, TipoLancamento } from "@/lib/financeiro";

import { Configuracoes } from "./configuracoes";
import { Dre } from "./dre";
import { FluxoCaixa } from "./fluxo-caixa";
import { Honorarios } from "./honorarios";
import { Inadimplencia } from "./inadimplencia";
import { Lancamentos } from "./lancamentos";
import { VisaoGeral } from "./visao-geral";

const ABAS = [
	{ valor: "geral", titulo: "Visão geral" },
	{ valor: "lancamentos", titulo: "Contas a pagar e receber" },
	{ valor: "honorarios", titulo: "Honorários" },
	{ valor: "inadimplencia", titulo: "Inadimplência" },
	{ valor: "fluxo", titulo: "Fluxo de caixa" },
	{ valor: "dre", titulo: "DRE" },
	{ valor: "configuracoes", titulo: "Configurações" },
];

type Filtro = { tipo?: TipoLancamento | ""; situacao?: string; clienteId?: string } | null;

export function FinanceiroView(): React.JSX.Element {
	const router = useRouter();
	const pathname = usePathname();
	const params = useSearchParams();
	const aba = ABAS.some((a) => a.valor === params.get("aba")) ? params.get("aba")! : "geral";

	const [categorias, setCategorias] = React.useState<Categoria[]>([]);
	const [grupos, setGrupos] = React.useState<Record<string, { rotulo: string; tipo: TipoLancamento }>>({});
	const [contas, setContas] = React.useState<Conta[]>([]);
	const [clientes, setClientes] = React.useState<ClienteResumo[]>([]);
	const [config, setConfig] = React.useState<ConfiguracaoFinanceiro | null>(null);
	const [versao, setVersao] = React.useState(0);
	const [filtro, setFiltro] = React.useState<Filtro>(null);
	const [aviso, setAviso] = React.useState<{ texto: string; erro?: boolean } | null>(null);

	React.useEffect(() => {
		// A primeira chamada prepara o plano de contas padrão; as outras vêm depois.
		api<{ categorias: Categoria[]; grupos: Record<string, { rotulo: string; tipo: TipoLancamento }> }>(
			"/financeiro/categorias"
		)
			.then((r) => {
				setCategorias(r.categorias);
				setGrupos(r.grupos);
				return Promise.all([
					api<Conta[]>("/financeiro/contas"),
					api<ConfiguracaoFinanceiro>("/financeiro/configuracao"),
				]);
			})
			.then(([c, cfg]) => {
				setContas(c);
				setConfig(cfg);
			})
			.catch((error: unknown) =>
				setAviso({ texto: error instanceof Error ? error.message : "Erro ao carregar", erro: true })
			);
	}, [versao]);

	React.useEffect(() => {
		api<(ClienteResumo & { ativo: boolean })[]>("/clientes")
			.then((cs) =>
				setClientes(
					cs
						.filter((c) => c.ativo)
						.map(({ id, razaoSocial, nomeFantasia, codigo, cnpj }) => ({ id, razaoSocial, nomeFantasia, codigo, cnpj }))
				)
			)
			.catch(() => setClientes([]));
	}, []);

	const irPara = (valor: string, f?: Filtro) => {
		setFiltro(f ?? null);
		const q = new URLSearchParams(params.toString());
		q.set("aba", valor);
		router.replace(`${pathname}?${q.toString()}`, { scroll: false });
	};

	const mudou = React.useCallback((texto: string, erro?: boolean) => {
		setAviso({ texto, erro });
		if (!erro) setVersao((v) => v + 1);
	}, []);

	return (
		<Stack spacing={3}>
			<Stack spacing={1}>
				<Typography variant="h4">Financeiro</Typography>
				<Typography color="text.secondary" variant="body2">
					Contas a pagar e a receber do escritório, honorários dos clientes, inadimplência, fluxo de caixa e DRE.
				</Typography>
			</Stack>

			<Tabs value={aba} onChange={(_e, v: string) => irPara(v)} variant="scrollable" allowScrollButtonsMobile>
				{ABAS.map((a) => (
					<Tab key={a.valor} value={a.valor} label={a.titulo} />
				))}
			</Tabs>

			{aba === "geral" ? <VisaoGeral versao={versao} onIrPara={irPara} /> : null}
			{aba === "lancamentos" ? (
				<Lancamentos
					categorias={categorias}
					contas={contas}
					clientes={clientes}
					versao={versao}
					onMudou={mudou}
					filtroInicial={filtro}
				/>
			) : null}
			{aba === "honorarios" ? (
				<Honorarios
					contas={contas}
					versao={versao}
					configAuto={config ? { ativo: config.gerarHonorariosAuto, dia: config.diaGeracao } : null}
					onMudou={mudou}
				/>
			) : null}
			{aba === "inadimplencia" ? (
				<Inadimplencia
					versao={versao}
					onVerLancamentos={(clienteId) => irPara("lancamentos", { tipo: "RECEBER", situacao: "PENDENTE", clienteId })}
				/>
			) : null}
			{aba === "fluxo" ? <FluxoCaixa versao={versao} /> : null}
			{aba === "dre" ? <Dre versao={versao} /> : null}
			{aba === "configuracoes" ? (
				<Configuracoes categorias={categorias} grupos={grupos} contas={contas} config={config} onMudou={mudou} />
			) : null}

			<Snackbar open={Boolean(aviso)} autoHideDuration={5000} onClose={() => setAviso(null)}>
				<Alert onClose={() => setAviso(null)} severity={aviso?.erro ? "error" : "success"} sx={{ width: "100%" }}>
					{aviso?.texto}
				</Alert>
			</Snackbar>
		</Stack>
	);
}
