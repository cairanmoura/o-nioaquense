/**
 * materia.ts
 * -----------------------------------------------------------------------------
 * Converte a materia do banco no que os modelos de Instagram precisam. Nada e'
 * inventado: sem linha-fina nem destaques, usam-se frases do proprio texto.
 */
import { isPhotoCover } from '../../lib/rss';
import { SCOPE_LABEL, type Article } from '../../lib/types';
import type { Materia } from './motor';

const ENTIDADES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

export function textoPuro(html: string | null | undefined): string {
  return String(html ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&(\w+);/g, (tudo, nome) => ENTIDADES[nome] ?? tudo)
    .replace(/\s+/g, ' ')
    .trim();
}

function paragrafos(html: string): string[] {
  return (html.match(/<p[^>]*>[\s\S]*?<\/p>/gi) ?? [])
    .map(textoPuro)
    .filter((p) => p.length > 60 && !/^(fonte|foto|leia (também|mais)|enviado por)\b/i.test(p));
}

export function creditoDaFonte(a: Pick<Article, 'source_name' | 'source_url'>): string | null {
  const nome = a.source_name ?? null;
  if (nome && !/radar|google news|bing/i.test(nome)) return nome;
  const url = a.source_url ?? null;
  if (!url || /news\.google\.com|bing\.com/i.test(url)) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

/*
 * Rascunhos antigos de pistas trazem nome e telefone de quem denunciou (linha-fina
 * "Relato de ..." e paragrafo "Enviado por ..."). Nada disso pode ir para a arte.
 */
/** Linha-fina automatica do rascunho: identifica a secao, mas nao serve de resumo. */
const LINHA_DE_PISTA = /^relato (de |enviado ao boca no trombone)/i;
const semTelefone = (t: string) => t.replace(/(?:\+?55\s?)?\(?\b\d{2}\)?\s?9?\d{4}[-\s]?\d{4}\b/g, '').replace(/ {2,}/g, ' ').trim();

export function ehDoBoca(a: Pick<Article, 'cover_image_caption' | 'tags' | 'subtitle'>): boolean {
  return (
    /enviad[ao] pel[oa] (leitor|morador)/i.test(a.cover_image_caption ?? '') ||
    (a.tags ?? []).some((t) => /boca no trombone/i.test(t)) ||
    LINHA_DE_PISTA.test(a.subtitle ?? '')
  );
}

export function materiaDoArtigo(a: Article): Materia {
  const corpo = paragrafos(a.content ?? '');
  const bullets = (a.summary_bullets ?? []).map(textoPuro).filter(Boolean);
  const linhaFina = textoPuro(a.subtitle);
  const boca = ehDoBoca(a);
  const limpar = (t: string) => (boca ? semTelefone(t) : t);
  const resumo = (LINHA_DE_PISTA.test(linhaFina) ? '' : linhaFina) || bullets[0] || corpo[0] || '';
  const foto = isPhotoCover(a.cover_image_url) ? a.cover_image_url : null;
  const fonte = creditoDaFonte(a);
  const escopo = a.scope === 'coluna' || a.scope === 'radar_oficial' ? '' : SCOPE_LABEL[a.scope];
  const partes = [a.category_label, escopo].filter((p, i, l) => p && l.indexOf(p) === i);
  return {
    titulo: limpar(textoPuro(a.title)),
    resumo: limpar(resumo),
    destaques: (bullets.length ? bullets : corpo.filter((p) => p !== resumo)).slice(0, 5).map(limpar),
    boca,
    chapeu: partes.join(' · ') || SCOPE_LABEL[a.scope] || 'Notícia',
    foto,
    credito: foto ? textoPuro(a.cover_image_caption) || `Foto: Reprodução${a.source_name ? ` / ${a.source_name}` : ''}` : null,
    fonte,
    slug: a.slug,
  };
}
