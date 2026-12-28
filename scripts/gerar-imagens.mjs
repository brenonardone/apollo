// Gera imagens/<pose>.webp a partir de data/figuras.json. Precisa do Playwright.
// Uso: node scripts/gerar-imagens.mjs [pose ...]
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = new URL('../', import.meta.url);
const servidor = createServer(async (req, res) => {
  if (req.url === '/') return res.setHeader('content-type', 'text/html').end('<!doctype html>');
  try {
    const corpo = await readFile(new URL(`.${req.url}`, raiz));
    res.setHeader('content-type', req.url.endsWith('.js') ? 'text/javascript' : 'application/json').end(corpo);
  } catch { res.writeHead(404).end(); }
}).listen(0);
const url = `http://localhost:${servidor.address().port}/`;
const navegador = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
await mkdir(new URL('imagens/', raiz), { recursive: true });
const { poses } = JSON.parse(await readFile(new URL('data/figuras.json', raiz)));
const fila = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(poses);

await Promise.all([1, 2, 3, 4].map(async () => {
  const pagina = await navegador.newPage();
  await pagina.goto(url);
  for (let id; (id = fila.shift());) {
    const dados = await pagina.evaluate(async (pose) => {
      const { malha, quadros, visor } = await import('/figura.js');
      const lista = quadros(await (await fetch('/data/figuras.json')).json(), pose);
      const [L, A] = [256, 320];
      const c = Object.assign(document.createElement('canvas'), { width: L * 2, height: A * 2 });
      const v = visor(c);
      const tira = Object.assign(document.createElement('canvas'), { width: L * lista.length, height: A });
      const ctx = tira.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      lista.forEach((q, i) => {
        if (!q) return;
        v.mostrar(malha(q.figura, q.destaque, 0.009));
        ctx.drawImage(c, i * L, 0, L, A);
      });
      v.fechar();
      return tira.toDataURL('image/webp', 0.82);
    }, id);
    await writeFile(new URL(`imagens/${id}.webp`, raiz), Buffer.from(dados.split(',')[1], 'base64'));
  }
}));
await navegador.close();
servidor.close();
