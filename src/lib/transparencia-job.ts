/**
 * Atualizacao dos dados da Transparencia (Camara e Prefeitura).
 *
 * Roda na fila (um passo pequeno por mensagem, que se reenfileira ate acabar),
 * para nao estourar os limites do Worker nem sobrecarregar o portal oficial.
 * O resultado fica na tabela `transparencia_cache`; as paginas so leem de la.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  alvosCamara,
  anoAtual,
  brNumber,
  buscarBruto,
  buscarDetalheApi,
  COD_CAMARA,
  emLotes,
  ENTIDADE,
  montarResumoCamara,
  type Detalhe,
  type RawEmpenho,
} from './transparencia';
import { buscarReceitas } from './receitas';
import { buscarPagoMensal, chaveMensal, type PagoMensal } from './pago-mensal';
import { buscarFolha, buscarFolhaCamara, type ResumoFolha } from './folha';
import { buscarEstado, buscarIbge, passoFederal, type ParcialFederal } from './externas';
import { histEscalao, histVereadores, mesclarHist } from './folha-hist';
import { chaveEmpenho, ENTIDADE_PREFEITURA, montarResumoPref, orgaoDe, ORGAOS_TENTAR } from './prefeitura';
import { CONFIG_PADRAO, dataLocal, devidaHoje, gravarChave, lerChave, type ConfigAtualizacao } from './transparencia-store';

export interface Estado {
  pendentes: string[];
  iniciadoEm?: string;
  passoEm?: string;
  fimEm?: string;
  /** data (AAAA-MM-DD) da ultima rodada iniciada */
  ultimaExecData?: string;
  origem?: 'agenda' | 'manual' | 'primeira';
  erros?: number;
  ultimoErro?: string;
  /** etapa que o cron precisou retomar sem que ela tivesse avancado (o passo morreu sem gravar o estado) */
  travadoEm?: string;
  /** `passoEm` visto na ultima retomada: se nao mudou, a etapa nao avancou desde entao */
  travadoPasso?: string;
  retomadas?: number;
}

const LOTE = 20;
const SIMULTANEAS = 5;
const MAX_ERROS = 6;
/** Retomadas seguidas sem avanco antes de pular a etapa (o cron roda a cada 10 min: ~30 min travada). */
const MAX_RETOMADAS = 3;

export const chaveResumo = (entidade: 'camara' | 'prefeitura' | 'receitas' | 'folha' | 'folhacamara', ano: number) => `resumo:${entidade}:${ano}`;
export const chaveLista = (ano: number) => `lista:prefeitura:${ano}`;
/** fontes de fora (IBGE, Governo de MS, Governo Federal) */
export const chaveIbge = 'ext:ibge';
export const chaveEstado = (ano: number) => `ext:estado:${ano}`;
export const chaveFederal = (ano: number) => `ext:federal:${ano}`;
/** leitura federal em andamento (feita em fases: a inteira nao cabe numa execucao do Worker) */
const chaveFederalParcial = (ano: number) => `parcial:federal:${ano}`;

export function anosCamara(): number[] {
  const atual = anoAtual();
  const out: number[] = [];
  for (let a = atual; a >= Math.max(2023, atual - 4); a--) out.push(a);
  return out;
}
export function anosPrefeitura(): number[] {
  const atual = anoAtual();
  return [atual, atual - 1];
}

export async function lerEstado(sb: SupabaseClient): Promise<Estado> {
  return (await lerChave<Estado>(sb, 'estado'))?.valor ?? { pendentes: [] };
}
export async function lerConfig(sb: SupabaseClient): Promise<ConfigAtualizacao> {
  return { ...CONFIG_PADRAO, ...((await lerChave<Partial<ConfigAtualizacao>>(sb, 'config'))?.valor ?? {}) };
}

