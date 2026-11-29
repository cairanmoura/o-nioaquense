#!/usr/bin/env node
/**
 * scripts/redes.mjs - artes de Instagram no PC (mesmos modelos do /admin/redes).
 *
 *   npm run redes                                  lista as ultimas materias
 *   npm run redes -- <link-ou-slug>                gera post, carrossel, story e Reels
 *   npm run redes -- <link> --musica trilha.mp3    Reels com musica
 *   Opcoes: --inicio 15 (segundo da musica)  --sem-video  --saida pasta
 *           --boca (modelos do Boca no Trombone; automatico em materia vinda de relato)
 *
 * Precisa de: .env com o Supabase, Microsoft Edge ou Chrome, e ffmpeg (video).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { createClient } from '@supabase/supabase-js';
import { build } from 'esbuild';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const { values: op, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    musica: { type: 'string' },
    inicio: { type: 'string', default: '0' },
    saida: { type: 'string' },
    'sem-video': { type: 'boolean', default: false },
    boca: { type: 'boolean', default: false },
  },
});

function falhar(msg) {
  console.error(`\n${msg}`);
  process.exit(1);
}

if (op.musica && !existsSync(op.musica)) falhar(`Arquivo de música não encontrado: ${op.musica}`);

if (existsSync(join(RAIZ, '.env'))) process.loadEnvFile(join(RAIZ, '.env'));
const url = process.env.SUPABASE_URL || process.env.PUBLIC_SUPABASE_URL;
const chave = process.env.SUPABASE_ANON_KEY || process.env.PUBLIC_SUPABASE_ANON_KEY;
if (!url || !chave) falhar('Falta SUPABASE_URL e SUPABASE_ANON_KEY no arquivo .env.');

const temp = mkdtempSync(join(tmpdir(), 'redes-'));

/* ---- materia: mesma conversao usada no painel ---- */
async function empacotar(opcoes) {
  const r = await build({ bundle: true, write: false, logLevel: 'silent', ...opcoes });
  return r.outputFiles[0].text;
}

const modMateria = join(temp, 'materia.mjs');
writeFileSync(modMateria, await empacotar({ entryPoints: [join(RAIZ, 'src/scripts/social/materia.ts')], format: 'esm', platform: 'node' }));
const { materiaDoArtigo } = await import(pathToFileURL(modMateria).href);

const sb = createClient(url, chave, { auth: { persistSession: false } });
const pedido = positionals[0];

if (!pedido) {
  const { data, error } = await sb.from('articles').select('slug,title').eq('status', 'published').order('published_at', { ascending: false }).limit(10);
  if (error) falhar(`Não consegui ler as matérias: ${error.message}`);
  console.log('Últimas matérias publicadas:\n');
  for (const a of data) console.log(`- ${a.title}\n  npm run redes -- ${a.slug}\n`);
  rmSync(temp, { recursive: true, force: true });
  process.exit(0);
}

