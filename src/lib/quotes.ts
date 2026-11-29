/**
 * Cotacoes da faixa "Cotacao Agro de Nioaque" (`market_quotes`):
 * - dolar: AwesomeAPI; se falhar (ela recusa chamadas vindas do Cloudflare), PTAX do Banco Central; por ultimo open.er-api;
 * - boi gordo MS: AgroDoc API (JSON publico, CC-BY-4.0);
 * - soja: praca de Maracaju/MS publicada pelo Noticias Agricolas; AgroDoc como reserva.
 *
 * Variacao desconhecida fica `null` (o site nao mostra a porcentagem): nunca gravar 0 inventado.
 */

const UA = 'Mozilla/5.0 (compatible; ONioaquenseBot/1.0; +https://onioaquense.com)';

async function pegar(url: string, accept = 'application/json'): Promise<Response> {
  return fetch(url, { headers: { 'User-Agent': UA, Accept: accept }, signal: AbortSignal.timeout(15_000) });
}

/** "1.234,56" -> 1234.56 */
function numeroBr(t: string | undefined): number {
  return Number(String(t ?? '').trim().replace(/\./g, '').replace(',', '.'));
}

type Leitura = { value: number; change: number | null; fonte: string };

async function salvar(supabase: any, symbol: string, label: string, unit: string, l: Leitura): Promise<boolean> {
  const { error } = await supabase
    .from('market_quotes')
    .upsert(
      { symbol, label, value: l.value, change_percent: l.change == null ? null : Number(l.change.toFixed(2)), unit, updated_at: new Date().toISOString() },
      { onConflict: 'symbol' },
    );
  if (error) console.error(`cotacao ${symbol}:`, error.message);
  return !error;
}

/* -------------------------------------------------------------------------- */
/* Dolar                                                                       */
/* -------------------------------------------------------------------------- */

async function dolarAwesome(): Promise<Leitura | string> {
  try {
    const r = await pegar('https://economia.awesomeapi.com.br/json/last/USD-BRL');
    if (!r.ok) return `awesomeapi http ${r.status}`;
    const d = ((await r.json()) as any)?.USDBRL;
    const value = Number(d?.bid);
    const change = Number(d?.pctChange);
    if (!(value > 0)) return 'awesomeapi sem valor';
    return { value, change: Number.isFinite(change) ? change : null, fonte: 'awesomeapi' };
  } catch (e: any) {
    return `awesomeapi ${e?.message ?? e}`;
  }
}

/** PTAX de venda do Banco Central: ultimo boletim de fechamento e a variacao sobre o dia util anterior. */
async function dolarPtax(): Promise<Leitura | string> {
  const mdY = (d: Date) => `${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}-${d.getUTCFullYear()}`;
  const fim = new Date();
  const ini = new Date(fim.getTime() - 12 * 86_400_000);
  const url =
    'https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoDolarPeriodo(dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)' +
    `?@dataInicial='${mdY(ini)}'&@dataFinalCotacao='${mdY(fim)}'&$format=json&$select=cotacaoVenda,dataHoraCotacao`;
  try {
    const r = await pegar(url);
    if (!r.ok) return `ptax http ${r.status}`;
    const v: Array<{ cotacaoVenda: number; dataHoraCotacao: string }> = ((await r.json()) as any)?.value ?? [];
    const dias = v.filter((x) => x.cotacaoVenda > 0).sort((a, b) => a.dataHoraCotacao.localeCompare(b.dataHoraCotacao));
    const ult = dias.at(-1);
    if (!ult) return 'ptax sem valor';
    const ant = dias.at(-2);
    return { value: ult.cotacaoVenda, change: ant ? ((ult.cotacaoVenda - ant.cotacaoVenda) / ant.cotacaoVenda) * 100 : null, fonte: 'ptax' };
  } catch (e: any) {
    return `ptax ${e?.message ?? e}`;
  }
}

/** open.er-api: so o valor (sem variacao). */
async function dolarErApi(): Promise<Leitura | string> {
  try {
    const r = await pegar('https://open.er-api.com/v6/latest/USD');
    if (!r.ok) return `er-api http ${r.status}`;
    const value = Number(((await r.json()) as any)?.rates?.BRL);
    return value > 0 ? { value, change: null, fonte: 'er-api' } : 'er-api sem valor';
  } catch (e: any) {
    return `er-api ${e?.message ?? e}`;
  }
}

