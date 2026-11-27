// Leitura da planilha de leads no navegador (.xlsx ou .csv). Acha a aba e a
// linha de cabeçalho com NOME + TELEFONE e identifica as colunas pelo nome,
// do jeito que o comercial costuma montar (ex.: "FLUXO DE LEADS - APT").

export type Celula = string | number | boolean | Date | null | undefined;

export interface LinhaPlanilha {
	linha: number;
	nome: string | null;
	telefone: string | null;
	email: string | null;
	tipo: string | null;
	status: string | null;
	observacao: string | null;
}

export type CampoPlanilha = Exclude<keyof LinhaPlanilha, "linha">;

export interface PlanilhaLida {
	aba: string | null;
	/** Nome da coluna usada para cada campo (null = não encontrada). */
	colunas: Record<CampoPlanilha, string | null>;
	linhas: LinhaPlanilha[];
}

const normal = (v: Celula): string =>
	String(v ?? "")
		.normalize("NFD")
		.replaceAll(/[̀-ͯ]/g, "")
		.toUpperCase()
		.replaceAll(/\s+/g, " ")
		.trim();

// Ordem importa: a primeira regra que casar com o cabeçalho vence.
const REGRAS: Record<CampoPlanilha, RegExp[]> = {
	nome: [/^NOME$/, /^NOME (DO )?(LEAD|CLIENTE|CONTATO)$/, /^NOME\b/],
	telefone: [/^TELEFONE$/, /^(CELULAR|WHATSAPP|FONE)$/, /^TEL\b.*NUMERO/, /TELEFONE|CELULAR|WHATSAPP/],
	email: [/^E-?MAIL$/, /E-?MAIL/],
	tipo: [/^TIPO DE SERVICO$/, /SERVICO|INTERESSE/, /^MOTIVO/],
	status: [/^STATUS$/, /^STATUS\b/, /^SITUACAO$/],
	observacao: [/^OBSERVACAO$/, /^OBSERVACAO\b/, /^OBS\b/],
};

function acharCabecalho(dados: Celula[][]): number {
	for (let i = 0; i < Math.min(dados.length, 30); i++) {
		const cab = (dados[i] ?? []).map((c) => normal(c));
		if (cab.some((c) => REGRAS.nome.some((r) => r.test(c))) && cab.some((c) => REGRAS.telefone.some((r) => r.test(c))))
			return i;
	}
	return -1;
}

const digitos = (v: Celula) => String(v ?? "").replaceAll(/\D/g, "");

function texto(v: Celula): string | null {
	if (v === null || v === undefined) return null;
	if (v instanceof Date) return v.toISOString().slice(0, 10);
	return String(v).trim() || null;
}

const valorDaColuna = (linha: Celula[], indice: number) => (indice === -1 ? null : texto(linha[indice]));

/** Converte as linhas de uma aba; null se não achar o cabeçalho. */
export function mapearAba(dados: Celula[][], aba: string | null = null): PlanilhaLida | null {
	const iCab = acharCabecalho(dados);
	if (iCab < 0) return null;
	const cab = (dados[iCab] ?? []).map((c) => normal(c));
	const original = (dados[iCab] ?? []).map((c) => String(c ?? "").trim());
	const usadas = new Set<number>();
	const indice = {} as Record<CampoPlanilha, number>;
	for (const campo of Object.keys(REGRAS) as CampoPlanilha[]) {
		indice[campo] = -1;
		for (const regra of REGRAS[campo]) {
			const i = cab.findIndex((c, j) => !usadas.has(j) && regra.test(c));
			if (i !== -1) {
				indice[campo] = i;
				usadas.add(i);
				break;
			}
		}
	}
	// Outras colunas de telefone servem de reserva quando a principal está vazia
	// (ex.: "TEL. (SÓ NÚMEROS)"; a coluna "WHATSAPP" costuma ser só um link).
	const reservas = cab
		.map((c, i) => (i !== indice.telefone && /TEL|CELULAR|WHATSAPP|FONE/.test(c) ? i : -1))
		.filter((i) => i >= 0);

	const linhas: LinhaPlanilha[] = [];
	for (let i = iCab + 1; i < dados.length; i++) {
		const l = dados[i] ?? [];
		let telefone = valorDaColuna(l, indice.telefone);
		if (digitos(telefone).length < 10) {
			const alternativa = reservas.map((j) => l[j]).find((v) => digitos(v).length >= 10);
			if (alternativa !== undefined) telefone = texto(alternativa);
		}
		const nome = valorDaColuna(l, indice.nome);
		if (!nome && !telefone) continue;
		linhas.push({
			linha: i + 1,
			nome,
			telefone,
			email: valorDaColuna(l, indice.email),
			tipo: valorDaColuna(l, indice.tipo),
			status: valorDaColuna(l, indice.status),
			observacao: valorDaColuna(l, indice.observacao),
		});
	}
	const colunas = Object.fromEntries(
		(Object.keys(REGRAS) as CampoPlanilha[]).map((c) => [c, indice[c] >= 0 ? original[indice[c]] || null : null])
	) as Record<CampoPlanilha, string | null>;
	return { aba, colunas, linhas };
}

/** CSV com ; ou , (o Excel em português salva com ;), aspas e quebras de linha. */
export function lerCsv(conteudo: string): Celula[][] {
	const texto = conteudo.replace(/^\uFEFF/, "");
	const primeira = texto.split(/\r?\n/, 1)[0] ?? "";
	const sep = (primeira.match(/;/g)?.length ?? 0) >= (primeira.match(/,/g)?.length ?? 0) ? ";" : ",";
	const linhas: Celula[][] = [];
	let atual: string[] = [];
	let campo = "";
	let aspas = false;
	const fecharLinha = () => {
		atual.push(campo);
		linhas.push(atual);
		atual = [];
		campo = "";
	};
	for (let i = 0; i < texto.length; i++) {
		const c = texto[i];
		if (aspas) {
			if (c !== '"') campo += c;
			else if (texto[i + 1] === '"') {
				campo += '"';
				i++;
			} else aspas = false;
			continue;
		}
		switch (c) {
			case '"': {
				aspas = true;
				break;
			}
			case sep: {
				atual.push(campo);
				campo = "";
				break;
			}
			case "\r": {
				if (texto[i + 1] === "\n") i++;
				fecharLinha();
				break;
			}
			case "\n": {
				fecharLinha();
				break;
			}
			default: {
				campo += c;
			}
		}
	}
	if (campo || atual.length > 0) fecharLinha();
	return linhas;
}

/** Lê o arquivo escolhido e devolve a primeira aba com cabeçalho de leads. */
export async function lerPlanilhaLeads(arquivo: File): Promise<PlanilhaLida> {
	const nome = arquivo.name.toLowerCase();
	if (nome.endsWith(".csv") || nome.endsWith(".txt")) {
		const lida = mapearAba(lerCsv(await arquivo.text()));
		if (!lida) throw new Error("Não encontrei as colunas NOME e TELEFONE no arquivo.");
		return lida;
	}
	if (!nome.endsWith(".xlsx"))
		throw new Error("Use uma planilha .xlsx (Excel) ou .csv. Arquivos .xls antigos: salve como .xlsx antes.");
	const { default: lerExcel } = await import("read-excel-file/browser");
	const abas = await lerExcel(arquivo);
	for (const { sheet, data } of abas) {
		const lida = mapearAba(data as Celula[][], sheet);
		if (lida && lida.linhas.length > 0) return lida;
	}
	throw new Error("Não encontrei uma aba com as colunas NOME e TELEFONE na planilha.");
}
