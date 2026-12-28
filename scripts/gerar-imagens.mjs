// Gera imagens/<pose>.webp a partir de data/poses3d.json: a pose pronta e cada etapa, lado a lado. Precisa do Playwright.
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
    res.setHeader('content-type', { js: 'text/javascript', json: 'application/json', webp: 'image/webp', png: 'image/png' }[req.url.split('.').pop()] ?? 'application/octet-stream').end(corpo);
  } catch { res.writeHead(404).end(); }
}).listen(0);
const url = `http://localhost:${servidor.address().port}/`;
const navegador = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
await mkdir(new URL('imagens/', raiz), { recursive: true });
const dados = JSON.parse(await readFile(new URL('data/poses3d.json', raiz)));
const textos = JSON.parse(await readFile(new URL('data/poses.json', raiz)));
const pedidas = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(dados.poses);
const [L, A] = [320, 400];

// Uma página por corpo e roupa, para carregar cada modelo uma vez só.
const turmas = Object.values(Object.groupBy(pedidas, (id) => `${dados.poses[id].corpo} ${dados.poses[id].roupa}`));
const filas = turmas.flatMap((t) => (t.length > 15 ? [t.filter((_, i) => i % 2), t.filter((_, i) => i % 2 === 0)] : [t]));
await Promise.all(filas.map(async (fila) => {
  const pagina = await navegador.newPage({ reducedMotion: 'reduce', deviceScaleFactor: 2, viewport: { width: L, height: A } });
  await pagina.goto(url);
  const { corpo, roupa } = dados.poses[fila[0]];
  await pagina.evaluate(async ({ corpo, roupa, L, A }) => {
    const { criarBoneco } = await import('/boneco/boneco.js');
    document.body.innerHTML = `<div><canvas style="display:block;width:${L}px;height:${A}px"></canvas></div>`;
    window.boneco = await criarBoneco(document.querySelector('canvas'), { corpo, roupa });
    window.quadro = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  }, { corpo, roupa, L, A });
  for (const id of fila) {
    const imagem = await pagina.evaluate(async ({ dados, id, passos, L, A }) => {
      const { quadrosDe } = await import('/boneco/figuras.js');
      const lista = quadrosDe(dados, id, passos);
      const tira = Object.assign(document.createElement('canvas'), { width: L * lista.length, height: A });
      const ctx = tira.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      for (const [i, q] of lista.entries()) {
        boneco.musculos(q.musculos);
        boneco.destacar(q.musculos.length ? 1 : 0);
        boneco.pose(q.pose, { ms: 0, palco: q.palco });
        boneco.vista('frente', { ms: 0 });
        await quadro();
        const img = new Image();
        img.src = boneco.imagem();
        await img.decode();
        ctx.drawImage(img, i * L, 0, L, A);
      }
      return tira.toDataURL('image/webp', 0.8);
    }, { dados, id, passos: textos.find((p) => p.id === id).passos, L, A });
    await writeFile(new URL(`imagens/${id}.webp`, raiz), Buffer.from(imagem.split(',')[1], 'base64'));
  }
}));
await navegador.close();
servidor.close();
