/**
 * motor.ts
 * -----------------------------------------------------------------------------
 * Modelos de Instagram do O Nioaquense (post, carrossel, story e Reels),
 * desenhados em canvas. O mesmo arquivo atende o painel (/admin/redes) e o
 * programa de PC (scripts/redes.mjs): o que se ve em um e' o que sai no outro.
 *
 * Regra do projeto: so entra texto e foto que vieram da materia publicada.
 */

export const W = 1080;

const COR = {
  papel: '#F7F5F0',
  branco: '#FFFFFF',
  pedra: '#E5E0D5',
  pedraEscura: '#C9C2B3',
  tinta: '#1B1F1C',
  suave: '#4A4F4A',
  muda: '#6B706A',
  mata: '#0D4722',
  verde: '#166A34',
  vermelho: '#D92323',
  vermelhoTexto: '#B01E1E',
  sobreVerde: '#CFE0D3',
} as const;

const SERIF = 'Bitter, Georgia, serif';
const SANS = 'Chivo, system-ui, sans-serif';
const SITE = 'onioaquense.com';
export const WHATSAPP = '(67) 99820-4667';
export const DURACAO_REELS = 30;

export interface Materia {
  titulo: string;
  resumo: string;
  /** "Direto ao Ponto" da materia (ou paragrafos reais, quando nao ha). */
  destaques: string[];
  /** Editoria e/ou cidade, ex.: "Saúde · Nioaque". */
  chapeu: string;
  foto: string | null;
  credito: string | null;
  fonte: string | null;
  slug: string;
}

export interface Imagens {
  logoBranca: CanvasImageSource & { width: number; height: number };
  logoVerde: CanvasImageSource & { width: number; height: number };
  cavaleiroBranco: CanvasImageSource & { width: number; height: number };
  cavaleiroVerde: CanvasImageSource & { width: number; height: number };
  foto: (CanvasImageSource & { width: number; height: number }) | null;
}

export type Formato = 'post' | 'carrossel' | 'story' | 'reels';

export interface Modelo {
  id: string;
  nome: string;
  formato: Formato;
  w: number;
  h: number;
}

export const MODELOS: Modelo[] = [
  { id: 'post-classico', nome: 'Post clássico (papel)', formato: 'post', w: W, h: 1350 },
  { id: 'post-verde', nome: 'Post foto grande (verde)', formato: 'post', w: W, h: 1350 },
  { id: 'post-plantao', nome: 'Post Plantão (vermelho)', formato: 'post', w: W, h: 1350 },
  { id: 'carrossel', nome: 'Carrossel', formato: 'carrossel', w: W, h: 1350 },
  { id: 'story-classico', nome: 'Story clássico (papel)', formato: 'story', w: W, h: 1920 },
  { id: 'story-verde', nome: 'Story verde', formato: 'story', w: W, h: 1920 },
  { id: 'story-plantao', nome: 'Story Plantão (vermelho)', formato: 'story', w: W, h: 1920 },
  { id: 'reels', nome: 'Reels animado (30 s)', formato: 'reels', w: W, h: 1920 },
];

type Ctx = CanvasRenderingContext2D;

interface Tema {
  fundo: string;
  titulo: string;
  texto: string;
  meta: string;
  chapeu: string;
  marca: string;
  barra: string;
  escuro: boolean;
}

const TEMAS: Record<'classico' | 'verde' | 'plantao', Tema> = {
  classico: { fundo: COR.papel, titulo: COR.tinta, texto: COR.suave, meta: COR.muda, chapeu: COR.vermelhoTexto, marca: COR.vermelho, barra: COR.mata, escuro: false },
  verde: { fundo: COR.mata, titulo: COR.branco, texto: '#E4EFE6', meta: COR.sobreVerde, chapeu: COR.branco, marca: COR.vermelho, barra: COR.mata, escuro: true },
  plantao: { fundo: '#B01E1E', titulo: COR.branco, texto: '#FDEBEB', meta: '#F6CFCF', chapeu: COR.branco, marca: COR.branco, barra: COR.mata, escuro: true },
};

/* -------------------------------------------------------------------------- */
/* Utilidades de desenho                                                      */
/* -------------------------------------------------------------------------- */

