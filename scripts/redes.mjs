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
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { createClient } from '@supabase/supabase-js';
import { build } from 'esbuild';
import { RAIZ, abrirNavegador, dataUrl, marca } from './lib/navegador-oculto.mjs';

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
  ].map(([nome, arq]) => [nome, marca(arq)]),
);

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

/* ---- navegador sem janela ---- */
const navegador = await abrirNavegador(codigo);
const { avaliar } = navegador;

try {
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
  await navegador.fechar();
  rmSync(temp, { recursive: true, force: true });
}
