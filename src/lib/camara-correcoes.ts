/**
 * camara-correcoes.ts
 * -----------------------------------------------------------------------------
 * Correcoes ao cadastro de proposicoes, conferidas uma a uma contra noticias oficiais da propria Camara
 * (levantamento das noticias de 2026 em 03/12/2026). Cada item leva o link da noticia, e a pagina mostra.
 *
 * O cadastro continua mandando: a situacao so e' trocada enquanto o portal mostrar exatamente o valor
 * desatualizado anotado em `de`, e a inclusao some quando o portal passar a registrar a proposicao.
 *
 * Regra do projeto: so dado real. Nada entra aqui sem noticia oficial que diga isso com todas as letras.
 */
import { PORTAL_CAMARA } from './camara-sessoes';
import type { PropNormalizada, ResultadoNormalizacao } from './camara-dados';

const noticia = (caminho: string) => `${PORTAL_CAMARA}/portal/noticias/0/3/${caminho}/`;

const DECRETO_VANER = noticia('1336/camara-de-nioaque-aprova-decreto-que-concede-titulo-de-cidadao-nioaquense-a-vaner-luiz-pleutin-parra');
const DECRETO_VALDINEI = noticia('1335/camara-de-nioaque-aprova-decreto-que-concede-titulo-de-cidadao-nioaquense-a-valdinei-ribeiro-figueiredo');
const SESSAO_30_06 = noticia('1396/camara-de-nioaque-aprova-projetos-de-lei-e-decretos-legislativos-durante-sessao-ordinaria');
const RESOLUCAO_CENTENARIO = noticia('1422/camara-de-nioaque-aprova-projeto-de-resolucao-de-autoria-do-vereador-corumba');
const MOCAO_POLICIAIS = noticia('1306/vereador-neguinho-da-santa-amelia-presta-homenagem-atraves-de-mocao-de-louvor-a-policiais-militares-por-ato-de-bravura');
const REQUERIMENTO_023 = noticia('1378/vereador-jorge-do-uirapuru-solicita-programa-de-sinalizacao-para-assentamentos-rurais-e-aldeias-indigenas-de-nioaque');
const MOCAO_EGF = noticia('1368/vereador-seco-apresenta-mocao-de-congratulacoes-a-equipe-feminina-da-egf-de-nioaque');

interface SituacaoNaNoticia {
  /** id da proposicao no portal */
  id: number;
  /** situacao desatualizada que o cadastro mostrava quando a conferencia foi feita */
  de: string;
  url: string;
}

const APROVADAS: Record<number, SituacaoNaNoticia[]> = {
  2026: [
    { id: 3328, de: 'Análise prévia', url: DECRETO_VANER },
    { id: 3295, de: 'Análise prévia', url: DECRETO_VALDINEI },
    { id: 3400, de: 'Análise prévia', url: SESSAO_30_06 },
    { id: 3401, de: 'Análise prévia', url: SESSAO_30_06 },
    { id: 3459, de: 'Encaminhado', url: RESOLUCAO_CENTENARIO },
    { id: 3297, de: '-', url: MOCAO_POLICIAIS },
    { id: 3405, de: '-', url: REQUERIMENTO_023 },
  ],
};

interface ForaDoCadastro {
  item: PropNormalizada;
  /** true quando o cadastro ja traz esta proposicao */
  jaConsta: (p: PropNormalizada) => boolean;
}

const mocaoEgf: PropNormalizada = {
  // id negativo = numero da noticia: nao existe registro no cadastro de proposicoes
  id: -1368,
  tipo: 'MOC - Moções',
  sigla: 'MOC',
  titulo: 'Moção de congratulações à equipe de futsal feminino EGF (Escolinha Geração do Futuro)',
  descricao: '',
  data: '2026-05-26',
  numero: '',
  numeroReal: null,
  situacao: 'Aprovado',
  autores: ['Jeuzimar Mendes de Araújo'],
  categoria: 'zeladoria',
  vereadores: ['jeuzimar-araujo'],
  outrosAutores: [],
  divergencia: null,
  locais: [],
  texto: 'Moção de congratulações à equipe de futsal feminino EGF (Escolinha Geração do Futuro) Apresentada na sessão de 26/05/2026, pelo título da 7ª Taça Joãozinho Rocha, e aprovada por unanimidade.',
  fonteUrl: MOCAO_EGF,
  noticiaUrl: MOCAO_EGF,
  correcao: { tipo: 'inclusao', url: MOCAO_EGF },
};

const FORA_DO_CADASTRO: Record<number, ForaDoCadastro[]> = {
  2026: [
    {
      item: mocaoEgf,
      jaConsta: (p) =>
        p.sigla === 'MOC' &&
        p.vereadores.includes('jeuzimar-araujo') &&
        (/\bEGF\b|futsal|gera[cç][aã]o do futuro/i.test(p.texto) || ((p.data ?? '') >= '2026-05-19' && ((p.data ?? '') <= '2026-06-09' || !p.descricao.trim()))),
    },
  ],
};

export function aplicarCorrecoes(r: ResultadoNormalizacao, ano: number): ResultadoNormalizacao {
  const aprovadas = new Map((APROVADAS[ano] ?? []).map((c) => [c.id, c]));
  const itens = r.itens.map<PropNormalizada>((p) => {
    const c = aprovadas.get(p.id);
    if (!c || p.situacao.trim() !== c.de) return p;
    return { ...p, situacao: 'Aprovado', correcao: { tipo: 'situacao', url: c.url, noCadastro: p.situacao } };
  });
  for (const f of FORA_DO_CADASTRO[ano] ?? []) if (!itens.some(f.jaConsta)) itens.push(f.item);
  itens.sort((a, b) => (b.data ?? '').localeCompare(a.data ?? '') || b.id - a.id);
  return { ...r, itens };
}

export function contarCorrecoes(itens: PropNormalizada[]): { incluidas: number; situacoes: number } {
  return {
    incluidas: itens.filter((p) => p.correcao?.tipo === 'inclusao').length,
    situacoes: itens.filter((p) => p.correcao?.tipo === 'situacao').length,
  };
}

/** "Inclui 1 proposição e 7 aprovações que só constam em notícias oficiais da Câmara." */
export function notaCorrecoes({ incluidas, situacoes }: { incluidas: number; situacoes: number }): string {
  const partes = [
    incluidas ? `${incluidas} ${incluidas === 1 ? 'proposição' : 'proposições'}` : '',
    situacoes ? `${situacoes} ${situacoes === 1 ? 'aprovação' : 'aprovações'}` : '',
  ].filter(Boolean);
  if (!partes.length) return '';
  return `Inclui ${partes.join(' e ')} que só ${incluidas + situacoes === 1 ? 'consta' : 'constam'} em notícias oficiais da Câmara.`;
}