/** Atualiza o dolar. Devolve a fonte usada ou os motivos das falhas. */
export async function refreshDollarQuote(supabase: any): Promise<string> {
  const falhas: string[] = [];
  for (const fonte of [dolarAwesome, dolarPtax, dolarErApi]) {
    const l = await fonte();
    if (typeof l === 'string') {
      falhas.push(l);
      continue;
    }
    const ok = await salvar(supabase, 'dolar', 'Dólar Comercial', 'R$', l);
    return `${ok ? 'ok' : 'erro ao gravar'} ${l.fonte} ${l.value}${falhas.length ? ` (antes: ${falhas.join('; ')})` : ''}`;
  }
  return `sem cotacao: ${falhas.join('; ')}`;
}

/* -------------------------------------------------------------------------- */
/* Boi gordo e soja                                                            */
/* -------------------------------------------------------------------------- */

/** Soja em Maracaju/MS no ultimo fechamento publicado pelo Noticias Agricolas (preco e variacao da propria fonte). */
export function lerSojaMaracaju(html: string): Leitura | null {
  const i = html.indexOf('Fechamento:');
  if (i < 0) return null;
  const m = /<td>\s*Maracaju\/MS[^<]*<\/td>\s*<td>\s*([\d.,]+)\s*<\/td>\s*<td>\s*([-+]?[\d.,]+)\s*<\/td>/i.exec(html.slice(i));
  if (!m) return null;
  const value = numeroBr(m[1]);
  const change = numeroBr(m[2]);
  return value > 0 ? { value, change: Number.isFinite(change) ? change : null, fonte: 'noticiasagricolas' } : null;
}

async function sojaMaracaju(): Promise<Leitura | string> {
  try {
    const r = await pegar('https://www.noticiasagricolas.com.br/cotacoes/soja/soja-mercado-fisico-sindicatos-e-cooperativas', 'text/html');
    if (!r.ok) return `noticiasagricolas http ${r.status}`;
    return lerSojaMaracaju(await r.text()) ?? 'noticiasagricolas sem Maracaju';
  } catch (e: any) {
    return `noticiasagricolas ${e?.message ?? e}`;
  }
}

/**
 * Variacao do boi (a AgroDoc so da o preco): contra o valor anterior gravado, recalculada so quando o preco muda.
 * Com o mesmo preco, mantem a variacao da ultima mudanca (comparar com a leitura de 1 hora atras daria sempre 0).
 */
async function variacaoContraAnterior(supabase: any, symbol: string, value: number): Promise<number | null> {
  const { data: prev } = await supabase.from('market_quotes').select('value, change_percent').eq('symbol', symbol).maybeSingle();
  const old = Number(prev?.value);
  if (!(old > 0)) return null;
  if (Math.abs(old - value) < 1e-9) return prev?.change_percent == null ? null : Number(prev.change_percent);
  return ((value - old) / old) * 100;
}

export async function refreshAgroQuotes(supabase: any): Promise<{ boi_gordo: number | null; soja: number | null; avisos: string[] }> {
  const out = { boi_gordo: null as number | null, soja: null as number | null, avisos: [] as string[] };

  let agro: any = null;
  try {
    const r = await pegar('https://agrodocai.com.br/api/v1/cotacao?uf=MS');
    if (r.ok) agro = await r.json();
    else out.avisos.push(`agrodoc http ${r.status}`);
  } catch (e: any) {
    out.avisos.push(`agrodoc ${e?.message ?? e}`);
  }

  const boi = Number(agro?.boi_gordo_uf?.preco);
  if (boi > 0) {
    const l = { value: boi, change: await variacaoContraAnterior(supabase, 'boi_gordo', boi), fonte: 'agrodoc' };
    if (await salvar(supabase, 'boi_gordo', 'Boi Gordo (@ MS)', 'R$/@', l)) out.boi_gordo = boi;
  } else out.avisos.push('agrodoc sem boi gordo');

  let soja = await sojaMaracaju();
  if (typeof soja === 'string') {
    out.avisos.push(soja);
    const v = Number(agro?.soja);
    soja = v > 0 ? { value: v, change: await variacaoContraAnterior(supabase, 'soja', v), fonte: 'agrodoc' } : 'agrodoc sem soja';
  }
  if (typeof soja === 'string') out.avisos.push(soja);
  else if (await salvar(supabase, 'soja', 'Soja (Sc 60kg)', 'R$/sc', soja)) out.soja = soja.value;

  return out;
}
