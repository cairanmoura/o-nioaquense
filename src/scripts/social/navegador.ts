/**
 * navegador.ts
 * -----------------------------------------------------------------------------
 * Carrega logos, foto e fontes e grava o Reels no proprio navegador.
 * Usado pela pagina /admin/redes e pelo programa de PC (scripts/redes.mjs).
 */
import { DURACAO_REELS, desenhar, type Imagens, type Materia } from './motor';

export interface Enderecos {
  logoBranca: string;
  logoVerde: string;
  cavaleiroBranco: string;
  cavaleiroVerde: string;
}

function imagem(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** SVG sem width/height nao desenha direito no canvas: usa o viewBox como tamanho. */
async function marca(url: string): Promise<HTMLImageElement> {
  const svg = await (await fetch(url)).text();
  const caixa = /viewBox="[\d.-]+ [\d.-]+ ([\d.]+) ([\d.]+)"/.exec(svg);
  const comTamanho = caixa ? svg.replace('<svg ', `<svg width="${Number(caixa[1]) * 2}" height="${Number(caixa[2]) * 2}" `) : svg;
  const blob = URL.createObjectURL(new Blob([comTamanho], { type: 'image/svg+xml' }));
  const img = await imagem(blob);
  if (!img) throw new Error(`Não foi possível carregar a marca: ${url}`);
  return img;
}

export async function carregarImagens(e: Enderecos, foto: string | null): Promise<{ imagens: Imagens; fotoFalhou: boolean }> {
  await Promise.all(
    ['700 40px Bitter', '800 40px Bitter', '400 30px Chivo', '500 30px Chivo', '700 30px Chivo'].map((f) => document.fonts.load(f)),
  );
  const [logoBranca, logoVerde, cavaleiroBranco, cavaleiroVerde, fotoImg] = await Promise.all([
    marca(e.logoBranca),
    marca(e.logoVerde),
    marca(e.cavaleiroBranco),
    marca(e.cavaleiroVerde),
    foto ? imagem(foto) : Promise.resolve(null),
  ]);
  return { imagens: { logoBranca, logoVerde, cavaleiroBranco, cavaleiroVerde, foto: fotoImg }, fotoFalhou: Boolean(foto && !fotoImg) };
}

/** MP4 primeiro (o Instagram nao aceita WebM). */
export function formatoDeVideo(): string | null {
  if (typeof MediaRecorder === 'undefined') return null;
  const opcoes = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E028,mp4a.40.2', 'video/mp4'];
  return opcoes.find((o) => MediaRecorder.isTypeSupported(o)) ?? null;
}

export interface OpcoesDeVideo {
  /** 'reels' (padrao) ou 'boca-reels'. */
  modelo?: string;
  musica?: File | null;
  /** Segundo da musica em que o video comeca. */
  inicio?: number;
  aoAndar?: (fracao: number) => void;
}

export async function gravarReels(m: Materia, im: Imagens, o: OpcoesDeVideo = {}): Promise<Blob> {
  const tipo = formatoDeVideo();
  if (!tipo) throw new Error('Este navegador não grava MP4. Use o Chrome ou o Edge atualizados, ou o Safari no iPhone.');

  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas indisponível');
  const modelo = o.modelo ?? 'reels';
  desenhar(ctx, modelo, m, im, { t: 0 });

  const fluxo = canvas.captureStream(30);
  let audio: AudioContext | null = null;
  let trilha: AudioBufferSourceNode | null = null;
  if (o.musica) {
    audio = new AudioContext();
    await audio.resume();
    const som = await audio.decodeAudioData(await o.musica.arrayBuffer()).catch(() => {
      throw new Error('Não consegui ler esse arquivo de áudio. Use MP3, M4A ou WAV.');
    });
    const destino = audio.createMediaStreamDestination();
    const volume = audio.createGain();
    trilha = audio.createBufferSource();
    trilha.buffer = som;
    trilha.loop = true;
    trilha.connect(volume).connect(destino);
    const agora = audio.currentTime;
    volume.gain.setValueAtTime(1, agora + DURACAO_REELS - 2);
    volume.gain.linearRampToValueAtTime(0, agora + DURACAO_REELS);
    destino.stream.getAudioTracks().forEach((faixa) => fluxo.addTrack(faixa));
  }

  const gravador = new MediaRecorder(fluxo, { mimeType: tipo, videoBitsPerSecond: 8_000_000, audioBitsPerSecond: 160_000 });
  const pedacos: Blob[] = [];
  gravador.ondataavailable = (ev) => ev.data.size && pedacos.push(ev.data);

  let desenhados = 0;
  try {
    await new Promise<void>((resolve, reject) => {
      let escondida = false;
      const vigiar = () => {
        if (document.hidden) escondida = true;
      };
      document.addEventListener('visibilitychange', vigiar);
      gravador.onerror = () => reject(new Error('A gravação falhou. Tente novamente.'));
      gravador.onstop = () => {
        document.removeEventListener('visibilitychange', vigiar);
        if (escondida) reject(new Error('A tela foi trocada durante a gravação. Grave de novo sem sair desta página.'));
        else if (desenhados < DURACAO_REELS * 15) reject(new Error('A animação saiu travada. Deixe a janela visível, feche outros programas e grave de novo.'));
        else resolve();
      };
      gravador.start(1000);
      trilha?.start(0, Math.max(0, o.inicio ?? 0));
      const comeco = performance.now();
      const quadro = () => {
        const t = (performance.now() - comeco) / 1000;
        desenhar(ctx, modelo, m, im, { t: Math.min(t, DURACAO_REELS) });
        desenhados++;
        o.aoAndar?.(Math.min(1, t / DURACAO_REELS));
        if (gravador.state !== 'recording') return;
        /* folga curta no fim: o arquivo nao pode sair com menos de 30 s */
        if (t >= DURACAO_REELS + 0.3) gravador.stop();
        else requestAnimationFrame(quadro);
      };
      requestAnimationFrame(quadro);
      /* se a pagina ficar oculta, o rAF para: encerra pela propria troca de tela */
      document.addEventListener('visibilitychange', () => document.hidden && gravador.state === 'recording' && gravador.stop(), { once: true });
    });
  } finally {
    fluxo.getTracks().forEach((f) => f.stop());
    await audio?.close();
  }
  return new Blob(pedacos, { type: 'video/mp4' });
}

export function paraBlob(canvas: HTMLCanvasElement, tipo = 'image/jpeg', qualidade = 0.94): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('não foi possível gerar a imagem'))), tipo, qualidade),
  );
}
