/**
 * pago-mensal.ts
 * -----------------------------------------------------------------------------
 * Valor pago em cada mes pela DATA DO PAGAMENTO. A API de Dados Abertos so traz
 * a data do empenho (um empenho global de janeiro e' pago ao longo do ano), por
 * isso a divisao por mes vem da tabela "Despesa mes a mes" da pagina publica de
 * Despesas do portal oficial. A consulta e' a mesma que a pagina faz: abre a
 * pagina, recebe a sessao anonima e pede a tabela.
 *
 * A mesma tabela da' os totais oficiais do ano (empenhado, liquidado e pago): a
 * API de Dados Abertos deixa empenhos de fora (conferido em 03/12/2026: quatro da
 * Camara), entao no total vale o numero do portal.
 */
import { ENTIDADE } from './transparencia';
import { ENTIDADE_PREFEITURA } from './prefeitura';

const SITE = 'https://web.qualitysistemas.com.br';
const UA = 'Mozilla/5.0 (compatible; ONioaquenseBot/1.0; +https://onioaquense.com)';
/** codigo da unidade gestora "Camara Municipal" na consulta do portal */
const UNIDADE_CAMARA = '7';

export type EntidadeMensal = 'camara' | 'prefeitura';

export interface PagoMensal {
  atualizadoEm: string;
  /** valor pago em cada mes (janeiro = 0) */
  porMes: number[];
  /** indice do ultimo mes com valor pago */
  ultimoMes: number;
  total: number;
  /** totais do ano na mesma tabela (ausentes em leituras antigas) */
  empenhado?: number;
  liquidado?: number;
}

/** Totais do ano: os do portal quando ja lidos; senao os somados da API de Dados Abertos. */
export function totaisOficiais(m: PagoMensal | null, abertos: { totalEmpenhado: number; totalLiquidado: number; totalPago: number }) {
  const base = { empenhado: abertos.totalEmpenhado, liquidado: abertos.totalLiquidado, pago: abertos.totalPago };
  if (!m || m.empenhado === undefined || m.liquidado === undefined) return { ...base, doPortal: false, difere: false };
  const t = { empenhado: m.empenhado, liquidado: m.liquidado, pago: m.total };
  const difere = (['empenhado', 'liquidado', 'pago'] as const).some((k) => Math.abs(t[k] - base[k]) >= 1);
  return { ...t, doPortal: true, difere };
}

export const chaveMensal = (entidade: EntidadeMensal, ano: number) => `mensal:${entidade}:${ano}`;

/** Le a tabela do portal; null quando o portal nao responde ou nao traz nenhum pagamento. */
export async function buscarPagoMensal(entidade: EntidadeMensal, ano: number): Promise<PagoMensal | null> {
  const id = entidade === 'camara' ? ENTIDADE : ENTIDADE_PREFEITURA;
  const pagina = `${SITE}/despesas/${id}`;
  try {
    const p = await fetch(pagina, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(20_000) });
    const sessao = /qs_portal=[^;]+/.exec(p.headers.get('set-cookie') ?? '')?.[0];
    await p.body?.cancel();
    if (!p.ok || !sessao) return null;
    const unidade = entidade === 'camara' ? `&unidadeGestora=${UNIDADE_CAMARA}` : '';
    const r = await fetch(`${SITE}/api/v1/despesas/${id}/resumo?ano=${ano}${unidade}`, {
      headers: { 'User-Agent': UA, Accept: 'application/json', Cookie: sessao, Referer: pagina },
      signal: AbortSignal.timeout(30_000),
    });
    if (!r.ok) return null;
    return montarPagoMensal(await r.json());
  } catch {
    return null;
  }
}

export function montarPagoMensal(linhas: unknown): PagoMensal | null {
  if (!Array.isArray(linhas)) return null;
  const porMes = Array<number>(12).fill(0);
  let empenhado = 0;
  let liquidado = 0;
  const numero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  for (const l of linhas as { mes?: unknown; pago?: unknown; empenhado?: unknown; liquidado?: unknown }[]) {
    const { mes, pago } = l ?? {};
    // formato inesperado: melhor nao publicar nada do que publicar pela metade
    if (!numero(mes) || !Number.isInteger(mes) || mes < 1 || mes > 12 || !numero(pago) || !numero(l.empenhado) || !numero(l.liquidado)) return null;
    porMes[mes - 1] = pago;
    empenhado += l.empenhado;
    liquidado += l.liquidado;
  }
  const ultimoMes = porMes.reduce((u, v, i) => (v > 0 ? i : u), -1);
  if (ultimoMes < 0) return null;
  const centavos = (v: number) => Math.round(v * 100) / 100;
  return { atualizadoEm: new Date().toISOString(), porMes, ultimoMes, total: centavos(porMes.reduce((s, v) => s + v, 0)), empenhado: centavos(empenhado), liquidado: centavos(liquidado) };
}