/** Comeca uma rodada de atualizacao e enfileira o primeiro passo. */
export async function iniciarRodada(sb: SupabaseClient, queue: any, origem: Estado['origem'], completa = false): Promise<Estado> {
  const atual = anoAtual();
  const alvos: string[] = [`camara:${atual}`, `prefeitura:${atual}`, `mensal:${atual}`, `receitas:${atual}`, `folha:${atual}`, `folhacamara:${atual}`, 'ibge:0', `estado:${atual}`, `federal:${atual}`];
  const existentes = new Set(
    ((await sb.from('transparencia_cache').select('key').like('key', 'resumo:%')).data ?? []).map((r: { key: string }) => r.key),
  );
  for (const a of anosCamara()) if (a !== atual && (completa || !existentes.has(chaveResumo('camara', a)))) alvos.push(`camara:${a}`);
  for (const a of anosPrefeitura()) if (a !== atual && (completa || !existentes.has(chaveResumo('prefeitura', a)))) alvos.push(`prefeitura:${a}`);
  for (const a of anosPrefeitura()) if (a !== atual && (completa || !existentes.has(chaveResumo('receitas', a)))) alvos.push(`receitas:${a}`);
  const extras = new Set(((await sb.from('transparencia_cache').select('key').like('key', 'ext:%')).data ?? []).map((r: { key: string }) => r.key));
  for (const a of anosPrefeitura()) {
    if (a === atual) continue;
    if (completa || !extras.has(chaveEstado(a))) alvos.push(`estado:${a}`);
    if (completa || !extras.has(chaveFederal(a))) alvos.push(`federal:${a}`);
  }
  const mensais = new Set(((await sb.from('transparencia_cache').select('key').like('key', 'mensal:%')).data ?? []).map((r: { key: string }) => r.key));
  for (const a of anosCamara()) {
    const falta = !mensais.has(chaveMensal('camara', a)) || (anosPrefeitura().includes(a) && !mensais.has(chaveMensal('prefeitura', a)));
    if (a !== atual && (completa || falta)) alvos.push(`mensal:${a}`);
  }
  const prev = await lerEstado(sb);
  const est: Estado = {
    pendentes: alvos,
    iniciadoEm: new Date().toISOString(),
    passoEm: new Date().toISOString(),
    ultimaExecData: dataLocal().iso,
    origem,
    erros: 0,
    fimEm: undefined,
    ultimoErro: undefined,
  };
  void prev;
  await gravarChave(sb, 'estado', est);
  if (queue) await queue.send({ type: 'transparencia' });
  return est;
}

/** Chamado a cada varredura do cron: inicia a rodada semanal ou retoma uma travada. */
export async function transparenciaCron(sb: SupabaseClient, queue: any): Promise<string> {
  const est = await lerEstado(sb);
  const cfg = await lerConfig(sb);
  if (est.pendentes.length) {
    const passoEm = est.passoEm ?? est.iniciadoEm ?? '1970-01-01';
    const parado = Date.now() - Date.parse(passoEm);
    if (parado > 10 * 60_000) {
      // Um passo que estoura o tempo do Worker morre sem gravar o estado: sem isto, a rodada ficava presa na mesma
      // etapa para sempre e nenhuma rodada nova comecava (foi o que deixou os dados parados em 08/11/2026).
      const alvo = est.pendentes[0];
      const retomadas = est.travadoEm === alvo && est.travadoPasso === passoEm ? (est.retomadas ?? 0) + 1 : 1;
      if (retomadas > MAX_RETOMADAS) {
        est.pendentes.shift();
        est.ultimoErro = `${alvo}: travou ${MAX_RETOMADAS} vezes seguidas sem resposta da fonte; pulado nesta rodada`;
        est.erros = 0;
        est.travadoEm = undefined;
        est.travadoPasso = undefined;
        est.retomadas = 0;
        est.passoEm = new Date().toISOString();
        if (!est.pendentes.length) est.fimEm = est.passoEm;
        await gravarChave(sb, 'estado', est);
        if (est.pendentes.length) await queue.send({ type: 'transparencia' });
        return `pulada ${alvo}`;
      }
      est.travadoEm = alvo;
      est.travadoPasso = passoEm;
      est.retomadas = retomadas;
      await gravarChave(sb, 'estado', est);
      await queue.send({ type: 'transparencia' });
      return `retomada ${alvo} (${retomadas}/${MAX_RETOMADAS})`;
    }
    return 'em andamento';
  }
  const hoje = dataLocal();
  const atual = anoAtual();
  const temResumo = new Set(
    ((await sb.from('transparencia_cache').select('key').in('key', [chaveResumo('camara', atual), chaveResumo('prefeitura', atual)])).data ?? []).map(
      (r: { key: string }) => r.key,
    ),
  );
  const primeira = temResumo.size < 2;
  const agenda = devidaHoje(cfg, hoje).devida && hoje.hora >= 3 && est.ultimaExecData !== hoje.iso;
  // sem dados ainda: tenta no maximo a cada 2 horas, para nao insistir se o portal estiver fora do ar
  const recente = est.fimEm || est.passoEm ? Date.now() - Date.parse(est.passoEm ?? est.fimEm ?? '1970-01-01') < 2 * 3600_000 : false;
  if (agenda || (primeira && !recente)) {
    await iniciarRodada(sb, queue, agenda ? 'agenda' : 'primeira');
    return 'iniciada';
  }
  return 'nada a fazer';
}