const slug = decodeURIComponent(pedido.replace(/[?#].*$/, '').replace(/\/+$/, '').split('/').pop());
const { data: artigo, error } = await sb.from('articles').select('*').eq('status', 'published').eq('slug', slug).maybeSingle();
if (error) falhar(`Não consegui ler a matéria: ${error.message}`);
if (!artigo) falhar(`Matéria publicada não encontrada: ${slug}`);
const materia = materiaDoArtigo(artigo);
const boca = op.boca || materia.boca;

/* ---- foto e marcas embutidas na pagina de desenho ---- */
const dataUrl = (buf, tipo) => `data:${tipo};base64,${Buffer.from(buf).toString('base64')}`;
if (materia.foto) {
  const endereco = new URL(materia.foto, 'https://onioaquense.com');
  const r = await fetch(endereco, { signal: AbortSignal.timeout(30_000) }).catch(() => null);
  if (!r?.ok) falhar(`Não consegui baixar a foto da matéria (${endereco.host}).`);
  materia.foto = dataUrl(await r.arrayBuffer(), r.headers.get('content-type') ?? 'image/jpeg');
}
const marcas = Object.fromEntries(
  [
    ['logoBranca', 'logo-branca'],
    ['logoVerde', 'logo-verde'],
    ['cavaleiroBranco', 'cavaleiro-branco'],
    ['cavaleiroVerde', 'cavaleiro-verde'],
  ].map(([nome, arq]) => [nome, dataUrl(readFileSync(join(RAIZ, 'public/brand', `${arq}.svg`)), 'image/svg+xml')]),
);
const fontes = [
  ['Bitter', 700], ['Bitter', 800], ['Chivo', 400], ['Chivo', 500], ['Chivo', 600], ['Chivo', 700], ['Chivo', 800],
].map(([familia, peso]) => {
  const nome = familia.toLowerCase();
  const arq = join(RAIZ, `node_modules/@fontsource/${nome}/files/${nome}-latin-${peso}-normal.woff2`);
  return `@font-face{font-family:${familia};font-weight:${peso};src:url(${dataUrl(readFileSync(arq), 'font/woff2')})}`;
});

const codigo = await empacotar({
  stdin: {
    contents: `
      import * as motor from './motor';
      import { carregarImagens } from './navegador';
      let materia, imagens;
      const telas = new Map();
      window.redes = {
        async preparar(m, marcas, boca) {
          materia = m;
          imagens = (await carregarImagens(marcas, m.foto)).imagens;
          return { modelos: motor.MODELOS, slides: motor.numeroDeSlides(m), legenda: motor.legenda(m, boca), duracao: motor.DURACAO_REELS };
        },
        quadro(id, opcoes) {
          const modelo = motor.MODELOS.find((x) => x.id === id);
          let c = telas.get(id);
          if (!c) {
            c = document.createElement('canvas');
            c.width = modelo.w; c.height = modelo.h;
            telas.set(id, c);
          }
          motor.desenhar(c.getContext('2d'), id, materia, imagens, opcoes);
          return c.toDataURL('image/jpeg', 0.94).split(',')[1];
        },
      };`,
    resolveDir: join(RAIZ, 'src/scripts/social'),
    loader: 'ts',
  },
  format: 'iife',
  platform: 'browser',
});

/* ---- navegador sem janela, controlado pelo protocolo do DevTools ---- */
const navegador = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find((p) => existsSync(p));
if (!navegador) falhar('Não encontrei o Microsoft Edge nem o Chrome.');

const processo = spawn(navegador, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${join(temp, 'perfil')}`, '--no-first-run', 'about:blank'], {
  stdio: ['ignore', 'ignore', 'pipe'],
});

const endereco = await new Promise((ok, erro) => {
  let log = '';
  const prazo = setTimeout(() => erro(new Error('O navegador não respondeu.')), 30_000);
  processo.stderr.on('data', (d) => {
    log += d;
    const m = /DevTools listening on (ws:\/\/\S+)/.exec(log);
    if (m) {
      clearTimeout(prazo);
      ok(m[1]);
    }
  });
  processo.on('exit', () => erro(new Error('O navegador fechou antes da hora.')));
});

const ws = new WebSocket(endereco);
await new Promise((ok, erro) => {
  ws.onopen = ok;
  ws.onerror = () => erro(new Error('Não consegui conectar ao navegador.'));
});
let seq = 0;
const pendentes = new Map();
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  const p = pendentes.get(msg.id);
  if (!p) return;
  pendentes.delete(msg.id);
  if (msg.error) p.erro(new Error(msg.error.message));
  else p.ok(msg.result);
};
const enviar = (method, params = {}, sessionId) =>
  new Promise((ok, erro) => {
    pendentes.set(++seq, { ok, erro });
    ws.send(JSON.stringify({ id: seq, method, params, sessionId }));
  });

try {
  const { targetId } = await enviar('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await enviar('Target.attachToTarget', { targetId, flatten: true });
  const avaliar = async (expressao) => {
    const r = await enviar('Runtime.evaluate', { expression: expressao, awaitPromise: true, returnByValue: true }, sessionId);
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };

  await avaliar(`document.head.insertAdjacentHTML('beforeend', ${JSON.stringify(`<style>${fontes.join('')}</style>`)})`);
  await avaliar(codigo);
  const info = await avaliar(`window.redes.preparar(${JSON.stringify(materia)}, ${JSON.stringify(marcas)}, ${boca})`);

  const saida = resolve(op.saida ?? join(RAIZ, 'redes-saida', slug.slice(0, 60)));
  mkdirSync(saida, { recursive: true });
  const quadro = async (id, opcoes = {}) => Buffer.from(await avaliar(`window.redes.quadro(${JSON.stringify(id)}, ${JSON.stringify(opcoes)})`), 'base64');

  const modelos = info.modelos.filter((m) => Boolean(m.boca) === boca);
  const video = modelos.find((m) => m.formato === 'reels').id;
  for (const m of modelos) {
    if (m.formato === 'carrossel') {
      for (let n = 0; n < info.slides; n++) writeFileSync(join(saida, `${m.id}-${n + 1}.jpg`), await quadro(m.id, { slide: n }));
    } else if (m.formato === 'reels') {
      writeFileSync(join(saida, `${m.id}-capa.jpg`), await quadro(m.id, { t: 0 }));
    } else {
      writeFileSync(join(saida, `${m.id}.jpg`), await quadro(m.id));
    }
  }
  writeFileSync(join(saida, 'legenda.txt'), info.legenda, 'utf8');
  console.log('Imagens e legenda prontas.');

  if (!op['sem-video']) {
    const fps = 30;
    const total = info.duracao * fps;
    const args = ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-'];
    if (op.musica) args.push('-stream_loop', '-1', '-ss', String(Number(op.inicio) || 0), '-i', resolve(op.musica));
    args.push('-map', '0:v:0');
    if (op.musica) args.push('-map', '1:a:0', '-af', `afade=t=out:st=${info.duracao - 2}:d=2`, '-c:a', 'aac', '-b:a', '192k', '-ar', '48000');
    args.push('-vf', 'scale=in_range=full:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-crf', '21', '-preset', 'medium', '-r', String(fps), '-t', String(info.duracao), '-movflags', '+faststart', join(saida, `${video}.mp4`));

    const ffmpeg = spawn('ffmpeg', args, { stdio: ['pipe', 'inherit', 'inherit'] });
    const fim = new Promise((ok, erro) => {
      ffmpeg.on('error', () => erro(new Error('ffmpeg não encontrado. Instale com: winget install Gyan.FFmpeg')));
      ffmpeg.on('close', (c) => (c === 0 ? ok() : erro(new Error(`ffmpeg terminou com erro (${c}).`))));
    });
    ffmpeg.stdin.on('error', () => {});
    const alimentar = (async () => {
      for (let n = 0; n < total && ffmpeg.exitCode === null; n++) {
        const img = await quadro(video, { t: n / fps });
        if (!ffmpeg.stdin.write(img)) await Promise.race([new Promise((ok) => ffmpeg.stdin.once('drain', ok)), fim]);
        if (n % fps === 0) process.stdout.write(`\rGravando o Reels: ${n / fps}/${info.duracao} s`);
      }
      ffmpeg.stdin.end();
    })();
    await Promise.all([alimentar, fim]);
    console.log(`\rReels pronto${op.musica ? ' com música' : ' (sem áudio)'}.          `);
  }

  console.log(`\nArquivos em: ${saida}`);
} catch (e) {
  console.error(`\n${e.message}`);
  process.exitCode = 1;
} finally {
  await enviar('Browser.close').catch(() => {});
  ws.close();
  processo.kill();
  setTimeout(() => {
    try {
      rmSync(temp, { recursive: true, force: true });
    } catch {
      /* o navegador ainda segura arquivos: a pasta temporaria fica para o sistema limpar */
    }
    process.exit();
  }, 600);
}
