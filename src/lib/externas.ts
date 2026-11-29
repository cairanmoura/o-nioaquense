/**
 * Dados de fora da Prefeitura sobre Nioaque: IBGE, Governo de MS (dados.ms.gov.br)
 * e Governo Federal (Portal da Transparencia da CGU).
 *
 * Tudo roda no job da Transparencia (fila) e fica em `transparencia_cache`; as
 * paginas so leem de la. Cada funcao devolve `null` quando a fonte esta fora do ar,
 * para o job tentar de novo depois sem apagar o ultimo resumo bom.
 */

import { AUTORES_EMENDAS } from './bancada';

export const IBGE_MUNICIPIO = '5005806';
/** CNPJ da Prefeitura Municipal de Nioaque (Tesouro Nacional / Receita Federal). */
export const CNPJ_PREFEITURA = '03073699000108';

const UA = 'Mozilla/5.0 (compatible; ONioaquense/1.0; +https://onioaquense.com)';

/** Conta as chamadas feitas (o plano gratis do Worker aceita no maximo 50 por execucao, contando as do Supabase). */
export interface Contador {
  n: number;
}

async function getJson<T>(url: string, headers: Record<string, string> = {}, tentativas = 3, cont?: Contador): Promise<T | null> {
  for (let i = 0; i < tentativas; i++) {
    try {
      if (cont) cont.n++;
      const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/json', ...headers }, signal: AbortSignal.timeout(20_000) });
      if (r.status === 429 || r.status >= 500) {
        await new Promise((ok) => setTimeout(ok, 1500 * (i + 1)));
        continue;
      }
      if (!r.ok) return null;
      return (await r.json()) as T;
    } catch {
      await new Promise((ok) => setTimeout(ok, 800 * (i + 1)));
    }
  }
  return null;
}

