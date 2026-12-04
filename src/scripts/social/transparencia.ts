/**
 * transparencia.ts
 * -----------------------------------------------------------------------------
 * Carrosseis de Transparencia para o Instagram (Prefeitura e Camara).
 *
 * Os numeros vem do mesmo JSON que a pagina /transparencia usa nas imagens: o que
 * se publica nas redes e' exatamente o que o site mostra. Nada e' estimado; quando
 * um dado falta na fonte, a lamina nao e' criada (ou diz que nao ha registro).
 * Cada lamina leva fonte, periodo e data de atualizacao.
 */
import type { PagoMensal } from '../../lib/pago-mensal';
import { PEDRA, SANS, SERIF, SUAVE, TINTA, MATA, VERDE, VERMELHO, VERMELHO_TEXTO, MESES, ajustar, brl, brlInt, caixa, cortar, fonte, fotoRosto, pct, quebrar, retArredondado, type Ctx } from '../png-kit';

export const W = 1080;
export const H = 1350;
const PAPEL = '#F7F5F0';
const CLARO = '#CFE0D3';
const SITE = 'onioaquense.com/transparencia';
const TOPO = 130;
const PE = 128;

/* -------------------------------------------------------------------------- */
/* Dados (formato do JSON publico da pagina de Transparencia)                  */
/* -------------------------------------------------------------------------- */

interface Fatia { label: string; cor: string; valor: number }
interface Linha { nome: string; valor: number; qtd?: number; oque?: string }
interface Salario { base: number; bruto: number; descontos: number; liquido: number }

export interface DadosCamara {
  ano: number;
  periodo: string;
  atualizadoEm: string;
  total: { empenhado: number; liquidado: number; pago: number };
  categorias: Fatia[];
  /** pago por data do pagamento (tabela do portal); null = ainda nao sincronizado */
  pagoMensal: PagoMensal | null;
  /** periodo dos totais do ano (tabela do portal); o detalhamento usa `periodo` */
  periodoTotal?: string;
  ultimoMes: number;
  diarias: { total: number; quantidade: number; vereadoresTotal: number; equipeTotal: number; equipeQtd: number };
  producao?: {
    atualizadoEm: string;
    ultimaData: string;
    total: number; leis: number; semEmenta: number;
    /** correcoes conferidas em noticias oficiais incluidas na contagem */
    nota?: string;
    vereadores: {
      slug: string; total: number; leis: number; semEmenta: number; aprovadas: number;
      porMes: number[]; lista: { data: string; texto: string }[];
    }[];
  } | null;
  folha: { ref: string; atualizadoEm: string; quadro: { tipo: string; qtd: number; bruto: number; liquido: number }[] } | null;
  fornecedores: Linha[];
  licitacao: { com: number; sem: number; semDetalhe: number } | null;
  instar: {
    atualizadoEm: string;
    contratos: { nome: string | null; numero: number | null; tipo: string | null; situacao: string | null; valor: number | null; assinatura: string | null; fim: string | null }[];
    licitacoes: { titulo: string; modalidade: string | null; situacao: string | null; postagem: string | null; realizacao: string | null; valorHomologado: string | null }[];
  } | null;
  vereadores: {
    slug: string; nome: string; cargo: string; partido: string; foto: string;
    total: number; quantidade: number; dias: number; porMes: number[];
    lista: { data: string; destino: string; valor: number; dias: number }[];
    subsidio: Salario | null;
  }[];
}

export interface DadosPrefeitura {
  ano: number;
  periodo: string;
  atualizadoEm: string;
  totais: { empenhado: number; liquidado: number; pago: number; qtd: number };
  /** pago por data do pagamento (tabela do portal); null = ainda nao sincronizado */
  pagoMensal: PagoMensal | null;
  /** periodo dos totais do ano (tabela do portal); o detalhamento usa `periodo` */
  periodoTotal?: string;
  ultimoMes: number;
  categorias: Fatia[];
  licitacao: { com: number; sem: number };
  licSemDetalhe: number;
  secretarias: Linha[];
  areas: Linha[];
  empresas: Linha[];
  semLic: Linha[];
  refFolha: string;
  escalao: {
    slug: string; nome: string; cargo: string; cargoCurto: string; foto: string | null;
    total: number; qtd: number; diarias: number;
    folha: Salario | null;
    lista: { d: string; valor: number; tipo: string; secretaria: string }[];
  }[];
  receitas: {
    ano: number; bimestre: number; previsao: number; arrecadado: number; porBimestre: number[];
    grupos: { nome: string; arrecadado: number; cor: string }[];
    anoFontes: number | null; totalFontes: number; fontes: { nome: string; valor: number }[];
  } | null;
}

export type Orgao = 'prefeitura' | 'camara';

/** Le o JSON embutido na pagina publica /transparencia. */
export async function carregarDados(orgao: Orgao, ano: number, base = ''): Promise<DadosCamara | DadosPrefeitura | null> {
  /* parametro unico: arte de rede social nao pode sair de uma copia antiga guardada na borda */
  const r = await fetch(`${base}/transparencia?entidade=${orgao}&ano=${ano}&t=${Date.now()}`, { cache: 'no-store' });
  if (!r.ok) throw new Error(`A página de Transparência respondeu ${r.status}.`);
  const id = orgao === 'camara' ? 'export-data' : 'pref-export-data';
  const m = new RegExp(`<script type="application/json" id="${id}"[^>]*>([\\s\\S]*?)</script>`).exec(await r.text());
  if (!m) return null;
  const dados = JSON.parse(m[1]!);
  const falta = orgao === 'camara' ? !('instar' in dados) : !('empresas' in dados);
  if (falta) throw new Error('O site no ar ainda não envia todos os campos. Publique a versão nova do site.');
  return dados;
}

/* -------------------------------------------------------------------------- */
/* Pautas e laminas                                                            */
/* -------------------------------------------------------------------------- */

export interface ImagensT {
  logo: HTMLImageElement;
  cavaleiro: HTMLImageElement;
  fotos: Map<string, HTMLImageElement | null>;
}

export interface Lamina {
  nome: string;
  desenhar: (ctx: Ctx, im: ImagensT, posicao: string) => void;
}

export interface Pauta {
  id: string;
  nome: string;
  /** o que a pauta cobre, quando nao sao as despesas do periodo geral (mostrado no painel) */
  periodo?: string;
  /** data da leitura da fonte desta pauta, quando diferente da leitura das despesas */
  atualizadoEm?: string;
  laminas: Lamina[];
  legenda: string;
}

/** Fotos oficiais usadas nas laminas, por slug. */
export function fotosNecessarias(d: DadosCamara | DadosPrefeitura): { slug: string; foto: string }[] {
  const pessoas: { slug: string; foto: string | null }[] = 'vereadores' in d ? d.vereadores : d.escalao;
  return pessoas.filter((p): p is { slug: string; foto: string } => Boolean(p.foto));
}

