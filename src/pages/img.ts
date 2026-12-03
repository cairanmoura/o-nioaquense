import type { APIRoute } from 'astro';
import { IMG_WIDTHS } from '../lib/img';

/**
 * GET /img?p=imports/<arquivo>&w=480
 * -----------------------------------------------------------------------------
 * Redimensiona capas do Supabase (bucket `covers`) com o binding Images da
 * Cloudflare e devolve em AVIF/WebP com cache de 1 ano. So aceita o bucket
 * `covers` e larguras fixas (nao e' um proxy aberto). Se a transformacao falhar
 * (limite gratuito, formato raro), redireciona para a imagem original.
 */
const ORIGIN = 'https://ejlnffliojbtgpfeestj.supabase.co/storage/v1/object/public/covers/';
// Variante p+w nunca muda de conteudo: navegador 1 ano, borda 30 dias.
const CACHE_CONTROL = 'public, max-age=31536000, s-maxage=2592000, stale-while-revalidate=604800, immutable';

export const GET: APIRoute = async ({ url, request, locals }) => {
  let path = url.searchParams.get('p') ?? '';
  // Links antigos (cache de buscadores) chegam com dupla codificacao (%2520):
  // o searchParams ja decodificou uma vez; decodifica a segunda, uma unica vez.
  if (path.includes('%')) {
    try {
      path = decodeURIComponent(path);
    } catch {
      return new Response('Bad request', { status: 400 });
    }
  }
  const w = Number(url.searchParams.get('w'));

  if (!/^[\w\-./ ]+$/.test(path) || path.includes('..') || !(IMG_WIDTHS as readonly number[]).includes(w)) {
    return new Response('Bad request', { status: 400 });
  }

  const origin = ORIGIN + path.split('/').map(encodeURIComponent).join('/');
  const runtime = locals.runtime as unknown as { env?: { IMAGES?: any }; caches?: { default?: Cache } } | undefined;
  const images = runtime?.env?.IMAGES;
  const accept = request.headers.get('accept') ?? '';
  const format = accept.includes('image/avif') ? 'image/avif' : 'image/webp';

  const cache = runtime?.caches?.default;
  const key = new Request(`${url.origin}/img?${new URLSearchParams({ p: path, w: String(w), f: format })}`);
  const hit = await cache?.match(key);
  if (hit) return hit;

  const fallback = () => new Response(null, { status: 302, headers: { Location: origin, 'Cache-Control': 'public, max-age=300' } });
  if (!images) return fallback();

  try {
    // a original fica na borda da Cloudflare: as outras larguras e formatos nao a baixam de novo do Supabase
    const src = await fetch(origin, { cf: { cacheEverything: true, cacheTtl: 2592000 } } as RequestInit);
    if (!src.ok || !src.body) return fallback();
    const out = (await images.input(src.body).transform({ width: w, fit: 'scale-down' }).output({ format, quality: 78 })).response();
    const res = new Response(out.body, {
      headers: { 'Content-Type': format, 'Cache-Control': CACHE_CONTROL, 'CDN-Cache-Control': CACHE_CONTROL, Vary: 'Accept', 'X-Robots-Tag': 'noindex' },
    });
    if (cache) await cache.put(key, res.clone());
    return res;
  } catch {
    return fallback();
  }
};
