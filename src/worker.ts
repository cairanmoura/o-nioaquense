import { App } from 'astro/app';
// @ts-ignore
import { handle } from '../node_modules/@astrojs/cloudflare/dist/utils/handler.js';
import { refreshLotteries } from './lib/lotteries';
import { syncXColumnists } from './lib/xsync';
import { X_FLAG_HANDLE } from './lib/colunas';
import { passoTransparencia, registrarErroPasso, transparenciaCron } from './lib/transparencia-job';
import { modosDaVarredura, passoCamara } from './lib/camara-sessoes';
import { buscarDadosInstar, buscarNoticias } from './lib/camara-dados';
import { gerarRascunhoSemana } from './lib/camara-rascunho';
import { dataLocal } from './lib/transparencia-store';
import {
  enqueueJobs,
  markSeen,
  noteSource,
  makeServiceClient,
  processEntry,
  refreshQuotes,
  runSourceJob,
  sweepSources,
  type NewsJob,
} from './lib/pipeline';

/**
 * Endereco canonico: https://onioaquense.com (sem www).
 *
 * - `www.onioaquense.com` -> 301 para o dominio sem www (mesmo caminho).
 * - `http://` -> 301 para `https://`.
 * - Robos de previa de link nunca recebem redirecionamento
 *   (WhatsApp, Facebook, Instagram, Telegram, X, LinkedIn, Discord, Slack...).
 *   Quem digita so "onioaquense.com" numa conversa gera um link `http://`;
 *   varios desses robos nao seguem o redirecionamento e a previa saia vazia.
 *   Para eles a pagina vai direto (og:url e canonical continuam em https).
 *   Para valer, o "Always Use HTTPS" da zona no Cloudflare precisa estar
 *   desligado: este Worker passa a fazer o redirecionamento.
 */
const CANONICAL_HOST = 'onioaquense.com';
const PREVIEW_BOTS =
  /facebookexternalhit|facebookcatalog|whatsapp|instagram|telegrambot|twitterbot|linkedinbot|discordbot|slackbot|skypeuripreview|pinterest|redditbot|applebot|embedly|vkshare|viber|line\/|kakaotalk|snapchat|tumblr|bitlybot|google-inspectiontool|googleother/i;

function canonicalRedirect(request: Request): Response | null {
  const url = new URL(request.url);
  const host = url.hostname.toLowerCase();
  const isWww = host === `www.${CANONICAL_HOST}`;
  const isHttp = url.protocol === 'http:' && host !== 'localhost' && host !== '127.0.0.1';
  if (!isWww && !isHttp) return null;

  if (PREVIEW_BOTS.test(request.headers.get('user-agent') ?? '')) return null;

  url.protocol = 'https:';
  url.hostname = isWww ? CANONICAL_HOST : url.hostname;
  url.port = '';
  return new Response(null, {
    status: 301,
    headers: { Location: url.toString(), 'Cache-Control': 'public, max-age=86400', Vary: 'User-Agent' },
  });
}

/**
 * Rastreador de IA da Meta: varria todas as combinacoes de filtro de /materias e as capas,
 * e foi o maior consumo de trafego do Supabase. Nao gera previa de link
 * (isso e' o `facebookexternalhit`, que continua liberado).
 */
const BLOCKED_BOTS = /meta-externalagent/i;

function blockedBot(request: Request): Response | null {
  if (!BLOCKED_BOTS.test(request.headers.get('user-agent') ?? '')) return null;
  if (new URL(request.url).pathname === '/robots.txt') return null;
  return new Response('Forbidden', { status: 403, headers: { 'Cache-Control': 'private, no-store' } });
}