function fonte(ctx: Ctx, peso: number, px: number, familia = SANS) {
  ctx.font = `${peso} ${px}px ${familia}`;
}

function linhasDe(ctx: Ctx, texto: string, max: number): string[] {
  const linhas: string[] = [];
  let atual = '';
  /* quebra so em espaco comum: o espaco fixo mantem "R$ 660" junto */
  for (const p of texto.split(/[ \t\r\n]+/).filter(Boolean)) {
    const teste = atual ? `${atual} ${p}` : p;
    if (ctx.measureText(teste).width <= max || !atual) atual = teste;
    else {
      linhas.push(atual);
      atual = p;
    }
  }
  if (atual) linhas.push(atual);
  return linhas;
}

interface Bloco {
  linhas: string[];
  px: number;
  alturaLinha: number;
  altura: number;
  peso: number;
  familia: string;
}

/**
 * Escolhe o maior corpo em que o texto inteiro cabe em `maxLinhas`. No corpo
 * minimo, o texto e' cortado no fim de uma frase (ou com reticencias).
 */
function ajustarBloco(ctx: Ctx, texto: string, o: { peso: number; familia: string; de: number; ate: number; largura: number; maxLinhas: number; entrelinha: number }): Bloco {
  const limpo = texto.replace(/[ \t\r\n]+/g, ' ').replace(/R\$ (?=\d)/g, 'R$ ').trim();
  let px = o.de;
  let linhas: string[] = [];
  for (; px >= o.ate; px -= 2) {
    fonte(ctx, o.peso, px, o.familia);
    linhas = linhasDe(ctx, limpo, o.largura);
    if (linhas.length <= o.maxLinhas) break;
  }
  if (px < o.ate) px = o.ate;
  fonte(ctx, o.peso, px, o.familia);
  if (linhas.length > o.maxLinhas) {
    const frases = limpo.match(/[^.!?]+[.!?]+(\s|$)/g) ?? [];
    let curto = '';
    for (const f of frases) {
      if (linhasDe(ctx, curto + f, o.largura).length > o.maxLinhas) break;
      curto += f;
    }
    if (curto.length > 40) linhas = linhasDe(ctx, curto.trim(), o.largura);
    else {
      linhas = linhas.slice(0, o.maxLinhas);
      let ultima = linhas[o.maxLinhas - 1] ?? '';
      while (ultima && ctx.measureText(`${ultima}…`).width > o.largura) ultima = ultima.replace(/\s*\S+$/, '');
      linhas[o.maxLinhas - 1] = `${ultima.replace(/[,;:]$/, '')}…`;
    }
  }
  const alturaLinha = Math.round(px * o.entrelinha);
  return { linhas, px, alturaLinha, altura: linhas.length * alturaLinha, peso: o.peso, familia: o.familia };
}

/** Escreve o bloco a partir do topo `y`; devolve o y logo abaixo. */
function escrever(ctx: Ctx, b: Bloco, x: number, y: number, cor: string): number {
  ctx.fillStyle = cor;
  fonte(ctx, b.peso, b.px, b.familia);
  ctx.textBaseline = 'middle';
  b.linhas.forEach((l, i) => ctx.fillText(l, x, y + i * b.alturaLinha + b.alturaLinha / 2));
  ctx.textBaseline = 'alphabetic';
  return y + b.altura;
}