/* -------------------------------------------------------------------------- */
/* Um passo                                                                    */
/* -------------------------------------------------------------------------- */

type Guardado = Detalhe | 'x';

/** Indice (0 a 11) do ultimo mes com valor pago; -1 quando nao ha nenhum. */
const ultimoMesPago = (porMes: number[]) => porMes.reduce((u, v, i) => (v > 0 ? i : u), -1);
const ultimoMesBruto = (bruto: RawEmpenho[]) => bruto.reduce((u, x) => (brNumber(x.valor_pago) > 0 ? Math.max(u, Number(x.data.slice(3, 5)) - 1) : u), -1);

function compactar(d: Detalhe, guardarHistorico: boolean): Detalhe {
  return {
    natureza: d.natureza,
    historico: guardarHistorico || /di[aá]ria/i.test(d.natureza) ? d.historico : '',
    unidade: d.unidade,
    funcao: d.funcao,
    licitacao: d.licitacao,
    contrato: d.contrato,
  };
}

/**
 * Passo que lancou excecao (erro inesperado, gravacao recusada): conta como falha da etapa, como as falhas de fonte,
 * para a rodada nao ficar presa nela. Devolve se ainda ha etapas.
 */
export async function registrarErroPasso(sb: SupabaseClient, msg: string): Promise<boolean> {
  const est = await lerEstado(sb);
  if (!est.pendentes.length) return false;
  est.erros = (est.erros ?? 0) + 1;
  est.ultimoErro = `${est.pendentes[0]}: ${msg.slice(0, 300)}`;
  est.passoEm = new Date().toISOString();
  if (est.erros >= MAX_ERROS) {
    est.pendentes.shift();
    est.erros = 0;
    if (!est.pendentes.length) est.fimEm = est.passoEm;
  }
  await gravarChave(sb, 'estado', est);
  return est.pendentes.length > 0;
}

