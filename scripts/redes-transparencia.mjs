#!/usr/bin/env node
/**
 * scripts/redes-transparencia.mjs - carrosseis de Transparencia no PC.
 *
 *   npm run redes:transparencia                       Camara e Prefeitura, ano atual
 *   npm run redes:transparencia -- camara             so um orgao
 *   Opcoes: --ano 2025  --saida pasta  --site http://localhost:4321
 *
 * Os dados vem da pagina publica /transparencia (nao precisa de chave).
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { build } from 'esbuild';
import { RAIZ, abrirNavegador, dataUrl, marca } from './lib/navegador-oculto.mjs';

const { values: op, positionals } = parseArgs({
  allowPositionals: true,
  options: { ano: { type: 'string' }, saida: { type: 'string' }, site: { type: 'string', default: 'https://onioaquense.com' } },
});

const pedidos = positionals.length ? positionals : ['camara', 'prefeitura'];
if (pedidos.some((o) => o !== 'camara' && o !== 'prefeitura')) {
  console.error('Use "camara" ou "prefeitura".');
  process.exit(1);
}
const ano = Number(op.ano) || Number(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Campo_Grande', year: 'numeric' }).format(new Date()));
const site = op.site.replace(/\/+$/, '');

const empacotar = async (opcoes) => (await build({ bundle: true, write: false, logLevel: 'silent', ...opcoes })).outputFiles[0].text;
const temp = mkdtempSync(join(tmpdir(), 'redes-t-'));
const modulo = join(temp, 'transparencia.mjs');
writeFileSync(modulo, await empacotar({ entryPoints: [join(RAIZ, 'src/scripts/social/transparencia.ts')], format: 'esm', platform: 'node' }));
const { carregarDados, fotosNecessarias } = await import(pathToFileURL(modulo).href);
rmSync(temp, { recursive: true, force: true });

const codigo = await empacotar({
  stdin: {
    contents: `
      import * as t from './transparencia';
      import { carregarMarcas, carregarFotos } from './transparencia-imagens';
      let pautas, imagens;
      const tela = document.createElement('canvas');
      window.redes = {
        async preparar(orgao, dados, marcas, fotos) {
          const m = await carregarMarcas(marcas);
          imagens = await carregarFotos(m, t.fotosNecessarias(dados), (f) => fotos[f] ?? '');
          pautas = t.pautasDe(orgao, dados);
          return pautas.map((p) => ({ id: p.id, nome: p.nome, legenda: p.legenda, laminas: p.laminas.length }));
        },
        lamina(p, i) {
          t.desenharLamina(tela, pautas[p], i, imagens);
          return tela.toDataURL('image/jpeg', 0.94).split(',')[1];
        },
      };`,
    resolveDir: join(RAIZ, 'src/scripts/social'),
    loader: 'ts',
  },
  format: 'iife',
  platform: 'browser',
});

const navegador = await abrirNavegador(codigo);
try {
  for (const orgao of pedidos) {
    const dados = await carregarDados(orgao, ano, site);
    if (!dados) {
      console.log(`${orgao}: dados de ${ano} ainda não sincronizados com a fonte oficial.`);
      continue;
    }
    const fotos = {};
    for (const { foto } of fotosNecessarias(dados)) {
      const r = await fetch(new URL(foto, site), { signal: AbortSignal.timeout(30_000) }).catch(() => null);
      if (r?.ok) fotos[foto] = dataUrl(await r.arrayBuffer(), r.headers.get('content-type') ?? 'image/jpeg');
      else console.log(`Foto não carregou: ${foto}`);
    }
    const marcas = { logo: marca('logo-branca'), cavaleiro: marca('cavaleiro-branco') };
    const pautas = await navegador.avaliar(`window.redes.preparar(${JSON.stringify(orgao)}, ${JSON.stringify(dados)}, ${JSON.stringify(marcas)}, ${JSON.stringify(fotos)})`);
    for (const [p, pauta] of pautas.entries()) {
      const pasta = resolve(op.saida ?? join(RAIZ, 'redes-saida', `transparencia-${ano}`), pauta.id);
      mkdirSync(pasta, { recursive: true });
      for (let i = 0; i < pauta.laminas; i++) {
        const b64 = await navegador.avaliar(`window.redes.lamina(${p}, ${i})`);
        writeFileSync(join(pasta, `${String(i + 1).padStart(2, '0')}.jpg`), Buffer.from(b64, 'base64'));
      }
      writeFileSync(join(pasta, 'legenda.txt'), pauta.legenda, 'utf8');
      console.log(`${pauta.nome}: ${pauta.laminas} lâminas em ${pasta}`);
    }
  }
} catch (e) {
  console.error(`\n${e.message}`);
  process.exitCode = 1;
} finally {
  await navegador.fechar();
}