function texto(ctx: Ctx, t: string, x: number, y: number, cor: string, peso: number, px: number, alinhar: CanvasTextAlign = 'left', familia = SANS, larguraMax = 960) {
  let corpo = px;
  fonte(ctx, peso, corpo, familia);
  while (corpo > 16 && ctx.measureText(t).width > larguraMax) fonte(ctx, peso, --corpo, familia);
  ctx.fillStyle = cor;
  ctx.textAlign = alinhar;
  ctx.textBaseline = 'middle';
  ctx.fillText(t, x, y);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function logo(ctx: Ctx, img: Imagens['logoBranca'], cx: number, cy: number, altura: number, alinhar: 'centro' | 'esquerda' = 'centro') {
  const largura = (img.width / img.height) * altura;
  ctx.drawImage(img, alinhar === 'centro' ? cx - largura / 2 : cx, cy - altura / 2, largura, altura);
}

function cavaleiro(ctx: Ctx, img: Imagens['cavaleiroBranco'], x: number, y: number, altura: number, alfa: number) {
  ctx.save();
  ctx.globalAlpha = alfa;
  ctx.drawImage(img, x, y, (img.width / img.height) * altura, altura);
  ctx.restore();
}

/** Foto preenchendo o retangulo (corte levemente acima do centro). Sem foto: reserva com o cavaleiro. */
function foto(ctx: Ctx, im: Imagens, x: number, y: number, w: number, h: number, zoom = 1) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const f = im.foto;
  if (f) {
    const escala = Math.max(w / f.width, h / f.height) * zoom;
    const dw = f.width * escala;
    const dh = f.height * escala;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(f, x + (w - dw) / 2, y + (h - dh) * 0.35, dw, dh);
  } else {
    ctx.fillStyle = COR.pedra;
    ctx.fillRect(x, y, w, h);
    const alt = h * 0.7;
    const larg = (im.cavaleiroVerde.width / im.cavaleiroVerde.height) * alt;
    cavaleiro(ctx, im.cavaleiroVerde, x + (w - larg) / 2, y + (h - alt) / 2, alt, 0.35);
  }
  ctx.restore();
}

/** Credito da foto numa tarja no canto inferior esquerdo da imagem. */
function credito(ctx: Ctx, m: Materia, x: number, yBase: number, maxW: number) {
  if (!m.foto || !m.credito) return;
  fonte(ctx, 500, 20);
  let t = m.credito.replace(/\s+/g, ' ').trim();
  while (t.length > 8 && ctx.measureText(t).width > maxW - 28) t = `${t.slice(0, -2).trimEnd()}…`;
  const w = ctx.measureText(t).width + 28;
  ctx.fillStyle = 'rgba(27,31,28,0.78)';
  ctx.fillRect(x, yBase - 38, w, 38);
  texto(ctx, t, x + 14, yBase - 19, COR.branco, 500, 20, 'left', SANS, maxW);
}

/** Chapeu: bolinha e editoria em caixa alta. */
function chapeu(ctx: Ctx, t: Tema, rotulo: string, x: number, y: number, px = 28) {
  ctx.fillStyle = t.marca;
  ctx.beginPath();
  ctx.arc(x + 8, y, 8, 0, Math.PI * 2);
  ctx.fill();
  texto(ctx, rotulo.toUpperCase(), x + 30, y + 1, t.chapeu, 700, px, 'left', SANS, 880);
}

/** Filete A1 "Degraus": tres faixas de comprimento decrescente. */
function degraus(ctx: Ctx, x: number, y: number, escala = 1, larguras: [number, number, number] = [120, 72, 40]) {
  const alt = 8 * escala;
  const vao = 8 * escala;
  const [a, b, c] = larguras.map((v) => v * escala) as [number, number, number];
  ctx.fillStyle = COR.verde;
  ctx.fillRect(x, y, a, alt);
  ctx.fillStyle = COR.branco;
  ctx.fillRect(x + a + vao, y, b, alt);
  ctx.strokeStyle = COR.pedraEscura;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + a + vao, y, b, alt);
  ctx.fillStyle = COR.vermelho;
  ctx.fillRect(x + a + b + vao * 2, y, c, alt);
}

function filetDuplo(ctx: Ctx, y: number, x = 0, w = W) {
  ctx.fillStyle = COR.verde;
  ctx.fillRect(x, y, w, 6);
  ctx.fillStyle = COR.vermelho;
  ctx.fillRect(x, y + 10, w, 4);
}

function seta(ctx: Ctx, x: number, y: number, tam: number, cor: string) {
  ctx.strokeStyle = cor;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + tam, y);
  ctx.moveTo(x + tam - 14, y - 12);
  ctx.lineTo(x + tam, y);
  ctx.lineTo(x + tam - 14, y + 12);
  ctx.stroke();
}

/** Linha de fonte no pe das artes. */
const linhaFonte = (m: Materia) => (m.fonte ? `Fonte: ${m.fonte}` : '');

