// Confere data/*.json. Uso: node scripts/validar.mjs
import { existsSync, readFileSync } from 'node:fs';

const ler = (nome) => JSON.parse(readFileSync(new URL(`../data/${nome}.json`, import.meta.url)));
const [poses, atletas, fontes, bonecos] = ['poses', 'atletas', 'fontes', 'figuras'].map(ler);

const NIVEIS = ['iniciante', 'medio', 'avancado'];
const EPOCAS = ['pioneiros', 'era-de-ouro', 'anos-80-90', 'anos-2000-2010', 'atuais'];
const TIPOS = ['fazia_bem', 'ensina'];
const GRUPOS = ['fundamentos', 'bodybuilding', 'classic-physique', 'mens-physique', 'apresentacao', 'feminino', 'rotina'];
const CATEGORIAS = ['bodybuilding', '212', 'classic-physique', 'mens-physique',
  'womens-bodybuilding', 'womens-physique', 'figure', 'wellness', 'bikini'];
const REGIOES = ['cabeca', 'ombros', 'peito', 'costas', 'lombar', 'tronco', 'abdomen', 'bracos', 'antebracos', 'maos',
  'quadril', 'gluteos', 'coxas', 'posteriores', 'panturrilhas', 'pes'];
const STATUS = ['confirmado', 'a confirmar'];
const DICA_MAX = 120; // cerca de duas linhas no celular

const erros = [];
const exigir = (ok, msg) => { if (!ok) erros.push(msg); };
const semRepetidos = (ids, onde) =>
  exigir(new Set(ids).size === ids.length, `${onde}: id repetido`);
const fontesValidas = (ids, onde) => {
  exigir(ids?.length > 0, `${onde}: sem fonte`);
  for (const id of ids ?? []) exigir(id in fontes, `${onde}: fonte inexistente "${id}"`);
};

for (const [id, f] of Object.entries(fontes)) {
  exigir(f.titulo && f.veiculo && f.acessado, `fonte ${id}: incompleta`);
  exigir(/^https:\/\//.test(f.url), `fonte ${id}: url inválida`);
  exigir(!f.oficial || f.data, `fonte ${id}: regra oficial sem data`);
}

semRepetidos(poses.map((p) => p.id), 'poses');
for (const p of poses) {
  const onde = `pose ${p.id}`;
  exigir(p.nome && p.regra, `${onde}: incompleta`);
  exigir(p.grupos?.length && p.grupos.every((g) => GRUPOS.includes(g)), `${onde}: grupo inválido`);
  exigir(NIVEIS.includes(p.nivel), `${onde}: nível inválido`);
  exigir(p.categorias?.length && p.categorias.every((c) => CATEGORIAS.includes(c)), `${onde}: categoria inválida`);
  if (p.status === 'a confirmar') {
    exigir(p.a_confirmar?.length, `${onde}: falta dizer o que confirmar`);
  } else {
    exigir(p.passos?.length, `${onde}: sem passos`);
    fontesValidas(p.fontes, onde);
  }
}

const idsPoses = new Set(poses.map((p) => p.id));
semRepetidos(atletas.map((a) => a.id), 'atletas');
for (const a of atletas) {
  const onde = `atleta ${a.id}`;
  exigir(a.nome && a.pais, `${onde}: incompleto`);
  exigir(CATEGORIAS.includes(a.categoria), `${onde}: categoria inválida`);
  exigir(EPOCAS.includes(a.epoca), `${onde}: época inválida`);
  // Sem pose com fonte, a ficha fica sem dica e diz o que falta confirmar.
  if (a.poses.length) {
    exigir(a.dica && a.dica.length <= DICA_MAX, `${onde}: dica vazia ou acima de ${DICA_MAX} caracteres`);
  } else {
    exigir(a.dica === null && a.a_confirmar?.length, `${onde}: sem poses, precisa de dica null e a_confirmar`);
  }
  fontesValidas(a.fontes, onde);
  semRepetidos(a.poses.map((v) => v.pose), `${onde}, poses`);
  for (const v of a.poses) {
    const liga = `${onde} -> ${v.pose}`;
    exigir(idsPoses.has(v.pose), `${liga}: pose inexistente`);
    exigir(TIPOS.includes(v.tipo), `${liga}: tipo inválido`);
    exigir(STATUS.includes(v.status), `${liga}: status inválido`);
    if (v.status === 'confirmado') fontesValidas([v.fonte].filter(Boolean), liga);
  }
}

const figuraExiste = (f, onde) => {
  const base = typeof f === 'string' ? f : f.base;
  exigir(base === undefined || base in bonecos.figuras, `${onde}: figura inexistente "${base}"`);
};
for (const [id, f] of Object.entries(bonecos.figuras)) figuraExiste(f, `figura ${id}`);
for (const [id, b] of Object.entries(bonecos.poses)) {
  const onde = `boneco ${id}`;
  exigir(idsPoses.has(id), `${onde}: pose inexistente`);
  exigir(b.passos.length === poses.find((p) => p.id === id)?.passos.length, `${onde}: número de passos diferente da pose`);
  exigir(existsSync(new URL(`../imagens/${id}.webp`, import.meta.url)), `${onde}: falta gerar a imagem`);
  figuraExiste(b.principal, onde);
  for (const passo of b.passos.filter(Boolean)) {
    const [f, ...regioes] = passo;
    if (f !== null && f !== '+pernas') figuraExiste(f, onde);
    for (const r of regioes) exigir(REGIOES.includes(r), `${onde}: região inválida "${r}"`);
  }
}

const poses3d = JSON.parse(readFileSync(new URL('../data/poses3d.json', import.meta.url)));
const musculos = JSON.parse(readFileSync(new URL('../boneco/musculos.json', import.meta.url)));
for (const [id, d] of Object.entries(poses3d)) {
  const onde = `estátua ${id}`;
  exigir(idsPoses.has(id), `${onde}: pose inexistente`);
  exigir(existsSync(new URL(`../boneco/${id}.webp`, import.meta.url)), `${onde}: falta a imagem de reserva`);
  exigir(d.etapas.map((e) => e.nome).join() === 'Pés,Pernas,Tronco,Braços,Expressão corporal', `${onde}: etapas fora do padrão`);
  for (const m of [...d.principais, ...d.conjunto, ...d.etapas.flatMap((e) => e.musculos)]) exigir(musculos.includes(m), `${onde}: músculo inexistente "${m}"`);
}

if (erros.length) {
  console.error(erros.join('\n'));
  process.exit(1);
}
console.log(`OK: ${poses.length} poses, ${atletas.length} atletas, ${Object.keys(fontes).length} fontes`);