/** Faz um lote de trabalho. Devolve se ainda ha o que fazer e em quantos segundos reenfileirar. */
export async function passoTransparencia(sb: SupabaseClient, chaveFederalApi?: string): Promise<{ continua: boolean; atraso: number; info: string }> {
  const est = await lerEstado(sb);
  if (!est.pendentes.length) return { continua: false, atraso: 0, info: 'nada pendente' };

  const [nome, anoTxt] = est.pendentes[0].split(':');
  const camara = nome === 'camara';
  const ano = Number(anoTxt);
  const idEnt = camara ? ENTIDADE : ENTIDADE_PREFEITURA;
  est.passoEm = new Date().toISOString();

  const falhar = async (msg: string) => {
    est.erros = (est.erros ?? 0) + 1;
    est.ultimoErro = `${est.pendentes[0]}: ${msg}`;
    if (est.erros >= MAX_ERROS) {
      est.pendentes.shift();
      est.erros = 0;
      if (!est.pendentes.length) est.fimEm = new Date().toISOString();
    }
    await gravarChave(sb, 'estado', est);
    return { continua: est.pendentes.length > 0, atraso: 300, info: msg };
  };

  // Folha do primeiro escalao: portal lento, poucas consultas por passo; continua ate completar
  if (nome === 'folha') {
    const chave = chaveResumo('folha', ano);
    const prev = (await lerChave<ResumoFolha>(sb, chave))?.valor;
    const emCurso = prev && prev.faltam > 0 && Date.now() - Date.parse(prev.atualizadoEm) < 3 * 3600_000 ? prev : null;
    const antes = emCurso ? Object.keys(emCurso.itens).length : 0;
    const f = await buscarFolha(ano, dataLocal().m, emCurso);
    if (!f) return falhar('folha de pagamento: portal sem resposta');
    await gravarChave(sb, chave, f);
    if (f.faltam > 0) {
      if (Object.keys(f.itens).length <= antes) return falhar('folha de pagamento: consultas sem resposta');
      est.erros = 0;
      await gravarChave(sb, 'estado', est);
      return { continua: true, atraso: 2, info: 'folha ' + ano + ': faltam ' + f.faltam };
    }
    await mesclarHist(sb, Number(f.ref.slice(0, 4)), f.ref, histEscalao(f.itens));
    est.pendentes.shift();
    est.erros = 0;
    est.ultimoErro = undefined;
    if (!est.pendentes.length) est.fimEm = new Date().toISOString();
    await gravarChave(sb, 'estado', est);
    return { continua: est.pendentes.length > 0, atraso: 1, info: 'folha ' + ano + ': pronta' };
  }
  // Quadro de servidores da Camara: uma consulta so ao portal
  if (nome === 'folhacamara') {
    const fc = await buscarFolhaCamara(ano, dataLocal().m);
    if (!fc) return falhar('folha da Câmara: portal sem resposta');
    await gravarChave(sb, chaveResumo('folhacamara', ano), fc);
    await mesclarHist(sb, Number(fc.ref.slice(0, 4)), fc.ref, histVereadores(fc.servidores));
    est.pendentes.shift();
    est.erros = 0;
    est.ultimoErro = undefined;
    if (!est.pendentes.length) est.fimEm = new Date().toISOString();
    await gravarChave(sb, 'estado', est);
    return { continua: est.pendentes.length > 0, atraso: 1, info: `folha da Câmara ${ano}: pronta` };
  }
  // Pago em cada mes pela data do pagamento (tabela da pagina de Despesas do portal): Camara e, nos anos dela, Prefeitura
  if (nome === 'mensal') {
    const entidades = anosPrefeitura().includes(ano) ? (['camara', 'prefeitura'] as const) : (['camara'] as const);
    for (const e of entidades) {
      const novo = await buscarPagoMensal(e, ano);
      if (!novo) return falhar(`pago mês a mês (${e}): portal sem resposta`);
      const guardado = (await lerChave<PagoMensal>(sb, chaveMensal(e, ano)))?.valor;
      if (guardado && novo.ultimoMes < guardado.ultimoMes) return falhar(`pago mês a mês (${e}): portal devolveu menos meses do que já está guardado`);
      await gravarChave(sb, chaveMensal(e, ano), novo);
    }
    est.pendentes.shift();
    est.erros = 0;
    est.ultimoErro = undefined;
    if (!est.pendentes.length) est.fimEm = new Date().toISOString();
    await gravarChave(sb, 'estado', est);
    return { continua: est.pendentes.length > 0, atraso: 1, info: `pago mês a mês ${ano}: pronto` };
  }
  // Receitas: vem do Tesouro Nacional (SICONFI), sem detalhes por empenho: um passo so
  if (nome === 'receitas') {
    const rec = await buscarReceitas(ano);
    if (!rec) return falhar('Tesouro Nacional fora do ar');
    await gravarChave(sb, chaveResumo('receitas', ano), rec);
    est.pendentes.shift();
    est.erros = 0;
    est.ultimoErro = undefined;
    if (!est.pendentes.length) est.fimEm = new Date().toISOString();
    await gravarChave(sb, 'estado', est);
    return { continua: est.pendentes.length > 0, atraso: 1, info: `receitas ${ano}: pronto` };
  }

  // Fontes de fora: IBGE, Governo de MS e Governo Federal (um passo cada)
  if (nome === 'ibge' || nome === 'estado' || nome === 'federal') {
    if (nome === 'federal' && !chaveFederalApi) {
      est.pendentes.shift();
      if (!est.pendentes.length) est.fimEm = new Date().toISOString();
      await gravarChave(sb, 'estado', est);
      return { continua: est.pendentes.length > 0, atraso: 1, info: 'federal: sem chave da API (CGU_API_KEY), pulado' };
    }
    if (nome === 'federal') {
      const chaveP = chaveFederalParcial(ano);
      const prev = await lerChave<ParcialFederal>(sb, chaveP);
      // leitura parcial de mais de 6 h (rodada anterior que parou no meio): recomeca do zero
      const emCurso = prev && prev.valor.ano === ano && Date.now() - Date.parse(prev.atualizadoEm) < 6 * 3600_000 ? prev.valor : null;
      const r = await passoFederal(ano, chaveFederalApi!, emCurso);
      if (!r) return falhar('federal: fonte fora do ar');
      if ('parcial' in r) {
        await gravarChave(sb, chaveP, r.parcial);
        est.erros = 0;
        await gravarChave(sb, 'estado', est);
        return { continua: true, atraso: 2, info: `federal ${ano}: fase ${r.parcial.fase}${r.parcial.fase === 'emendas' ? ` (autor ${r.parcial.emendas.autor})` : ''}` };
      }
      await gravarChave(sb, chaveFederal(ano), r.pronto);
      est.pendentes.shift();
      est.erros = 0;
      est.ultimoErro = undefined;
      if (!est.pendentes.length) est.fimEm = new Date().toISOString();
      await gravarChave(sb, 'estado', est);
      return { continua: est.pendentes.length > 0, atraso: 1, info: `federal ${ano}: pronto` };
    }
    const dado = nome === 'ibge' ? await buscarIbge() : await buscarEstado(ano);
    if (!dado) return falhar(`${nome}: fonte fora do ar`);
    await gravarChave(sb, nome === 'ibge' ? chaveIbge : chaveEstado(ano), dado);
    est.pendentes.shift();
    est.erros = 0;
    est.ultimoErro = undefined;
    if (!est.pendentes.length) est.fimEm = new Date().toISOString();
    await gravarChave(sb, 'estado', est);
    return { continua: est.pendentes.length > 0, atraso: 1, info: `${nome} ${ano}: pronto` };
  }

  const bruto = await buscarBruto(idEnt, ano);
  if (!bruto) return falhar('portal fora do ar');

  const chaveDet = `det:${idEnt}:${ano}`;
  const det = (await lerChave<Record<string, Guardado>>(sb, chaveDet))?.valor ?? {};

  type Item = { chave: string; x: RawEmpenho };
  const pendentes: Item[] = [];
  if (camara) {
    for (const x of alvosCamara(bruto)) {
      const chave = `${x.ano}/${x.numero_empenho}`;
      if (!(chave in det)) pendentes.push({ chave, x });
    }
  } else {
    const vistos = new Set<string>();
    for (const x of bruto) {
      const chave = chaveEmpenho(x);
      if (vistos.has(chave)) continue;
      vistos.add(chave);
      if (!(chave in det)) pendentes.push({ chave, x });
    }
  }

  let feitos = 0;
  const lote = pendentes.slice(0, LOTE);
  if (lote.length) {
    await emLotes(lote, SIMULTANEAS, async ({ chave, x }) => {
      let r: Detalhe | null | 'nada';
      if (camara) {
        r = await buscarDetalheApi(idEnt, x.ano, x.numero_empenho, COD_CAMARA);
      } else {
        const conhecido = orgaoDe(x.nome_unidade_gestora ?? '');
        if (conhecido) r = await buscarDetalheApi(idEnt, x.ano, x.numero_empenho, conhecido);
        else {
          r = 'nada';
          for (const o of ORGAOS_TENTAR) {
            const t = await buscarDetalheApi(idEnt, x.ano, x.numero_empenho, o);
            if (t === null) {
              r = null;
              break;
            }
            if (t !== 'nada' && t.cnpj === x.credor_cnpj) {
              r = t;
              break;
            }
          }
        }
      }
      if (r === null) return;
      det[chave] = r === 'nada' ? 'x' : compactar(r, camara);
      feitos += 1;
    });
    if (feitos > 0) await gravarChave(sb, chaveDet, det);
  }

  const faltam = pendentes.length - feitos;
  if (faltam > 0) {
    if (feitos === 0) return falhar('nenhum detalhe lido neste lote');
    est.erros = 0;
    await gravarChave(sb, 'estado', est);
    return { continua: true, atraso: 2, info: `${nome} ${ano}: faltam ${faltam}` };
  }

  // Tudo lido: calcula e guarda o resumo. O portal ja respondeu com uma copia antiga (meses faltando):
  // nesse caso o resumo guardado vale mais, e a etapa e' tentada de novo.
  const anterior = (await lerChave<{ porMes: number[] }>(sb, chaveResumo(camara ? 'camara' : 'prefeitura', ano)))?.valor;
  if (anterior && ultimoMesBruto(bruto) < ultimoMesPago(anterior.porMes)) {
    return falhar(`portal devolveu dados só até o mês ${ultimoMesBruto(bruto) + 1}, antes do que já está guardado (mês ${ultimoMesPago(anterior.porMes) + 1})`);
  }
  if (camara) {
    const limpo: Record<string, Detalhe> = {};
    for (const [k, v] of Object.entries(det)) if (v !== 'x') limpo[k] = v;
    await gravarChave(sb, chaveResumo('camara', ano), montarResumoCamara(ano, bruto, limpo));
  } else {
    const { resumo, lista } = montarResumoPref(ano, bruto, det);
    await gravarChave(sb, chaveResumo('prefeitura', ano), resumo);
    await gravarChave(sb, chaveLista(ano), lista);
  }
  est.pendentes.shift();
  est.erros = 0;
  est.ultimoErro = undefined;
  if (!est.pendentes.length) est.fimEm = new Date().toISOString();
  await gravarChave(sb, 'estado', est);
  return { continua: est.pendentes.length > 0, atraso: 1, info: `${nome} ${ano}: pronto` };
}