/* -------------------------------------------------------------------------- */
/* Post (4:5)                                                                 */
/* -------------------------------------------------------------------------- */

function postClassico(ctx: Ctx, m: Materia, im: Imagens) {
  const H = 1350;
  const t = TEMAS.classico;
  ctx.fillStyle = t.fundo;
  ctx.fillRect(0, 0, W, H);

  const titulo = ajustarBloco(ctx, m.titulo, { peso: 800, familia: SERIF, de: 66, ate: 46, largura: 960, maxLinhas: 4, entrelinha: 1.13 });
  const resumo = ajustarBloco(ctx, m.resumo, { peso: 400, familia: SANS, de: 32, ate: 26, largura: 960, maxLinhas: 3, entrelinha: 1.4 });
  const rodapeY = H - 100;
  const textoAltura = 44 + 40 + titulo.altura + (m.resumo ? 22 + resumo.altura : 0) + 34;
  const fotoY = 136;
  const fotoH = rodapeY - textoAltura - fotoY;

  ctx.fillStyle = COR.mata;
  ctx.fillRect(0, 0, W, 130);
  logo(ctx, im.logoBranca, W / 2, 65, 72);
  ctx.fillStyle = COR.vermelho;
  ctx.fillRect(0, 130, W, 6);
  foto(ctx, im, 0, fotoY, W, fotoH);
  credito(ctx, m, 0, fotoY + fotoH, 900);

  let y = fotoY + fotoH + 44;
  chapeu(ctx, t, m.chapeu, 60, y);
  y = escrever(ctx, titulo, 60, y + 36, t.titulo);
  if (m.resumo) escrever(ctx, resumo, 60, y + 22, t.texto);

  filetDuplo(ctx, rodapeY, 60, 960);
  texto(ctx, SITE, 60, rodapeY + 55, COR.mata, 800, 34, 'left', SERIF);
  texto(ctx, linhaFonte(m), W - 60, rodapeY + 56, t.meta, 500, 22, 'right', SANS, 520);
}

function postEscuro(ctx: Ctx, m: Materia, im: Imagens, variante: 'verde' | 'plantao') {
  const H = 1350;
  const t = TEMAS[variante];
  const plantao = variante === 'plantao';
  ctx.fillStyle = t.fundo;
  ctx.fillRect(0, 0, W, H);

  const titulo = ajustarBloco(ctx, m.titulo, { peso: 800, familia: SERIF, de: 74, ate: 50, largura: 960, maxLinhas: 4, entrelinha: 1.12 });
  const resumo = ajustarBloco(ctx, m.resumo, { peso: 400, familia: SANS, de: 30, ate: 26, largura: 960, maxLinhas: 3, entrelinha: 1.38 });
  const pe = 120;
  const blocoH = 56 + 40 + titulo.altura + (m.resumo ? 22 + resumo.altura : 0) + 30;
  const fotoH = H - pe - blocoH - (plantao ? 110 : 0);
  const fotoY = plantao ? 110 : 0;

  if (plantao) {
    texto(ctx, 'PLANTÃO', W / 2, 57, COR.branco, 800, 58, 'center', SERIF);
    ctx.fillStyle = COR.branco;
    ctx.fillRect(60, 52, 250, 6);
    ctx.fillRect(W - 310, 52, 250, 6);
  }
  foto(ctx, im, 0, fotoY, W, fotoH);
  credito(ctx, m, 0, fotoY + fotoH, 900);
  ctx.fillStyle = plantao ? COR.branco : COR.vermelho;
  ctx.fillRect(0, fotoY + fotoH, W, 8);

  let y = fotoY + fotoH + 56;
  chapeu(ctx, t, m.chapeu, 60, y);
  y = escrever(ctx, titulo, 60, y + 36, t.titulo);
  if (m.resumo) escrever(ctx, resumo, 60, y + 22, t.texto);

  ctx.fillStyle = plantao ? COR.mata : 'rgba(255,255,255,0.28)';
  ctx.fillRect(plantao ? 0 : 60, H - pe, plantao ? W : 960, plantao ? pe : 2);
  logo(ctx, im.logoBranca, 60, H - pe / 2, 52, 'esquerda');
  texto(ctx, SITE, W - 60, H - pe / 2 - (m.fonte ? 15 : 0), COR.branco, 800, 30, 'right', SERIF);
  if (m.fonte) texto(ctx, linhaFonte(m), W - 60, H - pe / 2 + 24, plantao ? COR.sobreVerde : t.meta, 500, 20, 'right', SANS, 440);
}

