/**
 * cover-icons.ts - simbolo de cada pauta nas capas de materias sem foto.
 *
 * Icones de traco (grade 24x24, pontas arredondadas), como pede o design
 * system. A chave e' o slug da editoria em `categories.ts`.
 */

import { detectCategory, norm, normalizeCategory, CATEGORIES } from './categories';

export const COVER_ICONS: Record<string, string> = {
  /* Colunata (predio publico) */
  politica: '<path d="M3 8.5 12 3l9 5.5H3Z"/><path d="M5.5 11.5v6M10 11.5v6M14 11.5v6M18.5 11.5v6M3.5 17.5h17M2.5 21h19"/>',
  /* Casario */
  cidade: '<path d="M3 21V10.5L8 6.5l5 4V21M13 21V4h8v17M2 21h20"/><path d="M6.5 21v-4.5h3V21M16 8h2M16 12h2M16 16h2"/>',
  /* Distintivo */
  policia: '<path d="M12 2.5 20 5.5V11c0 5-3.4 8.7-8 10.5C7.400 19.7 4 16 4 11V5.5l8-3Z"/><path d="m12 8 1.15 2.35 2.6.38-1.88 1.82.44 2.58L12 13.9l-2.31 1.23.44-2.58-1.88-1.82 2.6-.38L12 8Z"/>',
  /* Lupa sobre documento */
  transparencia: '<path d="M18 9V4a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h5"/><path d="M7.5 7.5h7M7.5 11h3.5"/><circle cx="15" cy="15" r="4"/><path d="m18 18 3.5 3.5"/>',
  /* Balanca */
  justica: '<path d="M12 3.5V21M7 21h10M4.5 6.5h15"/><path d="m4.500 6.500-2.8 6.5h5.6L4.500 6.500ZM19.500 6.500 16.7 13h5.6l-2.8-6.500Z"/><path d="M1.700 13a2.800 2.800 0 0 0 5.6 0M16.700 13a2.800 2.800 0 0 0 5.6 0"/>',
  /* Coracao com pulso */
  saude: '<path d="M12 20.5C6.500 17 3 13.4 3 9.2A4.700 4.700 0 0 1 12 7a4.700 4.700 0 0 1 9 2.2c0 4.2-3.500 7.800-9 11.300Z"/><path d="M3.500 12.5h4.2L9.500 9.5l3 6 2-3h6"/>',
  /* Livro aberto */
  educacao: '<path d="M12 6.500C10 4.800 7 4.300 2.500 4.500v14c4.500-.2 7.500.3 9.500 2 2-1.700 5-2.200 9.500-2v-14c-4.500-.2-7.500.3-9.500 2Z"/><path d="M12 6.500v14"/>',
  /* Trator */
  agro: '<circle cx="6.500" cy="16.500" r="4.500"/><circle cx="6.500" cy="16.500" r="1.2"/><circle cx="18.500" cy="18" r="3"/><path d="M5 12V4.500h7.500l1.5 6.500h6.500a1 1 0 0 1 1 1v3.2M11 16.500h4.500M12.700 11H8.500M17.500 11V7"/>',
  /* Grafico em alta */
  economia: '<path d="M3 3v18h18"/><path d="M7.500 21v-5M12.500 21v-8M17.500 21v-10"/><path d="m6.500 11 5-4.500 3 2.5L20 3.500M15.500 3.500H20V8"/>',
  /* Pasta de trabalho */
  'emprego-concursos': '<rect x="2.500" y="7" width="19" height="13.500" rx="1.500"/><path d="M8.500 7V4.500a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1V7M2.500 12.500c6 2.700 13 2.700 19 0M12 13.500v2.5"/>',
  /* Cone de obra */
  infraestrutura: '<path d="M10.300 3h3.4L18 19H6l4.300-16ZM8.700 9h6.6M7.200 14.500h9.6"/><path d="M2.500 21h19M3.500 19h17"/>',
  /* Carro */
  transito: '<path d="M5 11.500 7 6a1.500 1.500 0 0 1 1.400-1h7.2A1.500 1.500 0 0 1 17 6l2 5.500"/><rect x="3" y="11.500" width="18" height="6.500" rx="1.500"/><path d="M6.500 18v2.500M17.500 18v2.500M6.500 14.7h2M15.500 14.7h2"/>',
  /* Folha */
  'meio-ambiente': '<path d="M20.500 3.500C10 3.500 4.500 8 4.500 14.500a5 5 0 0 0 5 5c7 0 11-6.500 11-16Z"/><path d="M3 21c2.500-5.500 6.500-9 12-11.500"/>',
  /* Sol e nuvem */
  clima: '<path d="M7.500 3v1.500M3 7.500h1.5M4.300 4.300l1.100 1.1M10.700 4.300 9.600 5.400M5.200 10.700a3.300 3.300 0 1 1 5.700-3.2"/><path d="M8.500 20.500a4 4 0 0 1-.4-8 5.500 5.500 0 0 1 10.600 1.200 3.400 3.4 0 0 1-.7 6.800h-9.5Z"/>',
  /* Serra e sol */
  turismo: '<path d="m2 20 6.500-11 4.2 7 2.800-4L22 20H2Z"/><circle cx="16.500" cy="6" r="2.500"/>',
  /* Trofeu */
  esporte: '<path d="M7 3.500h10V9a5 5 0 0 1-10 0V3.500Z"/><path d="M7 5.500H3.500c0 3.3 1.600 5.200 4 5.500M17 5.500h3.500c0 3.3-1.600 5.200-4 5.500M12 14v3.500M9 17.500h6l1 3.5H8l1-3.500Z"/>',
  /* Notas musicais */
  cultura: '<path d="M9 17.500V5l11-2v12.500M9 8.500l11-2"/><circle cx="6" cy="17.500" r="3"/><circle cx="17" cy="15.500" r="3"/>',
  /* Pessoas */
  'assistencia-social': '<circle cx="8.500" cy="7.500" r="3.500"/><path d="M2.500 20.500v-1.500a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v1.5"/><circle cx="17" cy="9.500" r="2.500"/><path d="M17 15a4.500 4.500 0 0 1 4.500 4.500v1"/>',
  /* Igreja */
  religiao: '<path d="M12 2v5M10 4h4M7 21v-9.500L12 7l5 4.500V21M7 14l-4 2.500V21M17 14l4 2.500V21M2 21h20"/><path d="M10 21v-4a2 2 0 0 1 4 0v4"/>',
  /* Circuito */
  tecnologia: '<rect x="6" y="6" width="12" height="12" rx="1.500"/><rect x="9.500" y="9.500" width="5" height="5"/><path d="M9 2.500V6M15 2.500V6M9 18v3.500M15 18v3.500M2.500 9H6M2.500 15H6M18 9h3.5M18 15h3.5"/>',
  /* Jornal */
  geral: '<path d="M6 4h15v14.500a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 18.500V8.500h3"/><path d="M6 4v14.500a1.500 1.500 0 0 1-1.500 1.500M9.500 8h8v4h-8zM9.500 15.500h8"/>',
};

/** Rotulos de orgao publico que levam a colunata, como o Radar Oficial. */
const ORGAOS = new Set(['radar oficial', 'diario oficial', 'camara municipal']);

/** Slug da editoria oficial para um rotulo livre; null se nao reconhece. */
export function editoriaSlug(label: string): string | null {
  if (ORGAOS.has(norm(label))) return 'politica';
  const oficial = normalizeCategory(label);
  return CATEGORIES.find((c) => c.label === oficial)?.slug ?? null;
}

/** Simbolo da pauta: pela editoria; se ela for generica ou desconhecida, pelo titulo. */
export function coverIcon(label: string, title = ''): string {
  let slug = editoriaSlug(label);
  if (!slug || slug === 'geral') slug = editoriaSlug(detectCategory(title));
  return COVER_ICONS[slug ?? 'geral'] ?? COVER_ICONS.geral!;
}