/** "397562,24" ou "R$ 100.000,00" -> numero. */
export function numeroBr(v: unknown): number {
  if (typeof v === 'number') return v;
  const s = String(v ?? '')
    .replace(/R\$|\s/g, '')
    .replace(/\./g, '')
    .replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();

/* -------------------------------------------------------------------------- */
/* IBGE                                                                        */
/* -------------------------------------------------------------------------- */

export interface SerieIbge {
  ano: number;
  valor: number;
}
export interface ResumoIbge {
  geradoEm: string;
  populacaoCenso: SerieIbge | null;
  densidade: number | null;
  area: number | null;
  estimativas: SerieIbge[];
  pibMilReais: SerieIbge | null;
  bovinos: SerieIbge | null;
  lavouras: { nome: string; ano: number; toneladas: number }[];
  pessoalOcupado: SerieIbge | null;
  pessoalAssalariado: SerieIbge | null;
}

type Agregado = {
  id: string;
  variavel: string;
  unidade: string;
  resultados: { classificacoes: { categoria: Record<string, string> }[]; series: { serie: Record<string, string> }[] }[];
}[];

const IBGE = 'https://servicodados.ibge.gov.br/api/v3/agregados';
const loc = `localidades=N6[${IBGE_MUNICIPIO}]`;

/** Ultimo valor numerico de uma serie ("-", ".." e "..." viram vazio). */
function ultimo(serie: Record<string, string> | undefined): SerieIbge | null {
  if (!serie) return null;
  const anos = Object.keys(serie).sort();
  for (let i = anos.length - 1; i >= 0; i--) {
    const n = Number(serie[anos[i]]);
    if (serie[anos[i]] && /^-?\d+(\.\d+)?$/.test(serie[anos[i]]) && Number.isFinite(n)) return { ano: Number(anos[i]), valor: n };
  }
  return null;
}
const porVariavel = (a: Agregado | null, id: string) => a?.find((v) => v.id === id)?.resultados[0]?.series[0]?.serie;

export async function buscarIbge(): Promise<ResumoIbge | null> {
  const [censo, estim, pib, rebanho, lavoura, ocup, area] = await Promise.all([
    getJson<Agregado>(`${IBGE}/4714/periodos/2022/variaveis/93|614?${loc}`),
    getJson<Agregado>(`${IBGE}/6579/periodos/-3/variaveis/9324?${loc}`),
    getJson<Agregado>(`${IBGE}/5938/periodos/-1/variaveis/37?${loc}`),
    getJson<Agregado>(`${IBGE}/3939/periodos/-1/variaveis/105?${loc}&classificacao=79[2670]`),
    getJson<Agregado>(`${IBGE}/1612/periodos/-1/variaveis/214?${loc}&classificacao=81[2713,2711,2696]`),
    getJson<Agregado>(`${IBGE}/1685/periodos/-1/variaveis/707|708?${loc}`),
    getJson<Agregado>(`${IBGE}/1301/periodos/-1/variaveis/615?${loc}`),
  ]);
  // sem o censo e a estimativa nao ha o que mostrar: trata como fora do ar
  if (!censo && !estim) return null;

  const estimativas: SerieIbge[] = [];
  const s = porVariavel(estim, '9324');
  if (s) for (const [ano, v] of Object.entries(s)) if (Number.isFinite(Number(v))) estimativas.push({ ano: Number(ano), valor: Number(v) });
  estimativas.sort((a, b) => a.ano - b.ano);

  const lavouras: ResumoIbge['lavouras'] = [];
  for (const r of lavoura?.[0]?.resultados ?? []) {
    const nome = Object.values(r.classificacoes[0]?.categoria ?? {})[0];
    const u = ultimo(r.series[0]?.serie);
    if (nome && u && u.valor > 0) lavouras.push({ nome, ano: u.ano, toneladas: u.valor });
  }

  return {
    geradoEm: new Date().toISOString(),
    populacaoCenso: ultimo(porVariavel(censo, '93')),
    densidade: ultimo(porVariavel(censo, '614'))?.valor ?? null,
    area: ultimo(porVariavel(area, '615'))?.valor ?? null,
    estimativas,
    pibMilReais: ultimo(porVariavel(pib, '37')),
    bovinos: ultimo(porVariavel(rebanho, '105')),
    lavouras,
    pessoalOcupado: ultimo(porVariavel(ocup, '707')),
    pessoalAssalariado: ultimo(porVariavel(ocup, '708')),
  };
}

/* -------------------------------------------------------------------------- */
/* Governo de MS (CKAN)                                                        */
/* -------------------------------------------------------------------------- */

const CKAN = 'https://www.dados.ms.gov.br/api/3/action';

export interface EmendaEstadual {
  numero: string;
  beneficiario: string;
  objeto: string;
  orgao: string;
  valor: number;
  deputado: string;
  status: string;
  atualizadoEm: string;
}
export interface ResumoEstado {
  ano: number;
  geradoEm: string;
  repasses: {
    total: number;
    /** soma por mes (indice 0 = janeiro) */
    porMes: number[];
    porTipo: { tipo: string; total: number }[];
    ultimoMes: number;
    /** meses (0 = janeiro) em que a fonte nao trouxe o ICMS: o valor do mes esta incompleto */
    mesesSemIcms: number[];
  };
  emendas: { total: number; quantidade: number; lista: EmendaEstadual[] };
}

type Ckan<T> = { success: boolean; result: T };

/** CSV com ';' e aspas duplas. */
export function lerCsv(txt: string): string[][] {
  const linhas: string[][] = [];
  let campo = '';
  let linha: string[] = [];
  let aspas = false;
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (aspas) {
      if (c === '"') {
        if (txt[i + 1] === '"') {
          campo += '"';
          i++;
        } else aspas = false;
      } else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === ';') {
      linha.push(campo);
      campo = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && txt[i + 1] === '\n') i++;
      linha.push(campo);
      campo = '';
      if (linha.some((x) => x.trim())) linhas.push(linha);
      linha = [];
    } else campo += c;
  }
  if (campo || linha.length) {
    linha.push(campo);
    linhas.push(linha);
  }
  return linhas;
}