/* -------------------------------------------------------------------------- */
/* Carrossel                                                                  */
/* -------------------------------------------------------------------------- */

export function numeroDeSlides(m: Materia): number {
  return 1 + Math.min(m.destaques.length, 5) + 1;
}

function pontos(ctx: Ctx, atual: number, total: number, y: number, ativo: string, inativo: string) {
  const passo = 30;
  const x0 = W / 2 - ((total - 1) * passo) / 2;
  for (let i = 0; i < total; i++) {
    ctx.fillStyle = i === atual ? ativo : inativo;
    ctx.fillRect(x0 + i * passo - (i === atual ? 11 : 6), y - 6, i === atual ? 22 : 12, 12);
  }
}

function carrossel(ctx: Ctx, m: Materia, im: Imagens, slide: number) {
  const H = 1350;
  const total = numeroDeSlides(m);

  if (slide === 0) {
    const t = TEMAS.verde;
    ctx.fillStyle = t.fundo;
    ctx.fillRect(0, 0, W, H);
    const titulo = ajustarBloco(ctx, m.titulo, { peso: 800, familia: SERIF, de: 76, ate: 50, largura: 960, maxLinhas: 4, entrelinha: 1.12 });
    const fotoH = H - 130 - 40 - titulo.altura - 56 - 190;
    ctx.fillStyle = COR.mata;
    logo(ctx, im.logoBranca, W / 2, 65, 72);
    ctx.fillStyle = COR.vermelho;
    ctx.fillRect(0, 130, W, 6);
    foto(ctx, im, 0, 136, W, fotoH);
    credito(ctx, m, 0, 136 + fotoH, 900);
    const y = 136 + fotoH + 56;
    chapeu(ctx, t, m.chapeu, 60, y);
    escrever(ctx, titulo, 60, y + 36, t.titulo);
    ctx.fillStyle = COR.vermelho;
    ctx.fillRect(W - 500, H - 118, 440, 76);
    texto(ctx, 'Arraste para o lado', W - 472, H - 79, COR.branco, 700, 28, 'left', SANS, 300);
    seta(ctx, W - 138, H - 80, 50, COR.branco);
    texto(ctx, SITE, 60, H - 79, COR.branco, 800, 32, 'left', SERIF);
    return;
  }

  if (slide < total - 1) {
    ctx.fillStyle = COR.papel;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = COR.mata;
    ctx.fillRect(0, 0, W, 150);
    logo(ctx, im.logoBranca, 60, 75, 62, 'esquerda');
    texto(ctx, `${slide} / ${total - 2}`, W - 60, 76, COR.branco, 700, 32, 'right');
    ctx.fillStyle = COR.vermelho;
    ctx.fillRect(0, 150, W, 6);

    texto(ctx, 'Direto ao Ponto', 60, 240, COR.tinta, 800, 52, 'left', SERIF);
    degraus(ctx, 60, 292);
    const tituloCurto = ajustarBloco(ctx, m.titulo, { peso: 700, familia: SANS, de: 28, ate: 24, largura: 960, maxLinhas: 2, entrelinha: 1.35 });
    escrever(ctx, tituloCurto, 60, 330, COR.muda);

    const b = ajustarBloco(ctx, m.destaques[slide - 1] ?? '', { peso: 700, familia: SERIF, de: 68, ate: 38, largura: 860, maxLinhas: 10, entrelinha: 1.28 });
    const caixaH = b.altura + 190;
    const caixaY = 440 + Math.max(0, (720 - caixaH) / 2);
    ctx.fillStyle = COR.branco;
    ctx.beginPath();
    ctx.roundRect(60, caixaY, 960, caixaH, 12);
    ctx.fill();
    ctx.strokeStyle = COR.pedra;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = COR.vermelho;
    ctx.fillRect(110, caixaY + 60, 90, 10);
    escrever(ctx, b, 110, caixaY + 110, COR.tinta);
    cavaleiro(ctx, im.cavaleiroVerde, 60, 1165, 150, 0.12);

    pontos(ctx, slide, total, H - 60, COR.vermelho, COR.pedraEscura);
    if (slide < total - 1) seta(ctx, W - 120, H - 60, 56, COR.mata);
    return;
  }

  ctx.fillStyle = COR.mata;
  ctx.fillRect(0, 0, W, H);
  const altCav = 430;
  const largCav = (im.cavaleiroBranco.width / im.cavaleiroBranco.height) * altCav;
  cavaleiro(ctx, im.cavaleiroBranco, (W - largCav) / 2, 120, altCav, 1);
  texto(ctx, 'Leia a matéria completa', W / 2, 650, COR.branco, 800, 62, 'center', SERIF);
  ctx.fillStyle = COR.vermelho;
  ctx.beginPath();
  ctx.roundRect(190, 720, 700, 110, 8);
  ctx.fill();
  texto(ctx, SITE, W / 2, 777, COR.branco, 800, 52, 'center', SERIF);
  texto(ctx, 'Link na bio', W / 2, 880, COR.sobreVerde, 500, 32, 'center');
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(160, 945, 760, 2);
  texto(ctx, 'Boca no Trombone', W / 2, 1010, COR.branco, 800, 40, 'center', SERIF);
  texto(ctx, 'Sua denúncia muda a cidade', W / 2, 1064, COR.sobreVerde, 500, 30, 'center');
  texto(ctx, `WhatsApp ${WHATSAPP}`, W / 2, 1118, COR.branco, 700, 34, 'center');
  logo(ctx, im.logoBranca, W / 2, 1220, 62);
  pontos(ctx, slide, total, H - 50, COR.vermelho, 'rgba(255,255,255,0.35)');
}