// O manifest e' injetado pelo Astro em tempo de build.
export function createExports(manifest: any) {
  const app = new App(manifest);

  const fetch = async (request: any, env: any, context: any) => {
    const blocked = blockedBot(request);
    if (blocked) return blocked;
    const canonical = canonicalRedirect(request);
    if (canonical) return canonical;
    return await handle(manifest, app, request, env, context);
  };

  /**
   * Cron: so enfileira UMA mensagem (`sweep`). Nao baixa nada, nao toca no
   * banco: custo de CPU ~0, entao cabe folgado nos 10 ms do plano gratis.
   */
  const scheduled = async (_event: any, env: any, _ctx: any) => {
    if (!env?.NEWS_QUEUE) {
      console.error('cron: binding NEWS_QUEUE ausente (confira wrangler.toml)');
      return;
    }
    await env.NEWS_QUEUE.send({ type: 'sweep' } satisfies NewsJob);
  };

  /**
   * Consumidor da fila (max_batch_size = 1): uma tarefa pequena por invocacao.
   * Falha temporaria -> retry com espera; depois de max_retries vai para a DLQ
   * (a materia nao se perde: a proxima varredura a descobre de novo).
   */
  const queue = async (batch: any, env: any, _ctx: any) => {
    const supabase = makeServiceClient(env);

    // Fila de falhas: nao reprocessa; so deixa o motivo visivel na fonte (tela Fontes)
    if (String(batch.queue ?? '').endsWith('-dlq')) {
      for (const msg of batch.messages) {
        const job = msg.body as NewsJob;
        try {
          if (supabase && (job as any)?.sourceId) {
            const what = job.type === 'article' ? `materia ${String((job as any).entry?.link ?? '').slice(0, 120)}` : job.type;
            await noteSource(supabase, (job as any).sourceId, { last_status: 'erro', last_message: `Falhou 3 vezes e foi descartada: ${what}` });
          }
        } catch {
          /* sem registro: segue */
        }
        msg.ack();
      }
      return;
    }

    for (const msg of batch.messages) {
      const job = msg.body as NewsJob;
      try {
        if (!supabase) {
          console.error('queue: Supabase nao configurado');
          msg.ack();
          continue;
        }

        if (job.type === 'sweep') {
          const sources = await sweepSources(supabase, !job.backfill);
          const jobs: NewsJob[] = sources.map((s) => ({ type: 'source', sourceId: s.id, backfill: job.backfill }));
          if (new Date().getUTCMinutes() < 10) { jobs.push({ type: 'quotes' }); jobs.push({ type: 'lotteries' }); }
          // Sessoes da Camara: YouTube (ao vivo nas noites de sessao, 1x por hora no resto) e portal (3x por dia)
          for (const modo of modosDaVarredura()) jobs.unshift({ type: 'camara', modo }); // na frente: ao vivo nao espera as fontes
          // Apify cobra por execucao: so 2x ao dia (09h e 21h UTC); a API oficial do X, a cada varredura
          const hr = new Date().getUTCHours();
          const xOn = (await supabase.from('x_columnists').select('id').eq('handle', X_FLAG_HANDLE).eq('active', true).limit(1)).data?.length;
          if (xOn && (env.X_BEARER_TOKEN || (env.APIFY_TOKEN && (hr === 9 || hr === 21) && new Date().getUTCMinutes() < 10))) jobs.push({ type: 'xposts' });
          // fontes escalonadas de 8 em 8 s: nao disparam todas juntas
          await enqueueJobs(env.NEWS_QUEUE, jobs, 8);
          try {
            console.log('transparencia cron:', await transparenciaCron(supabase, env.NEWS_QUEUE));
          } catch (e: any) {
            console.error('transparencia cron:', e?.message ?? e);
          }
          console.log(`sweep: ${sources.length} fonte(s) enfileirada(s)`);
          msg.ack();
        } else if (job.type === 'source') {
          const r = await runSourceJob(supabase, env.NEWS_QUEUE, job.sourceId, Boolean(job.backfill));
          console.log(`source ${job.sourceId}: ${r.queued} nova(s), ${r.skipped} ignorada(s)`);
          msg.ack();
        } else if (job.type === 'article') {
          const { data: source } = await supabase.from('news_sources').select('*').eq('id', job.sourceId).maybeSingle();
          if (!source) {
            msg.ack();
            continue;
          }
          const out = await processEntry(supabase, env, source, job.entry);
          console.log(`article [${out.status}] ${out.title ?? job.entry.link} ${out.reason ?? ''}`);
          if (out.status === 'retry') msg.retry({ delaySeconds: out.quota ? 1800 : 60 * Math.max(1, msg.attempts ?? 1) });
          else {
            await markSeen(job.sourceId, job.entry.link);
            msg.ack();
          }
        } else if (job.type === 'xposts') {
          const r = await syncXColumnists(supabase, env);
          console.log(`xposts: ${r.inserted} novo(s)`, r.errors.join(' | '));
          msg.ack();
        } else if (job.type === 'transparencia') {
          try {
            const r = await passoTransparencia(supabase, (env as any).CGU_API_KEY);
            console.log('transparencia:', r.info);
            if (r.continua) await env.NEWS_QUEUE.send({ type: 'transparencia' } satisfies NewsJob, { delaySeconds: r.atraso });
          } catch (e: any) {
            // erro conta como falha da etapa (sem isto a mensagem ia para a fila de descarte e a rodada parava)
            const motivo = String(e?.message ?? e);
            console.error('transparencia: erro no passo:', motivo);
            if (await registrarErroPasso(supabase, motivo)) await env.NEWS_QUEUE.send({ type: 'transparencia' } satisfies NewsJob, { delaySeconds: 300 });
          }
          msg.ack();
        } else if (job.type === 'camara') {
          const anoCamara = dataLocal().y;
          const textoCamara =
            job.modo === 'dados' ? await buscarDadosInstar(supabase, anoCamara)
            : job.modo === 'noticias' ? await buscarNoticias(supabase, anoCamara)
            : job.modo === 'rascunho' ? await gerarRascunhoSemana(supabase, env, { forcar: job.forcar })
            : await passoCamara(supabase, env, job.modo);
          console.log('camara:', job.modo, textoCamara);
          msg.ack();
        } else if (job.type === 'quotes') {
          console.log("quotes:", await refreshQuotes(supabase));
          msg.ack();
        } else if (job.type === 'lotteries') {
          console.log('lotteries:', JSON.stringify(await refreshLotteries(supabase)));
          msg.ack();
        } else {
          msg.ack();
        }
      } catch (err: any) {
        console.error('queue: erro', job?.type, err?.message ?? err);
        // Backoff exponencial: 30 s, 60 s, 120 s... (teto de 10 min)
        msg.retry({ delaySeconds: Math.min(30 * 2 ** Math.max(0, (msg.attempts ?? 1) - 1), 600) });
      }
    }
  };

  return { default: { fetch, scheduled, queue }, scheduled, queue };
}