const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const dataBr = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');
const diaDe = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Campo_Grande' });
const num = (n: number) => n.toLocaleString('pt-BR');
const plural = (n: number, um: string, varios: string) => `${num(n)} ${n === 1 ? um : varios}`;
const partes = <T,>(lista: T[], n: number): T[][] => Array.from({ length: Math.ceil(lista.length / n) }, (_, i) => lista.slice(i * n, i * n + n));
const curto = (v: number) => (v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1).replace('.', ',')} mi` : v >= 10_000 ? `${Math.round(v / 1000)} mil` : v >= 1000 ? `${(v / 1000).toFixed(1).replace('.', ',')} mil` : num(Math.round(v)));

interface Rodape { fonte: string; quando: string }

/* ---------------------------------- base ---------------------------------- */

function txt(ctx: Ctx, t: string, x: number, y: number, cor: string, peso: number, px: number, max = 960, familia = SANS, alinhar: CanvasTextAlign = 'left') {
  const minimo = Math.round(px * 0.75);
  if (ajustar(ctx, t, peso, px, max, familia) < minimo) fonte(ctx, peso, minimo, familia);
  ctx.fillStyle = cor;
  ctx.textAlign = alinhar;
  ctx.fillText(cortar(ctx, t, max), x, y);
  ctx.textAlign = 'left';
}

function paragrafo(ctx: Ctx, t: string, x: number, y: number, cor: string, px: number, max: number, linhas: number, peso = 400, alinhar: CanvasTextAlign = 'left'): number {
  fonte(ctx, peso, px);
  const l = quebrar(ctx, t, max, linhas);
  ctx.fillStyle = cor;
  ctx.textAlign = alinhar;
  l.forEach((s, i) => ctx.fillText(s, x, y + i * px * 1.4));
  ctx.textAlign = 'left';
  return y + l.length * px * 1.4;
}

function faixas(ctx: Ctx, x: number, y: number, largura = 200) {
  [VERDE, '#FFFFFF', VERMELHO].forEach((cor, i) => {
    ctx.fillStyle = cor;
    ctx.fillRect(x, y + i * 8, largura, 8);
  });
  ctx.strokeStyle = '#8F8878';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y + 8, largura, 8);
}

function logo(ctx: Ctx, img: HTMLImageElement, x: number, y: number, h: number) {
  ctx.drawImage(img, x, y, (img.width / img.height) * h, h);
}

function rodape(ctx: Ctx, r: Rodape, posicao: string, escuro = false) {
  const y = H - PE;
  ctx.fillStyle = MATA;
  ctx.fillRect(0, y, W, PE);
  if (escuro) {
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(54, y, W - 108, 2);
  }
  txt(ctx, r.fonte, 54, y + 46, '#FFFFFF', 700, 23, W - 220);
  txt(ctx, r.quando, 54, y + 82, CLARO, 500, 22, W - 108);
  txt(ctx, SITE, 54, y + 112, CLARO, 500, 19, 700);
  txt(ctx, posicao, W - 54, y + 46, '#FFFFFF', 700, 24, 110, SANS, 'right');
}

/** Moldura de uma lamina interna: cabecalho, titulo, faixas e rodape. */
function pagina(ctx: Ctx, im: ImagensT, orgao: string, titulo: string, sub: string, r: Rodape, posicao: string) {
  ctx.fillStyle = PAPEL;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = MATA;
  ctx.fillRect(0, 0, W, TOPO);
  logo(ctx, im.logo, 54, 34, 62);
  txt(ctx, 'TRANSPARÊNCIA', W - 54, 62, '#FFFFFF', 700, 28, 500, SANS, 'right');
  txt(ctx, orgao, W - 54, 98, CLARO, 500, 24, 500, SANS, 'right');
  txt(ctx, titulo, 54, 206, TINTA, 800, 52, 972, SERIF);
  txt(ctx, sub, 54, 250, SUAVE, 500, 27, 972);
  faixas(ctx, 54, 272);
  rodape(ctx, r, posicao);
}

/** Capa: a pergunta, o numero principal e o periodo. Serve tambem como post de imagem unica. */
function capa(o: { orgao: string; pergunta: string; valor: string; rotulo: string; periodo: string; extras: [string, string][]; r: Rodape }): Lamina {
  return {
    nome: 'Capa',
    desenhar(ctx, im, posicao) {
      ctx.fillStyle = MATA;
      ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.globalAlpha = 0.08;
      const altura = 620;
      ctx.drawImage(im.cavaleiro, W - (im.cavaleiro.width / im.cavaleiro.height) * altura - 20, 560, (im.cavaleiro.width / im.cavaleiro.height) * altura, altura);
      ctx.restore();
      logo(ctx, im.logo, 54, 54, 66);
      txt(ctx, 'TRANSPARÊNCIA', W - 54, 82, '#FFFFFF', 700, 30, 460, SANS, 'right');
      txt(ctx, o.orgao, W - 54, 120, CLARO, 500, 25, 460, SANS, 'right');
      let fontePx = 76;
      let linhas: string[] = [];
      do {
        fonte(ctx, 800, fontePx, SERIF);
        linhas = quebrar(ctx, o.pergunta, 960, 9);
      } while (linhas.length > 3 && (fontePx -= 4) > 48);
      ctx.fillStyle = '#FFFFFF';
      linhas.forEach((l, i) => ctx.fillText(l, 54, 270 + i * fontePx * 1.14));
      let y = 270 + (linhas.length - 1) * fontePx * 1.14 + 44;
      faixas(ctx, 54, y, 320);
      y += 70;
      retArredondado(ctx, 54, y, W - 108, 280, 8);
      ctx.fillStyle = PAPEL;
      ctx.fill();
      txt(ctx, o.rotulo, 94, y + 62, VERMELHO_TEXTO, 700, 30, 890);
      txt(ctx, o.valor, 94, y + 180, MATA, 800, 112, 890, SERIF);
      txt(ctx, o.periodo, 94, y + 240, SUAVE, 500, 28, 890);
      y += 320;
      const larg = (W - 108 - (o.extras.length - 1) * 20) / Math.max(o.extras.length, 1);
      o.extras.forEach(([rotulo, valor], i) => {
        const x = 54 + i * (larg + 20);
        ctx.strokeStyle = 'rgba(255,255,255,0.4)';
        ctx.lineWidth = 2;
        retArredondado(ctx, x, y, larg, 120, 6);
        ctx.stroke();
        txt(ctx, rotulo, x + 22, y + 42, CLARO, 500, 22, larg - 44);
        txt(ctx, valor, x + 22, y + 92, '#FFFFFF', 800, 38, larg - 44, SERIF);
      });
      rodape(ctx, o.r, posicao, true);
    },
  };
}

/** Ultima lamina: onde conferir. */
function final(r: Rodape, nota: string): Lamina {
  return {
    nome: 'Onde conferir',
    desenhar(ctx, im, posicao) {
      ctx.fillStyle = MATA;
      ctx.fillRect(0, 0, W, H);
      const altura = 380;
      const larg = (im.cavaleiro.width / im.cavaleiro.height) * altura;
      ctx.drawImage(im.cavaleiro, (W - larg) / 2, 110, larg, altura);
      txt(ctx, 'Confira cada número', W / 2, 610, '#FFFFFF', 800, 68, 960, SERIF, 'center');
      ctx.fillStyle = VERMELHO;
      retArredondado(ctx, 90, 660, 900, 110, 8);
      ctx.fill();
      txt(ctx, SITE, W / 2, 730, '#FFFFFF', 800, 46, 840, SERIF, 'center');
      txt(ctx, 'Link na bio', W / 2, 820, CLARO, 500, 30, 600, SANS, 'center');
      paragrafo(ctx, nota, W / 2, 920, '#E4EFE6', 29, 860, 5, 400, 'center');
      logo(ctx, im.logo, (W - (im.logo.width / im.logo.height) * 62) / 2, 1105, 62);
      rodape(ctx, r, posicao, true);
    },
  };
}

/* ------------------------------- graficos --------------------------------- */

/** Rosca com legenda em tabela (nome, valor e percentual). */
function rosca(orgao: string, titulo: string, sub: string, fatias: Fatia[], r: Rodape, nota = ''): Lamina {
  const itens = fatias.filter((f) => f.valor > 0).sort((a, b) => b.valor - a.valor);
  const total = itens.reduce((s, f) => s + f.valor, 0);
  return {
    nome: titulo,
    desenhar(ctx, im, posicao) {
      pagina(ctx, im, orgao, titulo, sub, r, posicao);
      const raio = 215;
      const cx = W / 2;
      const cy = 560;
      let a = -Math.PI / 2;
      for (const f of itens) {
        const fim = a + (f.valor / total) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(cx, cy, raio, a, fim);
        ctx.arc(cx, cy, raio * 0.6, fim, a, true);
        ctx.closePath();
        ctx.fillStyle = f.cor;
        ctx.fill();
        ctx.strokeStyle = PAPEL;
        ctx.lineWidth = 3;
        ctx.stroke();
        a = fim;
      }
      txt(ctx, 'Total', cx, cy - 22, SUAVE, 500, 26, 220, SANS, 'center');
      txt(ctx, `R$ ${curto(total)}`, cx, cy + 34, MATA, 800, 48, 230, SERIF, 'center');
      const passo = Math.min(58, (nota ? 330 : 390) / Math.max(itens.length, 1));
      itens.forEach((f, i) => {
        const y = 815 + i * passo;
        ctx.fillStyle = f.cor;
        ctx.fillRect(54, y - 22, 26, 26);
        txt(ctx, f.label, 98, y, TINTA, 600, 26, 520);
        txt(ctx, brlInt(f.valor), 860, y, TINTA, 800, 28, 220, SERIF, 'right');
        txt(ctx, pct(f.valor, total), W - 54, y, SUAVE, 700, 24, 140, SANS, 'right');
      });
      if (nota) paragrafo(ctx, nota, 54, 1160, SUAVE, 22, 970, 2);
    },
  };
}

/** Colunas por periodo (meses ou bimestres), com o valor sobre cada barra. */
function colunas(orgao: string, titulo: string, sub: string, valores: { rotulo: string; valor: number; parcial?: boolean }[], r: Rodape, nota: string): Lamina {
  return {
    nome: titulo,
    desenhar(ctx, im, posicao) {
      pagina(ctx, im, orgao, titulo, sub, r, posicao);
      caixa(ctx, 54, 330, W - 108, 750);
      const max = Math.max(...valores.map((v) => v.valor), 1);
      const larg = (W - 160) / Math.max(valores.length, 1);
      const base = 1010;
      ctx.fillStyle = PEDRA;
      ctx.fillRect(80, base, W - 160, 3);
      valores.forEach((v, i) => {
        const h = v.valor > 0 ? Math.max(4, (v.valor / max) * 580) : 0;
        const x = 80 + i * larg + 6;
        ctx.fillStyle = v.parcial ? '#6FCB8B' : VERDE;
        ctx.fillRect(x, base - h, larg - 12, h);
        txt(ctx, v.rotulo, x + (larg - 12) / 2, base + 42, SUAVE, 700, 22, larg - 4, SANS, 'center');
        txt(ctx, v.valor > 0 ? curto(v.valor) : 'R$ 0', x + (larg - 12) / 2, base - h - 14, TINTA, 700, 22, larg + 6, SANS, 'center');
      });
      paragrafo(ctx, nota, 54, 1130, SUAVE, 23, 970, 3);
    },
  };
}

interface ItemTabela {
  nome: string;
  sub?: string;
  valor: string;
  subvalor?: string;
  /** 0 a 1: comprimento da barra */
  barra?: number;
  /** slug da foto */
  foto?: string;
}

/** Tabela com foto (opcional), valor alinhado e barra proporcional; pagina sozinha. */
function tabela(orgao: string, titulo: string, sub: string, itens: ItemTabela[], r: Rodape, o: { porLamina?: number; nota?: string; numerar?: boolean } = {}): Lamina[] {
  const porLamina = o.porLamina ?? 8;
  const grupos = partes(itens, porLamina);
  return grupos.map((grupo, g) => ({
    nome: grupos.length > 1 ? `${titulo} (${g + 1}/${grupos.length})` : titulo,
    desenhar(ctx, im, posicao) {
      pagina(ctx, im, orgao, titulo, sub, r, posicao);
      const areaFim = o.nota ? 1130 : 1200;
      const alt = Math.min(124, (areaFim - 320) / porLamina);
      grupo.forEach((it, i) => {
        const y = 320 + i * alt;
        caixa(ctx, 54, y, W - 108, alt - 10);
        const meio = y + (alt - 10) / 2;
        let x = 78;
        if (it.foto !== undefined) {
          const raio = Math.min(40, (alt - 26) / 2);
          fotoRosto(ctx, im.fotos.get(it.foto) ?? null, fotoDe(im, it.foto), x + raio, meio, raio, it.nome[0] ?? '?');
          x += raio * 2 + 18;
        } else if (o.numerar) {
          txt(ctx, `${g * porLamina + i + 1}.`, x, meio + 9, SUAVE, 700, 26, 60);
          x += 56;
        }
        const largNome = 690 - x;
        txt(ctx, it.nome, x, it.sub ? meio - 8 : meio + 3, TINTA, 800, 29, largNome, SERIF);
        if (it.sub) txt(ctx, it.sub, x, meio + 24, SUAVE, 500, 21, largNome);
        txt(ctx, it.valor, W - 78, it.subvalor ? meio - 6 : meio + 4, MATA, 800, 31, 300, SERIF, 'right');
        if (it.subvalor) txt(ctx, it.subvalor, W - 78, meio + 24, SUAVE, 500, 20, 300, SANS, 'right');
        if (it.barra !== undefined) {
          ctx.fillStyle = PEDRA;
          const yb = y + alt - (alt < 100 ? 19 : 24); /* linha baixa: a barra desce para nao cortar o texto */
          ctx.fillRect(x, yb, W - 78 - x, 6);
          ctx.fillStyle = VERDE;
          ctx.fillRect(x, yb, Math.max(it.barra > 0 ? 6 : 0, (W - 78 - x) * it.barra), 6);
        }
      });
      if (o.nota) paragrafo(ctx, o.nota, 54, 1164, SUAVE, 22, 970, 2);
    },
  }));
}

/* fotoRosto usa o caminho do arquivo para achar o enquadramento do rosto */
const caminhos = new WeakMap<ImagensT, Map<string, string>>();
export function registrarFotos(im: ImagensT, lista: { slug: string; foto: string }[]) {
  caminhos.set(im, new Map(lista.map((p) => [p.slug, p.foto])));
}
const fotoDe = (im: ImagensT, slug: string) => caminhos.get(im)?.get(slug) ?? null;

/** As tres etapas da despesa, cada uma explicada. */
function etapas(orgao: string, periodo: string, t: { empenhado: number; liquidado: number; pago: number }, r: Rodape): Lamina {
  return {
    nome: 'As três etapas do gasto',
    desenhar(ctx, im, posicao) {
      pagina(ctx, im, orgao, 'As três etapas do gasto', periodo, r, posicao);
      const linhas: [string, number, string][] = [
        ['Empenhado', t.empenhado, 'Valor reservado no orçamento para uma despesa. O dinheiro ainda não saiu.'],
        ['Liquidado', t.liquidado, 'Produto ou serviço entregue e conferido.'],
        ['Pago', t.pago, 'Dinheiro que efetivamente saiu do cofre.'],
      ];
      linhas.forEach(([nome, valor, explica], i) => {
        const y = 340 + i * 280;
        caixa(ctx, 54, y, W - 108, 250, i === 2);
        txt(ctx, `${i + 1}. ${nome}`, 94, y + 58, VERDE, 700, 30, 890);
        txt(ctx, brl(valor), 94, y + 142, i === 2 ? MATA : TINTA, 800, 72, 890, SERIF);
        paragrafo(ctx, explica, 94, y + 196, SUAVE, 25, 890, 2);
      });
    },
  };
}

interface Pessoa {
  slug: string;
  nome: string;
  funcao: string;
  caixas: [string, string][];
  salarioNota: string;
  meses?: number[];
  ate?: number;
  tituloMeses?: string;
  tituloLista: string;
  /** sem valor: a linha e' so data e texto */
  lista: { data: string; texto: string; valor?: number }[];
  semLista: string;
}

/** Uma lamina por autoridade: foto, cargo, valores, mes a mes e ultimos pagamentos. */
function pessoa(orgao: string, p: Pessoa, r: Rodape): Lamina {
  return {
    nome: p.nome,
    desenhar(ctx, im, posicao) {
      ctx.fillStyle = PAPEL;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = MATA;
      ctx.fillRect(0, 0, W, 300);
      fotoRosto(ctx, im.fotos.get(p.slug) ?? null, fotoDe(im, p.slug), 164, 150, 110, p.nome[0] ?? '?');
      logo(ctx, im.logo, 306, 34, 40);
      txt(ctx, `TRANSPARÊNCIA · ${orgao.toUpperCase()}`, W - 54, 62, CLARO, 700, 20, 500, SANS, 'right');
      txt(ctx, p.nome, 306, 166, '#FFFFFF', 800, 58, W - 360, SERIF);
      txt(ctx, p.funcao, 306, 214, CLARO, 500, 28, W - 360);
      faixas(ctx, 306, 238, 180);

      const larg = (W - 108 - 20) / 2;
      p.caixas.slice(0, 4).forEach(([rotulo, valor], i) => {
        const x = 54 + (i % 2) * (larg + 20);
        const y = 324 + Math.floor(i / 2) * 132;
        caixa(ctx, x, y, larg, 118, i === 0);
        txt(ctx, rotulo, x + 22, y + 38, SUAVE, 700, 21, larg - 44);
        txt(ctx, valor, x + 22, y + 94, i === 0 ? MATA : TINTA, 800, 44, larg - 44, SERIF);
      });
      let y = 324 + Math.ceil(Math.min(p.caixas.length, 4) / 2) * 132;
      y = paragrafo(ctx, p.salarioNota, 54, y + 22, SUAVE, 20, 970, 2) + 14;

      if (p.meses) {
        txt(ctx, p.tituloMeses ?? 'Diárias mês a mês', 54, y + 24, TINTA, 800, 30, 600, SERIF);
        const n = p.ate ?? 12;
        const col = (W - 108) / n;
        const max = Math.max(...p.meses, 1);
        const base = y + 190;
        for (let i = 0; i < n; i++) {
          const v = p.meses[i] ?? 0;
          const h = v > 0 ? Math.max(4, (v / max) * 100) : 0;
          const x = 54 + i * col + 5;
          ctx.fillStyle = VERDE;
          ctx.fillRect(x, base - h, col - 10, h);
          ctx.fillStyle = PEDRA;
          ctx.fillRect(x, base, col - 10, 2);
          txt(ctx, MESES[i]!.toUpperCase(), x + (col - 10) / 2, base + 28, SUAVE, 600, 18, col, SANS, 'center');
          txt(ctx, v > 0 ? curto(v) : '0', x + (col - 10) / 2, base - h - 8, TINTA, 700, 17, col + 4, SANS, 'center');
        }
        y = base + 52;
      }

      txt(ctx, p.tituloLista, 54, y + 30, TINTA, 800, 30, 970, SERIF);
      y += 48;
      const cabem = Math.max(0, Math.floor((H - PE - 16 - y) / 46));
      if (p.lista.length === 0) txt(ctx, p.semLista, 54, y + 30, SUAVE, 500, 25, 970);
      p.lista.slice(0, cabem).forEach((l, i) => {
        const ly = y + i * 46;
        if (i % 2 === 0) {
          ctx.fillStyle = '#EFEBE1';
          ctx.fillRect(54, ly, W - 108, 44);
        }
        txt(ctx, dataBr(l.data), 70, ly + 30, SUAVE, 600, 22, 150);
        txt(ctx, l.texto, 232, ly + 30, TINTA, 500, 22, l.valor === undefined ? W - 302 : 560);
        if (l.valor !== undefined) txt(ctx, brl(l.valor), W - 70, ly + 30, TINTA, 800, 24, 220, SERIF, 'right');
      });
      rodape(ctx, r, posicao);
    },
  };
}

/* -------------------------------------------------------------------------- */
/* Pautas                                                                      */
/* -------------------------------------------------------------------------- */

/** Folha com bruto ou liquido zerado/negativo ainda nao foi fechada pelo orgao. */
const folhaValida = (f: Salario) => f.bruto > 0 && f.liquido > 0;

/*
 * A lista de vereadores e secretarios (nomes, cargos e fotos) e' a do mandato atual.
 * Em anos anteriores ela atribuiria cargos a quem nao os ocupava: essas pautas somem.
 */
const INICIO_DO_MANDATO = 2025;

const NOTA_GERAL = 'Gasto público não é, por si só, irregularidade. Encontrou um erro? Escreva para a redação.';
const NOTA_LICITACAO = 'Situação lida no detalhe de cada empenho. Não informar licitação ou contrato não indica irregularidade: a lei dispensa a disputa em alguns casos.';

function legendaDe(titulo: string, frase: string, r: Rodape): string {
  return [titulo, frase, `${r.fonte} · ${r.quando}.`, `Confira o detalhamento em ${SITE} (link na bio).`, NOTA_GERAL, '#ONioaquense #Nioaque #Transparencia'].join('\n\n');
}

const mesParcial = (ano: number, ultimo: number, atualizadoEm: string) => {
  const d = new Date(atualizadoEm);
  return d.getFullYear() === ano && d.getMonth() === ultimo;
};

/** Sem a tabela de pagamentos do portal a lamina nao existe: dividir por data do empenho daria meses errados. */
function mesAMes(orgao: string, d: { ano: number; pagoMensal: PagoMensal | null }, r: Rodape): Lamina[] {
  const m = d.pagoMensal;
  if (!m) return [];
  const parcial = mesParcial(d.ano, m.ultimoMes, m.atualizadoEm);
  return [
    colunas(
      orgao,
      'Pago mês a mês',
      m.ultimoMes === 0 ? `janeiro de ${d.ano}` : `janeiro a ${MESES_LONGOS[m.ultimoMes]} de ${d.ano}`,
      m.porMes.slice(0, m.ultimoMes + 1).map((valor, i) => ({ rotulo: MESES[i]!.toUpperCase(), valor, parcial: parcial && i === m.ultimoMes })),
      { fonte: r.fonte, quando: `pela data do pagamento · lido em ${diaDe(m.atualizadoEm)}` },
      parcial ? `Atenção: ${MESES_LONGOS[m.ultimoMes]} ainda estava em andamento na data da leitura (barra clara).` : 'Valores pagos em cada mês, conforme o portal oficial.',
    ),
  ];
}

/** Rodape das laminas com o total do ano: o periodo e' o do total. */
const rTotal = (r: Rodape, d: { periodo: string; periodoTotal?: string }): Rodape => ({ ...r, quando: r.quando.replace(d.periodo, d.periodoTotal ?? d.periodo) });

const ranking = (linhas: Linha[], unidade: [string, string]): ItemTabela[] => {
  const max = Math.max(...linhas.map((l) => l.valor), 1);
  return linhas.map((l) => ({
    nome: l.nome,
    sub: [l.oque, l.qtd !== undefined ? plural(l.qtd, ...unidade) : ''].filter(Boolean).join(' · '),
    valor: brlInt(l.valor),
    barra: l.valor / max,
  }));
};

const NOTA_PRODUCAO = 'Conta o que o portal da Câmara registra no campo Autor; proposição assinada por mais de um vereador conta para cada um. Pareceres não entram. Quantidade não mede qualidade.';

function pautaProducao(d: DadosCamara, prod: NonNullable<DadosCamara['producao']>): Pauta {
  const orgao = 'Câmara de Nioaque';
  // com correcoes, o texto-base encurta para caber na lamina final
  const nota = prod.nota ? `Conta o campo Autor do portal; coautoria vale para cada um. Sem pareceres. ${prod.nota} Quantidade não mede qualidade.` : NOTA_PRODUCAO;
  const ultimo = Number(prod.ultimaData.slice(5, 7)) - 1;
  const periodo = `proposições registradas de janeiro até ${dataBr(prod.ultimaData)}`;
  const r: Rodape = { fonte: `Fonte: portal da Câmara Municipal de Nioaque (proposições${prod.nota ? ' e notícias' : ''})`, quando: `${d.ano} · atualizado em ${diaDe(prod.atualizadoEm)}` };
  const pessoas = prod.vereadores
    .flatMap((p) => {
      const v = d.vereadores.find((x) => x.slug === p.slug);
      return v ? [{ ...p, nome: v.nome, cargo: v.cargo, partido: v.partido }] : [];
    })
    .sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome, 'pt-BR'));
  const quadro = (titulo: string, campo: 'total' | 'leis', sub: string, detalhe: (p: (typeof pessoas)[number]) => string | undefined, nota: string) => {
    const lista = [...pessoas].sort((a, b) => b[campo] - a[campo] || a.nome.localeCompare(b.nome, 'pt-BR'));
    const max = Math.max(...lista.map((p) => p[campo]), 1);
    return tabela(orgao, titulo, sub, lista.map((p) => ({ nome: p.nome, sub: `${p.cargo} · ${p.partido}`, valor: num(p[campo]), subvalor: detalhe(p), barra: p[campo] / max, foto: p.slug })), r, { porLamina: 9, nota });
  };
  return {
    id: 'camara-producao',
    nome: 'Produtividade de cada vereador',
    periodo,
    atualizadoEm: prod.atualizadoEm,
    laminas: [
      capa({ orgao, pergunta: `O que cada vereador de Nioaque apresentou em ${d.ano}?`, rotulo: 'Proposições assinadas por vereadores', valor: num(prod.total), periodo: `Registradas até ${dataBr(prod.ultimaData)}`, extras: [['Leis e decretos', num(prod.leis)], ['Requerimentos sem ementa', num(prod.semEmenta)]], r }),
      ...quadro('Produção por vereador', 'total', periodo, (p) => plural(p.aprovadas, 'aprovada', 'aprovadas'), 'Total de proposições de autoria. Pareceres não entram.'),
      ...quadro('Projetos de lei e decretos', 'leis', periodo, () => undefined, 'Projetos de lei, lei complementar, decreto legislativo, resolução e emendas.'),
      ...pessoas.map((p) =>
        pessoa(orgao, {
          slug: p.slug,
          nome: p.nome,
          funcao: `${p.cargo} · ${p.partido}`,
          caixas: [[`Proposições em ${d.ano}`, num(p.total)], ['Constam como aprovadas', num(p.aprovadas)], ['Leis e decretos', num(p.leis)], ['Requerimentos sem ementa', num(p.semEmenta)]],
          salarioNota: 'Situação conforme o portal da Câmara. Sem ementa: o portal não publica o assunto do requerimento.',
          meses: p.porMes,
          ate: ultimo + 1,
          tituloMeses: 'Proposições mês a mês',
          tituloLista: 'Registros mais recentes',
          lista: p.lista,
          semLista: 'Nenhuma proposição de autoria registrada neste período.',
        }, r),
      ),
      final(r, nota),
    ],
    legenda: legendaDe(`O que cada vereador de Nioaque apresentou em ${d.ano}?`, `${num(prod.total)} proposições assinadas por vereadores, registradas até ${dataBr(prod.ultimaData)}. ${nota}`, r).replace('Gasto público não é, por si só, irregularidade. ', ''),
  };
}

export function pautasCamara(d: DadosCamara): Pauta[] {
  const orgao = 'Câmara de Nioaque';
  const r: Rodape = { fonte: 'Fonte: Portal da Transparência da Câmara de Nioaque', quando: `${d.periodo} · atualizado em ${diaDe(d.atualizadoEm)}` };
  const pautas: Pauta[] = [];

  /* 1. diarias de cada vereador */
  const ordem = [...d.vereadores].sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome, 'pt-BR'));
  const totalVer = d.diarias.vereadoresTotal;
  const qtdVer = d.vereadores.reduce((s, v) => s + v.quantidade, 0);
  const maxVer = Math.max(...ordem.map((v) => v.total), 1);
  const refFolha = d.folha?.ref ?? '';
  const rFolha: Rodape = d.folha ? { fonte: r.fonte, quando: `folha de ${refFolha} · atualizada em ${diaDe(d.folha.atualizadoEm)}` } : r;
  if (d.ano >= INICIO_DO_MANDATO) pautas.push({
    id: 'camara-vereadores',
    nome: 'Diárias de cada vereador',
    laminas: [
      capa({ orgao, pergunta: 'Quanto cada vereador recebeu em diárias?', rotulo: `Pago em diárias aos ${d.vereadores.length} vereadores`, valor: brl(totalVer), periodo: d.periodo, extras: [['Diárias pagas', num(qtdVer)], ['Diárias da equipe', brlInt(d.diarias.equipeTotal)]], r }),
      ...tabela(orgao, 'Diárias por vereador', `${d.periodo} · do maior para o menor valor`, ordem.map((v) => ({ nome: v.nome, sub: `${v.cargo} · ${v.partido} · ${plural(v.quantidade, 'diária', 'diárias')}`, valor: brl(v.total), barra: v.total / maxVer, foto: v.slug })), r, { porLamina: 9 }),
      ...ordem.map((v) =>
        pessoa(orgao, {
          slug: v.slug,
          nome: v.nome,
          funcao: `${v.cargo} · ${v.partido}`,
          caixas: [
            [`Diárias em ${d.ano}`, brl(v.total)],
            ['Quantidade', `${num(v.quantidade)}${v.dias > 0 ? ` (${plural(v.dias, 'dia', 'dias')})` : ''}`],
            ...(v.subsidio && folhaValida(v.subsidio)
              ? ([['Salário bruto no mês', brl(v.subsidio.bruto)], ['Salário líquido no mês', brl(v.subsidio.liquido)]] as [string, string][])
              : []),
          ],
          salarioNota: v.subsidio && folhaValida(v.subsidio) ? `Salário: folha de ${refFolha}. Líquido é o valor após os descontos. Diárias: ${d.periodo}.` : `Salário não localizado na folha carregada. Diárias: ${d.periodo}.`,
          meses: v.porMes,
          ate: d.ultimoMes + 1,
          tituloLista: 'Diárias mais recentes',
          lista: v.lista.map((l) => ({ data: l.data, texto: `${l.destino}${l.dias > 1 ? ` · ${l.dias} dias` : ''}`, valor: l.valor })),
          semLista: 'Nenhuma diária registrada neste período.',
        }, r),
      ),
      final(r, 'Diária é o valor pago para cobrir hospedagem e alimentação em viagem a serviço. ' + NOTA_GERAL),
    ],
    legenda: legendaDe('Quanto cada vereador de Nioaque recebeu em diárias?', `${brl(totalVer)} em ${plural(qtdVer, 'diária', 'diárias')} pagas aos vereadores, ${d.periodo}. Arraste e veja um por um.`, r),
  });

  /* 2. producao legislativa de cada vereador */
  const prod = d.producao;
  if (prod && d.ano >= INICIO_DO_MANDATO) pautas.push(pautaProducao(d, prod));

  /* 3. salarios (so vereadores nominalmente; os demais por vinculo) */
  const comSalario = d.vereadores.filter((v) => v.subsidio && folhaValida(v.subsidio));
  if (d.folha && comSalario.length) {
    const bruto = comSalario.reduce((s, v) => s + v.subsidio!.bruto, 0);
    const liquido = comSalario.reduce((s, v) => s + v.subsidio!.liquido, 0);
    const maxB = Math.max(...comSalario.map((v) => v.subsidio!.bruto), 1);
    pautas.push({
      id: 'camara-salarios',
      nome: 'Salários na Câmara',
      periodo: `folha de ${refFolha}`,
      atualizadoEm: d.folha.atualizadoEm,
      laminas: [
        capa({ orgao, pergunta: 'Quanto ganham os vereadores?', rotulo: `Soma dos salários brutos de ${comSalario.length} vereadores no mês`, valor: brl(bruto), periodo: `Folha de ${refFolha}`, extras: [['Soma líquida', brl(liquido)], ['Vereadores na folha', num(comSalario.length)]], r: rFolha }),
        ...tabela(orgao, 'Salário de cada vereador', `Folha de ${refFolha}`, comSalario.map((v) => ({ nome: v.nome, sub: `${v.cargo} · ${v.partido}`, valor: brl(v.subsidio!.bruto), subvalor: `líquido ${brl(v.subsidio!.liquido)}`, barra: v.subsidio!.bruto / maxB, foto: v.slug })), rFolha, { porLamina: 9 }),
        ...tabela(orgao, 'Quadro de pessoal', `Folha de ${refFolha} · soma por tipo de vínculo`, d.folha.quadro.map((q) => ({ nome: q.tipo, sub: plural(q.qtd, 'pessoa', 'pessoas'), valor: brl(q.bruto), subvalor: `líquido ${brl(q.liquido)}`, barra: q.bruto / Math.max(...d.folha!.quadro.map((x) => x.bruto), 1) })), rFolha, { porLamina: 7, nota: 'Valores brutos do mês. Servidores aparecem somados por vínculo, sem nomes.' }),
        final(rFolha, 'Salário bruto é o valor antes dos descontos; líquido é o que a pessoa recebe. ' + NOTA_GERAL),
      ],
      legenda: legendaDe('Quanto ganham os vereadores de Nioaque?', `Folha de ${refFolha}: os salários brutos de ${comSalario.length} vereadores somam ${brl(bruto)}.`, rFolha),
    });
  }

  /* 4. resumo geral */
  pautas.push({
    id: 'camara-resumo',
    nome: 'Quanto a Câmara gastou',
    periodo: `despesas de ${d.periodoTotal ?? d.periodo}`,
    laminas: [
      capa({ orgao, pergunta: 'Quanto a Câmara de Nioaque pagou este ano?', rotulo: 'Total pago', valor: brl(d.total.pago), periodo: d.periodoTotal ?? d.periodo, extras: [['Empenhado', `R$ ${curto(d.total.empenhado)}`], ['Liquidado', `R$ ${curto(d.total.liquidado)}`]], r: rTotal(r, d) }),
      etapas(orgao, d.periodoTotal ?? d.periodo, d.total, rTotal(r, d)),
      rosca(orgao, 'Para onde foi o dinheiro', `Valores pagos · ${d.periodo}`, d.categorias, r),
      ...mesAMes(orgao, d, r),
      final(r, NOTA_GERAL),
    ],
    legenda: legendaDe('Quanto a Câmara de Nioaque pagou?', `${brl(d.total.pago)} pagos, ${d.periodoTotal ?? d.periodo}.`, rTotal(r, d)),
  });

  /* 5. contratos, fornecedores e licitacoes */
  const contratos = d.instar?.contratos ?? [];
  const licitacoes = d.instar?.licitacoes ?? [];
  const lic = d.licitacao;
  if (d.fornecedores.length || contratos.length || licitacoes.length) {
    const aEmpresas = lic ? lic.com + lic.sem + lic.semDetalhe : null;
    const rInstar: Rodape = d.instar ? { fonte: 'Fonte: dados abertos do portal da Câmara de Nioaque', quando: `${d.ano} · atualizado em ${diaDe(d.instar.atualizadoEm)}` } : r;
    pautas.push({
      id: 'camara-contratos',
      nome: 'Contratos, fornecedores e licitações',
      laminas: [
        capa({ orgao, pergunta: 'Quem a Câmara contrata e quanto paga?', rotulo: aEmpresas !== null ? 'Pago a empresas' : 'Contratos publicados', valor: aEmpresas !== null ? brl(aEmpresas) : num(contratos.length), periodo: d.periodo, extras: [['Contratos publicados', num(contratos.length)], ['Licitações publicadas', num(licitacoes.length)]], r }),
        ...tabela(orgao, 'Empresas que mais receberam', d.periodo, ranking(d.fornecedores.slice(0, 8), ['pagamento', 'pagamentos']), r, { numerar: true }),
        ...(lic && lic.com + lic.sem > 0
          ? [rosca(orgao, 'Pagamentos e licitação', d.periodo, [{ label: 'Com licitação ou contrato informado', cor: VERDE, valor: lic.com }, { label: 'Sem licitação ou contrato informado', cor: '#D97706', valor: lic.sem }, { label: 'Detalhe ainda não lido', cor: '#8A8F8A', valor: lic.semDetalhe }], r, NOTA_LICITACAO)]
          : []),
        ...tabela(orgao, 'Contratos publicados', `Publicados na consulta de ${d.ano} · mais recentes primeiro`, contratos.map((c) => ({ nome: c.nome ?? 'Contratado não informado', sub: [c.numero !== null ? `Contrato ${c.numero}` : c.tipo, c.assinatura ? `assinado em ${dataBr(c.assinatura)}` : '', c.fim ? `vigência até ${dataBr(c.fim)}` : '', c.situacao].filter(Boolean).join(' · '), valor: c.valor !== null ? brl(c.valor) : 'não informado' })), rInstar, { porLamina: 8 }),
        ...tabela(orgao, 'Licitações publicadas', `${d.ano}`, licitacoes.map((l) => ({ nome: l.titulo, sub: [l.modalidade, l.realizacao ? `sessão em ${dataBr(l.realizacao)}` : l.postagem ? `publicada em ${dataBr(l.postagem)}` : '', l.situacao].filter(Boolean).join(' · '), valor: l.valorHomologado ?? 'não informado', subvalor: 'valor homologado' })), rInstar, { porLamina: 7 }),
        final(r, NOTA_LICITACAO),
      ],
      legenda: legendaDe('Quem a Câmara de Nioaque contrata?', `Fornecedores, contratos e licitações, ${d.periodo}.`, r),
    });
  }
  return pautas;
}

export function pautasPrefeitura(d: DadosPrefeitura): Pauta[] {
  const orgao = 'Prefeitura de Nioaque';
  const r: Rodape = { fonte: 'Fonte: Portal da Transparência da Prefeitura de Nioaque', quando: `${d.periodo} · atualizado em ${diaDe(d.atualizadoEm)}` };
  const pautas: Pauta[] = [];

  pautas.push({
    id: 'prefeitura-resumo',
    nome: 'Quanto a Prefeitura gastou',
    periodo: `despesas de ${d.periodoTotal ?? d.periodo}`,
    laminas: [
      capa({ orgao, pergunta: 'Quanto a Prefeitura de Nioaque pagou este ano?', rotulo: 'Total pago', valor: brl(d.totais.pago), periodo: d.periodoTotal ?? d.periodo, extras: [['Empenhado', `R$ ${curto(d.totais.empenhado)}`], ['Liquidado', `R$ ${curto(d.totais.liquidado)}`], ['Despesas', num(d.totais.qtd)]], r: rTotal(r, d) }),
      etapas(orgao, d.periodoTotal ?? d.periodo, d.totais, rTotal(r, d)),
      rosca(orgao, 'Para onde foi o dinheiro', `Valores pagos · ${d.periodo}`, d.categorias, r),
      ...mesAMes(orgao, d, r),
      ...tabela(orgao, 'Gasto por secretaria', `Valores pagos · ${d.periodo}`, ranking(d.secretarias.slice(0, 8), ['despesa', 'despesas']), r, { numerar: true }),
      ...tabela(orgao, 'Gasto por área', `Valores pagos · ${d.periodo}`, ranking(d.areas.slice(0, 8), ['despesa', 'despesas']), r, { numerar: true }),
      final(r, NOTA_GERAL),
    ],
    legenda: legendaDe('Quanto a Prefeitura de Nioaque pagou?', `${brl(d.totais.pago)} pagos, ${d.periodoTotal ?? d.periodo}.`, rTotal(r, d)),
  });

  if (d.escalao.length && d.ano >= INICIO_DO_MANDATO) {
    const escalao = d.escalao
      .map((a) => ({ ...a, folha: a.folha && folhaValida(a.folha) ? a.folha : null, lista: [...a.lista].sort((x, y) => y.d.localeCompare(x.d)) }))
      .sort((a, b) => b.total - a.total);
    const comFolha = escalao.filter((a) => a.folha);
    const temFolha = comFolha.length > 0;
    const bruto = comFolha.reduce((s, a) => s + a.folha!.bruto, 0);
    const reembolsos = escalao.reduce((s, a) => s + a.total, 0);
    const maxT = Math.max(...escalao.map((a) => a.total), 1);
    const nota = temFolha ? `Salário: folha de ${d.refFolha}. Diárias e reembolsos: ${d.periodo}.` : `Diárias e reembolsos: ${d.periodo}. Salários fora desta arte: folha ainda sem valores na fonte.`;
    const pergunta = temFolha ? 'Quanto recebem o prefeito, o vice e os secretários?' : 'Quanto o prefeito, o vice e os secretários receberam em diárias e reembolsos?';
    pautas.push({
      id: 'prefeitura-escalao',
      periodo: temFolha ? `folha de ${d.refFolha} · diárias e reembolsos de ${d.periodo}` : `diárias e reembolsos de ${d.periodo}`,
      nome: temFolha ? 'Prefeito, vice e secretários' : 'Diárias do prefeito, vice e secretários',
      laminas: [
        capa({ orgao, pergunta, rotulo: temFolha ? `Soma dos salários brutos de ${comFolha.length} autoridades no mês` : 'Diárias e reembolsos pagos no ano', valor: brl(temFolha ? bruto : reembolsos), periodo: temFolha ? `Folha de ${d.refFolha}` : d.periodo, extras: temFolha ? [['Diárias e reembolsos no ano', brl(reembolsos)], ['Autoridades', num(escalao.length)]] : [['Pagamentos', num(escalao.reduce((s, a) => s + a.qtd, 0))], ['Autoridades', num(escalao.length)]], r }),
        ...tabela(orgao, 'Primeiro escalão', `Diárias e reembolsos · ${d.periodo}`, escalao.map((a) => ({ nome: a.nome, sub: a.cargoCurto, valor: brl(a.total), subvalor: a.folha ? `salário bruto ${brl(a.folha.bruto)}` : plural(a.qtd, 'pagamento', 'pagamentos'), barra: a.total / maxT, foto: a.slug })), r, { porLamina: 5 }),
        ...escalao.map((a) =>
          pessoa(orgao, {
            slug: a.slug,
            nome: a.nome,
            funcao: a.cargoCurto,
            caixas: [
              [`Diárias e reembolsos em ${d.ano}`, brl(a.total)],
              ['Pagamentos', num(a.qtd)],
              ...(a.folha ? ([['Salário bruto no mês', brl(a.folha.bruto)], ['Salário líquido no mês', brl(a.folha.liquido)]] as [string, string][]) : []),
            ],
            salarioNota: a.folha ? nota : `Diárias e reembolsos: ${d.periodo}. Salário não disponível na folha carregada.`,
            tituloLista: 'Pagamentos mais recentes em nome da pessoa',
            lista: a.lista.map((l) => ({ data: l.d, texto: `${l.tipo} · ${l.secretaria}`, valor: l.valor })),
            semLista: `Nenhuma diária ou reembolso em ${d.ano}.`,
          }, r),
        ),
        final(r, (temFolha ? 'Salário bruto é o valor antes dos descontos; líquido é o que a pessoa recebe. ' : 'Diária é o valor pago para cobrir hospedagem e alimentação em viagem a serviço. ') + NOTA_GERAL),
      ],
      legenda: legendaDe(pergunta, `Um por um, lâmina por lâmina. ${nota}`, r),
    });
  }

  if (d.empresas.length || d.semLic.length) {
    const base = d.licitacao.com + d.licitacao.sem;
    const foraDaConta = d.licSemDetalhe > 0 ? ` Fora da conta: ${brl(d.licSemDetalhe)} em despesas sem detalhe no portal.` : '';
    pautas.push({
      id: 'prefeitura-fornecedores',
      nome: 'Fornecedores e licitações',
      laminas: [
        capa({ orgao, pergunta: 'Quem mais recebe da Prefeitura?', rotulo: d.empresas[0] ? `Maior fornecedor: ${d.empresas[0].nome}` : 'Pago sem licitação informada', valor: brl(d.empresas[0]?.valor ?? d.licitacao.sem), periodo: d.periodo, extras: base > 0 ? [['Com licitação informada', pct(d.licitacao.com, base)], ['Sem licitação informada', pct(d.licitacao.sem, base)]] : [], r }),
        ...tabela(orgao, 'Quem mais recebeu', `Empresas e entidades com CNPJ · ${d.periodo}`, ranking(d.empresas.slice(0, 8), ['pagamento', 'pagamentos']), r, { numerar: true }),
        ...(base > 0
          ? [rosca(orgao, 'Pagamentos e licitação', `${d.periodo} · sem folha e encargos`, [{ label: 'Com licitação ou contrato informado', cor: VERDE, valor: d.licitacao.com }, { label: 'Sem licitação ou contrato informado', cor: '#D97706', valor: d.licitacao.sem }], r, NOTA_LICITACAO + foraDaConta)]
          : []),
        ...tabela(orgao, 'Sem licitação informada', `Empresas e entidades com CNPJ · ${d.periodo}`, ranking(d.semLic.slice(0, 8), ['pagamento', 'pagamentos']), r, { numerar: true, nota: 'Sem licitação ou contrato no detalhe do empenho. Isso não indica irregularidade.' }),
        final(r, NOTA_LICITACAO),
      ],
      legenda: legendaDe('Quem mais recebe da Prefeitura de Nioaque?', `Quem mais recebeu e a situação de licitação informada, ${d.periodo}.`, r),
    });
  }

  const rc = d.receitas;
  if (rc) {
    const ate = MESES_LONGOS[Math.min(11, rc.bimestre * 2 - 1)]!;
    const periodo = `janeiro a ${ate} de ${rc.ano}`;
    const rr: Rodape = { fonte: 'Fonte: Tesouro Nacional (SICONFI), declarado pela Prefeitura', quando: `${periodo} · atualizado em ${diaDe(d.atualizadoEm)}` };
    pautas.push({
      id: 'prefeitura-receitas',
      periodo: `receitas de ${periodo}`,
      nome: 'De onde vem o dinheiro',
      laminas: [
        capa({ orgao, pergunta: 'De onde vem o dinheiro da Prefeitura?', rotulo: 'Arrecadado', valor: brl(rc.arrecadado), periodo, extras: [['Previsto no ano', `R$ ${curto(rc.previsao)}`], ['Do previsto', pct(rc.arrecadado, rc.previsao)]], r: rr }),
        rosca(orgao, 'Origem das receitas', periodo, rc.grupos.map((g) => ({ label: g.nome, cor: g.cor, valor: g.arrecadado })), rr, 'Valores líquidos do FUNDEB.'),
        colunas(orgao, 'Arrecadação a cada dois meses', periodo, rc.porBimestre.map((valor, i) => ({ rotulo: `${MESES[i * 2]!.toUpperCase()}-${MESES[i * 2 + 1]!.toUpperCase()}`, valor })), rr, 'Cada coluna soma dois meses, como a Prefeitura informa ao Tesouro.'),
        ...(rc.anoFontes && rc.fontes.length
          ? tabela(orgao, `Principais fontes em ${rc.anoFontes}`, 'Ano fechado · receita bruta', rc.fontes.slice(0, 8).map((f) => ({ nome: f.nome, valor: brlInt(f.valor), subvalor: pct(f.valor, rc.totalFontes), barra: f.valor / Math.max(...rc.fontes.map((x) => x.valor), 1) })), { fonte: rr.fonte, quando: `ano de ${rc.anoFontes} · atualizado em ${diaDe(d.atualizadoEm)}` }, { numerar: true })
          : []),
        final(rr, 'Receita é o dinheiro que entra: repasses da União e do Estado e impostos do município. Encontrou um erro? Escreva para a redação.'),
      ],
      legenda: legendaDe('De onde vem o dinheiro da Prefeitura de Nioaque?', `${brl(rc.arrecadado)} arrecadados, ${periodo}.`, rr),
    });
  }
  return pautas;
}

export function pautasDe(orgao: Orgao, d: DadosCamara | DadosPrefeitura): Pauta[] {
  return orgao === 'camara' ? pautasCamara(d as DadosCamara) : pautasPrefeitura(d as DadosPrefeitura);
}

export function desenharLamina(canvas: HTMLCanvasElement, pauta: Pauta, i: number, im: ImagensT) {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.textBaseline = 'alphabetic';
  pauta.laminas[i]!.desenhar(ctx, im, `${i + 1}/${pauta.laminas.length}`);
}