/* -------------------------------------------------------------------------- */
/* Story (9:16) - margens seguras: ~220 px no topo e ~300 px embaixo          */
/* -------------------------------------------------------------------------- */

function story(ctx: Ctx, m: Materia, im: Imagens, variante: 'classico' | 'verde' | 'plantao') {
  const H = 1920;
  const t = TEMAS[variante];
  ctx.fillStyle = t.fundo;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = COR.mata;
  ctx.fillRect(0, 0, W, 320);
  logo(ctx, im.logoBranca, W / 2, variante === 'plantao' ? 200 : 235, 88);
  if (variante === 'plantao') texto(ctx, 'PLANTÃO', W / 2, 285, COR.branco, 800, 38, 'center', SERIF);
  ctx.fillStyle = variante === 'plantao' ? COR.branco : COR.vermelho;
  ctx.fillRect(0, 320, W, 8);

  const titulo = ajustarBloco(ctx, m.titulo, { peso: 800, familia: SERIF, de: 72, ate: 50, largura: 960, maxLinhas: 5, entrelinha: 1.12 });
  const resumo = ajustarBloco(ctx, m.resumo, { peso: 400, familia: SANS, de: 34, ate: 30, largura: 960, maxLinhas: titulo.linhas.length > 3 ? 3 : 4, entrelinha: 1.42 });
  const base = 1590;
  const blocoH = 60 + 40 + titulo.altura + (m.resumo ? 26 + resumo.altura : 0);
  const fotoH = base - blocoH - 328 - 20;
  foto(ctx, im, 0, 328, W, fotoH);
  credito(ctx, m, 0, 328 + fotoH, 900);

  let y = 328 + fotoH + 60;
  chapeu(ctx, t, m.chapeu, 60, y, 30);
  y = escrever(ctx, titulo, 60, y + 40, t.titulo);
  if (m.resumo) escrever(ctx, resumo, 60, y + 26, t.texto);

  /* area reservada para o adesivo de link do Instagram */
  texto(ctx, 'Toque no link e leia a matéria', W / 2, 1650, t.titulo, 700, 32, 'center');
  ctx.strokeStyle = t.marca;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(W / 2 - 22, 1690);
  ctx.lineTo(W / 2, 1712);
  ctx.lineTo(W / 2 + 22, 1690);
  ctx.stroke();
  filetDuplo(ctx, 1850, 60, 960);
  texto(ctx, SITE, W / 2, 1890, t.titulo, 800, 30, 'center', SERIF);
}

