/** Edge/Chrome sem janela, controlado pelo protocolo do DevTools, com as fontes do site. */
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ = fileURLToPath(new URL('../..', import.meta.url));

export const dataUrl = (buf, tipo) => `data:${tipo};base64,${Buffer.from(buf).toString('base64')}`;

export const marca = (arquivo) => dataUrl(readFileSync(join(RAIZ, 'public/brand', `${arquivo}.svg`)), 'image/svg+xml');

function fontes() {
  return [
    ['Bitter', 700], ['Bitter', 800], ['Chivo', 400], ['Chivo', 500], ['Chivo', 600], ['Chivo', 700], ['Chivo', 800],
  ]
    .map(([familia, peso]) => {
      const nome = familia.toLowerCase();
      const arq = join(RAIZ, `node_modules/@fontsource/${nome}/files/${nome}-latin-${peso}-normal.woff2`);
      return `@font-face{font-family:${familia};font-weight:${peso};src:url(${dataUrl(readFileSync(arq), 'font/woff2')})}`;
    })
    .join('');
}

/** Abre o navegador, injeta as fontes e o codigo. Devolve `avaliar` e `fechar`. */
export async function abrirNavegador(codigo) {
  const caminho = [
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
  ].find((p) => existsSync(p));
  if (!caminho) throw new Error('Não encontrei o Microsoft Edge nem o Chrome.');

  const perfil = mkdtempSync(join(tmpdir(), 'redes-perfil-'));
  const processo = spawn(caminho, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${perfil}`, '--no-first-run', 'about:blank'], {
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

  const { targetId } = await enviar('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await enviar('Target.attachToTarget', { targetId, flatten: true });
  const avaliar = async (expressao) => {
    const r = await enviar('Runtime.evaluate', { expression: expressao, awaitPromise: true, returnByValue: true }, sessionId);
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  await avaliar(`document.head.insertAdjacentHTML('beforeend', ${JSON.stringify(`<style>${fontes()}</style>`)})`);
  await avaliar(codigo);

  const fechar = async () => {
    await enviar('Browser.close').catch(() => {});
    ws.close();
    processo.kill();
    await new Promise((ok) => setTimeout(ok, 600));
    try {
      rmSync(perfil, { recursive: true, force: true });
    } catch {
      /* o navegador ainda segura arquivos: o sistema limpa a pasta temporaria */
    }
  };
  return { avaliar, fechar };
}
