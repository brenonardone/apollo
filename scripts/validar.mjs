// Confere data/*.json. Uso: node scripts/validar.mjs
import { readFileSync } from 'node:fs';

const ler = (nome) => JSON.parse(readFileSync(new URL(`../data/${nome}.json`, import.meta.url)));
const [poses, atletas, fontes] = ['poses', 'atletas', 'fontes'].map(ler);

const NIVEIS = ['iniciante', 'medio', 'avancado'];
const EPOCAS = ['pioneiros', 'era-de-ouro', 'anos-80-90', 'anos-2000-2010', 'atuais'];
const TIPOS = ['fazia_bem', 'ensina'];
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
  exigir(p.nome && p.grupo && p.regra, `${onde}: incompleta`);
  exigir(NIVEIS.includes(p.nivel), `${onde}: nível inválido`);
  exigir(p.categorias?.length && p.passos?.length, `${onde}: sem categorias ou passos`);
  fontesValidas(p.fontes, onde);
}

const idsPoses = new Set(poses.map((p) => p.id));
semRepetidos(atletas.map((a) => a.id), 'atletas');
for (const a of atletas) {
  const onde = `atleta ${a.id}`;
  exigir(a.nome && a.pais && a.categoria, `${onde}: incompleto`);
  exigir(EPOCAS.includes(a.epoca), `${onde}: época inválida`);
  exigir(a.dica && a.dica.length <= DICA_MAX, `${onde}: dica vazia ou acima de ${DICA_MAX} caracteres`);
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

if (erros.length) {
  console.error(erros.join('\n'));
  process.exit(1);
}
console.log(`OK: ${poses.length} poses, ${atletas.length} atletas, ${Object.keys(fontes).length} fontes`);