/* -------------------------------------------------------------------------- */
/* Reels (9:16, 30 s)                                                         */
/* Foto, titulo e resumo estao completos desde o primeiro quadro: so os       */
/* elementos de moldura se movem. Zonas cobertas pelo app: topo ~200 px,      */
/* rodape ~380 px e a coluna de botoes a direita.                             */
/* -------------------------------------------------------------------------- */

const onda = (t: number, periodo: number, fase = 0) => Math.sin((t / periodo + fase) * Math.PI * 2);

function fita(ctx: Ctx, y: number, angulo: number, cor: string, frase: string, deslocamento: number, altura = 74) {
  ctx.save();
  ctx.translate(W / 2, y);
  ctx.rotate(angulo);
  ctx.fillStyle = cor;
  ctx.fillRect(-800, -altura / 2, 1600, altura);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(-800, -altura / 2 + 7, 1600, 2);
  ctx.fillRect(-800, altura / 2 - 9, 1600, 2);
  fonte(ctx, 700, 30);
  const unidade = `${frase}   •   `;
  const largura = ctx.measureText(unidade).width;
  const inicio = -800 - ((((deslocamento % largura) + largura) % largura));
  ctx.fillStyle = COR.branco;
  ctx.textBaseline = 'middle';
  for (let x = inicio; x < 800; x += largura) ctx.fillText(unidade, x, 1);
  ctx.textBaseline = 'alphabetic';
  ctx.restore();
}