async function repassesDoAno(ano: number): Promise<ResumoEstado['repasses'] | null> {
  const pkg = await getJson<Ckan<{ resources: { name: string; url: string }[] }>>(`${CKAN}/package_show?id=repasses-dos-municipios`);
  if (!pkg?.success) return null;
  // o nome do recurso termina em "MM/AAAA"; o id do datastore e' o final da URL do dump
  const meses = pkg.result.resources
    .map((r) => {
      const m = r.name.match(/(\d{2})\/(\d{4})\s*$/);
      const id = r.url.match(/dump\/([^/?#]+)/)?.[1];
      return m && id && Number(m[2]) === ano ? { mes: Number(m[1]), id } : null;
    })
    .filter((x): x is { mes: number; id: string } => !!x);

  const porMes = Array<number>(12).fill(0);
  const porTipo = new Map<string, number>();
  let ultimoMes = -1;
  let falhou = 0;
  const comIcms = new Set<number>();
  for (const { mes, id } of meses) {
    const r = await getJson<Ckan<{ records: Record<string, string>[] }>>(`${CKAN}/datastore_search?resource_id=${encodeURIComponent(id)}&q=NIOAQUE&limit=100`);
    if (!r?.success) {
      falhou++;
      continue;
    }
    for (const x of r.result.records) {
      if (!semAcento(x.Municipio ?? '').includes('NIOAQUE')) continue;
      const v = numeroBr(x.Valor_Total);
      porMes[mes - 1] += v;
      const tipo = (x.Tipo_Repasse ?? 'OUTROS').replace(/^REPASSE (DE |DO |DA )?/i, '').trim();
      porTipo.set(tipo, (porTipo.get(tipo) ?? 0) + v);
      if (/ICMS/i.test(tipo)) comIcms.add(mes - 1);
      ultimoMes = Math.max(ultimoMes, mes - 1);
    }
  }
  if (meses.length && falhou === meses.length) return null;
  const lista = [...porTipo].map(([tipo, total]) => ({ tipo, total })).sort((a, b) => b.total - a.total);
  const mesesSemIcms = Array.from({ length: ultimoMes + 1 }, (_, i) => i).filter((i) => !comIcms.has(i));
  return { total: porMes.reduce((s, v) => s + v, 0), porMes, porTipo: lista, ultimoMes, mesesSemIcms };
}

async function emendasDoAno(ano: number): Promise<ResumoEstado['emendas'] | null> {
  const pkg = await getJson<Ckan<{ resources: { name: string; format: string; url: string }[] }>>(`${CKAN}/package_show?id=emendas-parlamentares`);
  if (!pkg?.success) return null;
  const rec = pkg.result.resources.find((r) => r.format.toUpperCase() === 'CSV' && r.name.includes(String(ano)));
  // ano sem planilha publicada ainda: sem emendas, nao e' erro
  if (!rec) return { total: 0, quantidade: 0, lista: [] };
  let txt = '';
  try {
    const r = await fetch(rec.url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(30_000) });
    if (!r.ok) return null;
    txt = await r.text();
  } catch {
    return null;
  }
  const linhas = lerCsv(txt.replace(/^﻿/, ''));
  const cab = linhas[0]?.map((h) => semAcento(h.trim()));
  if (!cab) return null;
  const col = (nome: string) => cab.findIndex((h) => h.startsWith(nome));
  const iNum = col('N');
  const iBen = col('BENEFICIARIO(A)');
  const iMun = col('MUNICIPIO');
  const iObj = col('OBJETO');
  const iOrg = col('ORGAO');
  const iVal = col('VALOR');
  const iDep = col('NOMES(S) POLITICO');
  const iDep2 = col('DEPUTADO');
  const iSta = col('STATUS');
  const iAtu = col('ULTIMA');
  const lista: EmendaEstadual[] = [];
  for (const l of linhas.slice(1)) {
    if (!semAcento(l[iMun] ?? '').includes('NIOAQUE')) continue;
    lista.push({
      numero: l[iNum] ?? '',
      beneficiario: (l[iBen] ?? '').trim(),
      objeto: (l[iObj] ?? '').trim(),
      orgao: (l[iOrg] ?? '').trim(),
      valor: numeroBr(l[iVal]),
      deputado: ((l[iDep] || l[iDep2]) ?? '').trim(),
      status: (l[iSta] ?? '').trim(),
      atualizadoEm: (l[iAtu] ?? '').trim(),
    });
  }
  lista.sort((a, b) => b.valor - a.valor);
  return { total: lista.reduce((s, x) => s + x.valor, 0), quantidade: lista.length, lista };
}

export async function buscarEstado(ano: number): Promise<ResumoEstado | null> {
  const repasses = await repassesDoAno(ano);
  if (!repasses) return null;
  const emendas = await emendasDoAno(ano);
  if (!emendas) return null;
  return { ano, geradoEm: new Date().toISOString(), repasses, emendas };
}

/* -------------------------------------------------------------------------- */
/* Governo Federal (Portal da Transparencia / CGU)                             */
/* -------------------------------------------------------------------------- */

const CGU = 'https://api.portaldatransparencia.gov.br/api-de-dados';

export interface ResumoFederal {
  ano: number;
  geradoEm: string;
  /** dinheiro que saiu dos ministerios para a Prefeitura (pagamentos por orgao) */
  transferencias: {
    total: number;
    porMes: number[];
    porMinisterio: { nome: string; total: number; orgaos: { nome: string; total: number }[] }[];
    ultimoMes: number;
  };
  /** emendas individuais "Pix" (transferencia especial), do Transferegov */
  especiais: EmendaEspecial[];
  /** emendas da lista oficial com destino Nioaque, de parlamentares de MS (so aparece se houver) */
  emendas: EmendaFederal[];
  /** programas pagos direto as familias de Nioaque, por mes */
  programas: { nome: string; porMes: { mes: number; valor: number; beneficiarios: number }[]; ultimo: { mes: number; valor: number; beneficiarios: number } | null; totalAno: number }[];
}

export interface EmendaEspecial {
  parlamentar: string;
  /** valor empenhado (o que o Tesouro reservou/pagou para a Prefeitura) */
  valor: number;
  dataEmpenho: string;
  /** investimento ou custeio, conforme o plano de acao */
  destino: string;
}
export interface EmendaFederal {
  codigo: string;
  autor: string;
  tipo: string;
  funcao: string;
  subfuncao: string;
  empenhado: number;
  pago: number;
}

type RecursoRecebido = { anoMes: number; nomeOrgaoSuperior: string; nomeOrgao: string; valor: number };
type ProgramaMes = { dataReferencia: string; valor: number; quantidadeBeneficiados: number };

async function transferencias(ano: number, chave: string, cont?: Contador): Promise<ResumoFederal['transferencias'] | null> {
  const h = { 'chave-api-dados': chave };
  const todos: RecursoRecebido[] = [];
  for (let pagina = 1; pagina <= 60; pagina++) {
    const r = await getJson<RecursoRecebido[]>(
      `${CGU}/despesas/recursos-recebidos?mesAnoInicio=01/${ano}&mesAnoFim=12/${ano}&codigoFavorecido=${CNPJ_PREFEITURA}&pagina=${pagina}`,
      h,
      3,
      cont,
    );
    if (r === null) return null;
    if (!r.length) break;
    todos.push(...r);
    await new Promise((ok) => setTimeout(ok, 700)); // limite da API: 90 chamadas por minuto
  }
  const porMes = Array<number>(12).fill(0);
  const min = new Map<string, { total: number; orgaos: Map<string, number> }>();
  let ultimoMes = -1;
  for (const x of todos) {
    if (!x.valor) continue;
    const mes = (x.anoMes % 100) - 1;
    if (mes < 0 || mes > 11) continue;
    porMes[mes] += x.valor;
    ultimoMes = Math.max(ultimoMes, mes);
    const m = min.get(x.nomeOrgaoSuperior) ?? { total: 0, orgaos: new Map() };
    m.total += x.valor;
    m.orgaos.set(x.nomeOrgao, (m.orgaos.get(x.nomeOrgao) ?? 0) + x.valor);
    min.set(x.nomeOrgaoSuperior, m);
  }
  const porMinisterio = [...min]
    .map(([nome, m]) => ({
      nome,
      total: m.total,
      orgaos: [...m.orgaos].map(([n, total]) => ({ nome: n, total })).sort((a, b) => b.total - a.total),
    }))
    .sort((a, b) => b.total - a.total);
  return { total: porMes.reduce((s, v) => s + v, 0), porMes, porMinisterio, ultimoMes };
}

async function programa(nome: string, rota: string, ano: number, chave: string, cont?: Contador): Promise<ResumoFederal['programas'][number] | null> {
  const h = { 'chave-api-dados': chave };
  const porMes: { mes: number; valor: number; beneficiarios: number }[] = [];
  const hoje = new Date();
  const ultimoMesAno = ano === hoje.getUTCFullYear() ? hoje.getUTCMonth() + 1 : 12;
  let falhas = 0;
  for (let mes = 1; mes <= ultimoMesAno; mes++) {
    const r = await getJson<ProgramaMes[]>(`${CGU}/${rota}?mesAno=${ano}${String(mes).padStart(2, '0')}&codigoIbge=${IBGE_MUNICIPIO}&pagina=1`, h, 3, cont);
    if (r === null) {
      falhas++;
      continue;
    }
    const valor = r.reduce((s, x) => s + x.valor, 0);
    const benef = r.reduce((s, x) => s + x.quantidadeBeneficiados, 0);
    if (valor > 0 || benef > 0) porMes.push({ mes, valor, beneficiarios: benef });
    await new Promise((ok) => setTimeout(ok, 700));
  }
  if (falhas === ultimoMesAno) return null;
  return { nome, porMes, ultimo: porMes[porMes.length - 1] ?? null, totalAno: porMes.reduce((s, x) => s + x.valor, 0) };
}

const TRANSFEREGOV = 'https://api.transferegov.gestao.gov.br/transferenciasespeciais';

/** Emendas Pix (transferencia especial) cujo beneficiario e' a Prefeitura. Planos impedidos (refeitos) ficam de fora. */
async function emendasEspeciais(ano: number, cont?: Contador): Promise<EmendaEspecial[] | null> {
  const planos = await getJson<
    { id_plano_acao: number; situacao_plano_acao: string; nome_parlamentar_emenda_plano_acao: string; valor_custeio_plano_acao: number; valor_investimento_plano_acao: number }[]
  >(
    `${TRANSFEREGOV}/plano_acao_especial?cnpj_beneficiario_plano_acao=eq.${CNPJ_PREFEITURA}&ano_plano_acao=eq.${ano}&select=id_plano_acao,situacao_plano_acao,nome_parlamentar_emenda_plano_acao,valor_custeio_plano_acao,valor_investimento_plano_acao`,
    {},
    3,
    cont,
  );
  if (!planos) return null;
  const validos = planos.filter((p) => !/IMPEDIDO/i.test(p.situacao_plano_acao));
  if (!validos.length) return [];
  const ids = validos.map((p) => p.id_plano_acao).join(',');
  const emp = await getJson<{ id_plano_acao: number; valor_empenho: number; data_emissao_empenho: string }[]>(
    `${TRANSFEREGOV}/empenho_especial?id_plano_acao=in.(${ids})&select=id_plano_acao,valor_empenho,data_emissao_empenho&order=data_emissao_empenho.asc`,
    {},
    3,
    cont,
  );
  if (!emp) return null;
  const out: EmendaEspecial[] = [];
  for (const p of validos) {
    const e = emp.filter((x) => x.id_plano_acao === p.id_plano_acao);
    // sem empenho ainda: o plano existe, mas o dinheiro nao foi reservado, entao nao entra na conta
    if (!e.length) continue;
    out.push({
      parlamentar: p.nome_parlamentar_emenda_plano_acao,
      valor: e.reduce((s, x) => s + Number(x.valor_empenho), 0),
      dataEmpenho: e[e.length - 1].data_emissao_empenho,
      destino: p.valor_investimento_plano_acao > 0 && p.valor_custeio_plano_acao === 0 ? 'Investimento' : p.valor_custeio_plano_acao > 0 && p.valor_investimento_plano_acao === 0 ? 'Custeio' : 'Investimento e custeio',
    });
  }
  return out.sort((a, b) => b.valor - a.valor);
}

/**
 * Emendas da lista oficial (API de Dados) de parlamentares de MS cujo destino e' Nioaque.
 * A API nao filtra por municipio, entao consulta autor por autor e filtra aqui.
 * Falha de um autor nao derruba o resto. Para quando o contador passa de `limite` e devolve onde parou.
 */
async function emendasPorAutores(
  ano: number,
  chave: string,
  inicio: { autor: number; pagina: number; achadas: EmendaFederal[] },
  cont: Contador,
  limite: number,
): Promise<{ achadas: EmendaFederal[]; autor: number; pagina: number; fim: boolean }> {
  const h = { 'chave-api-dados': chave };
  const out = new Map<string, EmendaFederal>(inicio.achadas.map((e) => [e.codigo, e]));
  for (let a = inicio.autor; a < AUTORES_EMENDAS.length; a++) {
    for (let pagina = a === inicio.autor ? inicio.pagina : 1; pagina <= 8; pagina++) {
      // cada pagina pode custar ate 3 chamadas (novas tentativas)
      if (cont.n + 3 > limite) return { achadas: [...out.values()], autor: a, pagina, fim: false };
      const r = await getJson<
        { codigoEmenda: string; autor: string; tipoEmenda: string; funcao: string; subfuncao: string; localidadeDoGasto: string; valorEmpenhado: string; valorPago: string }[]
      >(`${CGU}/emendas?ano=${ano}&nomeAutor=${encodeURIComponent(AUTORES_EMENDAS[a])}&pagina=${pagina}`, h, 3, cont);
      await new Promise((ok) => setTimeout(ok, 700));
      if (!r || !r.length) break;
      for (const x of r) {
        if (!semAcento(x.localidadeDoGasto ?? '').includes('NIOAQUE')) continue;
        out.set(x.codigoEmenda, {
          codigo: x.codigoEmenda,
          autor: x.autor,
          tipo: x.tipoEmenda,
          funcao: x.funcao,
          subfuncao: x.subfuncao,
          empenhado: numeroBr(x.valorEmpenhado),
          pago: numeroBr(x.valorPago),
        });
      }
    }
  }
  return { achadas: [...out.values()], autor: AUTORES_EMENDAS.length, pagina: 1, fim: true };
}

/**
 * Leitura do Governo Federal em fases, guardada entre uma execucao e outra.
 * A leitura inteira passa de 50 chamadas (em novembro de 2026 eram 57) e o Worker do plano gratis recusa a 51a,
 * inclusive a gravacao no Supabase: a etapa estourava, a rodada ficava presa nela e a Transparencia parou de
 * atualizar em 08/11/2026. Cada fase cabe com folga numa execucao.
 */
export interface ParcialFederal {
  ano: number;
  fase: 'base' | 'bolsa' | 'bpc' | 'emendas';
  transferencias?: ResumoFederal['transferencias'];
  especiais?: EmendaEspecial[];
  programas: ResumoFederal['programas'];
  emendas: { autor: number; pagina: number; achadas: EmendaFederal[] };
}

/** Chamadas externas por execucao (sobra margem para as leituras e gravacoes no Supabase). */
const LIMITE_FEDERAL = 36;

const PROGRAMAS = {
  bolsa: ['Bolsa Família', 'novo-bolsa-familia-por-municipio'],
  bpc: ['Benefício de Prestação Continuada (BPC)', 'bpc-por-municipio'],
} as const;

/** Faz uma fase. null = fonte fora do ar (a fase e' repetida na proxima tentativa). */
export async function passoFederal(
  ano: number,
  chave: string,
  anterior: ParcialFederal | null,
): Promise<{ pronto: ResumoFederal } | { parcial: ParcialFederal } | null> {
  const p: ParcialFederal = anterior ?? { ano, fase: 'base', programas: [], emendas: { autor: 0, pagina: 1, achadas: [] } };
  const cont: Contador = { n: 0 };
  if (p.fase === 'base') {
    const trf = await transferencias(ano, chave, cont);
    if (!trf) return null;
    const especiais = await emendasEspeciais(ano, cont);
    if (!especiais) return null;
    return { parcial: { ...p, fase: 'bolsa', transferencias: trf, especiais } };
  }
  if (p.fase === 'bolsa' || p.fase === 'bpc') {
    const [nome, rota] = PROGRAMAS[p.fase];
    const prog = await programa(nome, rota, ano, chave, cont);
    // programa sem nenhum mes lido fica de fora (como antes), sem travar o resto
    const programas = prog ? [...p.programas, prog] : p.programas;
    return { parcial: { ...p, fase: p.fase === 'bolsa' ? 'bpc' : 'emendas', programas } };
  }
  const e = await emendasPorAutores(ano, chave, p.emendas, cont, LIMITE_FEDERAL);
  const emendas = { autor: e.autor, pagina: e.pagina, achadas: e.achadas };
  if (!e.fim) return { parcial: { ...p, emendas } };
  if (!p.transferencias || !p.especiais) return { parcial: { ano, fase: 'base', programas: [], emendas: { autor: 0, pagina: 1, achadas: [] } } };
  return {
    pronto: {
      ano,
      geradoEm: new Date().toISOString(),
      transferencias: p.transferencias,
      especiais: p.especiais,
      emendas: e.achadas.sort((a, b) => b.empenhado - a.empenhado),
      programas: p.programas,
    },
  };
}

/** Leitura completa de uma vez (para scripts locais, sem o limite do Worker). */
export async function buscarFederal(ano: number, chave: string | undefined): Promise<ResumoFederal | null> {
  if (!chave) return null;
  let parcial: ParcialFederal | null = null;
  for (let i = 0; i < 50; i++) {
    const r = await passoFederal(ano, chave, parcial);
    if (!r) return null;
    if ('pronto' in r) return r.pronto;
    parcial = r.parcial;
  }
  return null;
}
