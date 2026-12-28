// Confere data/*.json. Uso: node scripts/validar.mjs
import { existsSync, readFileSync } from 'node:fs';
import { ETAPAS, figura, quadrosDe } from '../boneco/figuras.js';

const ler = (nome) => JSON.parse(readFileSync(new URL(`../data/${nome}.json`, import.meta.url)));
const [poses, atletas, fontes, poses3d] = ['poses', 'atletas', 'fontes', 'poses3d'].map(ler);

const NIVEIS = ['iniciante', 'medio', 'avancado'];
const EPOCAS = ['pioneiros', 'era-de-ouro', 'anos-80-90', 'anos-2000-2010', 'atuais'];
const TIPOS = ['fazia_bem', 'ensina'];
const GRUPOS = ['fundamentos', 'bodybuilding', 'classic-physique', 'mens-physique', 'apresentacao', 'feminino', 'rotina'];
const CATEGORIAS = ['bodybuilding', '212', 'classic-physique', 'mens-physique',
  'womens-bodybuilding', 'womens-physique', 'figure', 'wellness', 'bikini'];
const STATUS = ['confirmado', 'a confirmar'];
const DICA_MAX = 120; // cerca de duas linhas no celular
const BIOGRAFIA_MAX = 350;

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
  exigir(a.biografia?.texto && a.biografia.texto.length <= BIOGRAFIA_MAX, `${onde}: biografia vazia ou acima de ${BIOGRAFIA_MAX} caracteres`);
  fontesValidas(a.biografia?.fontes, `${onde}, biografia`);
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

const musculos = JSON.parse(readFileSync(new URL('../boneco/musculos.json', import.meta.url)));
for (const [g, lista] of Object.entries(poses3d.grupos)) for (const m of lista) exigir(musculos.includes(m), `grupo ${g}: músculo inexistente "${m}"`);
const grupoExiste = (lista, onde) => { for (const g of lista ?? []) exigir(g in poses3d.grupos, `${onde}: grupo inexistente "${g}"`); };
for (const [id, d] of Object.entries(poses3d.poses)) {
  const onde = `estátua ${id}`;
  const pose = poses.find((p) => p.id === id);
  exigir(pose, `${onde}: pose inexistente`);
  if (!pose) continue;
  exigir([undefined, 'mulher'].includes(d.corpo) && [undefined, 'bermuda'].includes(d.roupa), `${onde}: corpo ou roupa inválidos`);
  exigir(existsSync(new URL(`../imagens/${id}.webp`, import.meta.url)), `${onde}: falta gerar a imagem`);
  exigir(d.quadros ? d.quadros.length === pose.passos.length : d.etapas?.length === ETAPAS.length && d.etapas.every(Boolean), `${onde}: número de etapas errado`);
  for (const l of [d.principais, d.conjunto, d.pes, d.pernas, d.tronco, d.bracos, ...(d.quadros ?? []).map((q) => q?.slice(1))]) grupoExiste(l, onde);
  try {
    for (const q of quadrosDe(poses3d, id, pose.passos)) exigir((q.pose.pes || (q.pose.pe_e && q.pose.pe_d)) && (q.pose.bracos || (q.pose.braco_e && q.pose.braco_d)), `${onde}: figura sem pés ou braços`);
  } catch (e) { exigir(false, `${onde}: ${e.message}`); }
}
for (const f of Object.keys(poses3d.figuras)) try { figura(poses3d, f); } catch (e) { exigir(false, `figura ${f}: ${e.message}`); }

if (erros.length) {
  console.error(erros.join('\n'));
  process.exit(1);
}
console.log(`OK: ${poses.length} poses, ${atletas.length} atletas, ${Object.keys(fontes).length} fontes`);