function reels(ctx: Ctx, m: Materia, im: Imagens, t: number) {
  const H = 1920;
  const tema = TEMAS.classico;
  ctx.fillStyle = tema.fundo;
  ctx.fillRect(0, 0, W, H);

  /* cabecalho com linhas diagonais em movimento */
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, 330);
  ctx.clip();
  ctx.fillStyle = COR.mata;
  ctx.fillRect(0, 0, W, 330);
  ctx.strokeStyle = 'rgba(255,255,255,0.09)';
  ctx.lineWidth = 14;
  const passo = 90;
  for (let x = -400 + ((t * 38) % passo); x < W + 400; x += passo) {
    ctx.beginPath();
    ctx.moveTo(x, 340);
    ctx.lineTo(x + 240, -10);
    ctx.stroke();
  }
  ctx.restore();
  logo(ctx, im.logoBranca, W / 2, 240, 96);

  /* filete vermelho com brilho que percorre */
  ctx.fillStyle = COR.vermelho;
  ctx.fillRect(0, 330, W, 10);
  const brilho = ((t % 4) / 4) * (W + 360) - 360;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(brilho, 330, 180, 10);

  const titulo = ajustarBloco(ctx, m.titulo, { peso: 800, familia: SERIF, de: 66, ate: 46, largura: 900, maxLinhas: 5, entrelinha: 1.12 });
  const resumo = ajustarBloco(ctx, m.resumo, { peso: 400, familia: SANS, de: 34, ate: 29, largura: 900, maxLinhas: titulo.linhas.length > 3 ? 3 : 4, entrelinha: 1.42 });
  const base = 1530;
  const blocoH = 54 + 36 + titulo.altura + 34 + (m.resumo ? resumo.altura + 8 : 0);
  const fotoY = 340;
  const fotoH = Math.max(420, base - blocoH - fotoY);

  /* aproximacao lenta da foto (ida e volta, para o video repetir sem salto) */
  const zoom = 1 + 0.07 * (0.5 - 0.5 * Math.cos((t / DURACAO_REELS) * Math.PI * 2));
  foto(ctx, im, 0, fotoY, W, fotoH, zoom);
  credito(ctx, m, 0, fotoY + fotoH, 880);

  /* cantoneiras que respiram sobre a foto */
  const folga = 28 + 8 * onda(t, 3);
  const braco = 90 + 30 * onda(t, 5, 0.25);
  ctx.strokeStyle = COR.branco;
  ctx.lineWidth = 7;
  ctx.lineCap = 'square';
  ctx.beginPath();
  ctx.moveTo(folga, fotoY + folga + braco);
  ctx.lineTo(folga, fotoY + folga);
  ctx.lineTo(folga + braco, fotoY + folga);
  ctx.moveTo(W - folga - braco, fotoY + folga);
  ctx.lineTo(W - folga, fotoY + folga);
  ctx.lineTo(W - folga, fotoY + folga + braco);
  ctx.stroke();

  /* cavaleiro ao fundo, subindo e descendo devagar */
  cavaleiro(ctx, im.cavaleiroVerde, 800, 1580 + 14 * onda(t, 6), 320, 0.09);

  let y = fotoY + fotoH + 54;
  chapeu(ctx, tema, m.chapeu, 60, y, 30);
  /* aneis pulsando em volta da bolinha do chapeu */
  const pulso = (t % 1.6) / 1.6;
  ctx.strokeStyle = `rgba(217,35,35,${(1 - pulso) * 0.7})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(68, y, 9 + pulso * 20, 0, Math.PI * 2);
  ctx.stroke();

  y = escrever(ctx, titulo, 60, y + 36, tema.titulo);
  degraus(ctx, 60, y + 14, 1, [150 + 50 * onda(t, 4), 80 + 30 * onda(t, 4, 0.33), 50 + 24 * onda(t, 4, 0.66)]);
  if (m.resumo) {
    const topo = y + 42;
    ctx.fillStyle = COR.verde;
    const altFio = resumo.altura * (0.65 + 0.35 * onda(t, 5));
    ctx.fillRect(30, topo + (resumo.altura - altFio) / 2, 8, altFio);
    escrever(ctx, resumo, 60, topo, tema.texto);
  }

  /* fitas cruzadas com texto correndo */
  fita(ctx, 1668 + 5 * onda(t, 5), -0.045, COR.vermelho, 'LEIA A MATÉRIA COMPLETA NO SITE', t * 80);
  fita(ctx, 1755 - 5 * onda(t, 5), 0.035, COR.mata, `O NIOAQUENSE   •   ${SITE}`, -t * 65);

  texto(ctx, linhaFonte(m), 60, 1850, tema.meta, 500, 22, 'left', SANS, 700);

  /* barra de leitura no topo: marca o tempo do video */
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(0, 0, W, 10);
  ctx.fillStyle = COR.vermelho;
  ctx.fillRect(0, 0, W * Math.min(1, t / DURACAO_REELS), 10);
}

/* -------------------------------------------------------------------------- */
/* Entrada unica                                                              */
/* -------------------------------------------------------------------------- */

export function desenhar(ctx: Ctx, modeloId: string, m: Materia, im: Imagens, opcoes: { slide?: number; t?: number } = {}) {
  ctx.save();
  ctx.textAlign = 'left';
  switch (modeloId) {
    case 'post-classico': postClassico(ctx, m, im); break;
    case 'post-verde': postEscuro(ctx, m, im, 'verde'); break;
    case 'post-plantao': postEscuro(ctx, m, im, 'plantao'); break;
    case 'carrossel': carrossel(ctx, m, im, opcoes.slide ?? 0); break;
    case 'story-classico': story(ctx, m, im, 'classico'); break;
    case 'story-verde': story(ctx, m, im, 'verde'); break;
    case 'story-plantao': story(ctx, m, im, 'plantao'); break;
    case 'reels': reels(ctx, m, im, opcoes.t ?? 0); break;
    default: throw new Error(`Modelo desconhecido: ${modeloId}`);
  }
  ctx.restore();
}

/** Legenda sugerida, montada so com o que a materia traz. */
export function legenda(m: Materia): string {
  const marca = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]/g, '');
  const tags = [...new Set(['ONioaquense', 'Nioaque', ...m.chapeu.split('·').map(marca).filter(Boolean)])];
  return [
    m.titulo,
    m.resumo,
    `Leia a matéria completa em ${SITE} (link na bio).`,
    [m.fonte ? `Fonte: ${m.fonte}` : '', m.foto && m.credito ? m.credito : ''].filter(Boolean).join('\n'),
    tags.map((t) => `#${t}`).join(' '),
  ]
    .filter(Boolean)
    .join('\n\n');
}
