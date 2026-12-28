// Boneco 3D das poses: monta o corpo com volumes suavizados, gera a malha e desenha em WebGL.
// Eixos: y para cima, z para onde o atleta olha, x positivo é o lado esquerdo dele. Medidas em metros.

const soma = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const menos = (a, b) => soma(a, b, -1);
const vezes = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const escalar = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vetorial = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const tamanho = (a) => Math.hypot(...a);
const unir = (a) => vezes(a, 1 / (tamanho(a) || 1));
const mistura = (a, b, t) => soma(vezes(a, 1 - t), b, t);
const GRAU = Math.PI / 180;

// Matrizes 3x3 guardadas como três colunas.
const aplicar = (m, v) => soma(soma(vezes(m[0], v[0]), m[1], v[1]), m[2], v[2]);
const compor = (a, b) => b.map((c) => aplicar(a, c));
// Inclinação à frente (x), giro (y) e queda para o lado (z), em graus.
function rotacao([x = 0, y = 0, z = 0] = []) {
  const [cx, sx, cy, sy, cz, sz] = [x, y, z].flatMap((g) => [Math.cos(g * GRAU), Math.sin(g * GRAU)]);
  const rx = [[1, 0, 0], [0, cx, sx], [0, -sx, cx]];
  const ry = [[cy, 0, -sy], [0, 1, 0], [sy, 0, cy]];
  const rz = [[cz, sz, 0], [-sz, cz, 0], [0, 0, 1]];
  return compor(ry, compor(rx, rz));
}

// Posição da junta do meio (cotovelo ou joelho) para a ponta alcançar o alvo.
function dobrar(origem, alvo, l1, l2, polo) {
  const reto = menos(alvo, origem);
  const dist = Math.min(tamanho(reto), (l1 + l2) * 0.999);
  const eixo = unir(reto);
  const lado = unir(soma(polo, eixo, -escalar(polo, eixo)));
  const x = (dist * dist + l1 * l1 - l2 * l2) / (2 * dist);
  const meio = soma(soma(origem, eixo, x), lado, Math.sqrt(Math.max(0, l1 * l1 - x * x)));
  return [meio, soma(origem, eixo, dist)];
}

const PADRAO = {
  giro: 0, tomba: 0, h: 0.93, px: 0, pz: 0, quadril: [0, 0, 0], tronco: [0, 0, 0], cabeca: [0, 0, 0],
  asa: 0.35, cintura: 0, mao: 'punho',
  pe_e: { x: 0.14, z: 0, ponta: 18 }, pe_d: { x: 0.14, z: 0, ponta: 18 },
  braco_e: { a: [0.42, -1, 0], f: [0.2, -1, 0.3] }, braco_d: { a: [0.42, -1, 0], f: [0.2, -1, 0.3] },
};

export function resolver(figuras, pedido) {
  const { base, ...ajuste } = typeof pedido === 'string' ? { base: pedido } : pedido;
  const origem = base ? resolver(figuras, figuras[base]) : PADRAO;
  const { bracos, pes, ...resto } = ajuste;
  return {
    ...origem,
    ...(bracos && { braco_e: bracos, braco_d: bracos }),
    ...(pes && { pe_e: pes, pe_d: pes }),
    ...resto,
  };
}

// Quadros de uma pose: o primeiro é a pose pronta, os outros são os passos (null = passo sem imagem).
export function quadros({ figuras, poses }, id) {
  const pose = poses[id];
  if (!pose) return [];
  const pronta = resolver(figuras, pose.principal);
  const relaxado = { a: [0.45, -1, 0.05], f: [0.2, -1, 0.3] };
  return [{ figura: pronta, destaque: [] }, ...pose.passos.map((passo) => {
    if (!passo) return null;
    const [pedido, ...destaque] = passo;
    if (pedido === null) return { figura: pronta, destaque };
    if (pedido === '+pernas') return { figura: { ...pronta, braco_e: relaxado, braco_d: relaxado, asa: Math.min(pronta.asa, 0.45), cintura: 0 }, destaque };
    return { figura: resolver(figuras, pedido), destaque };
  })];
}

// Cada volume: tipo, geometria, k (suavidade da emenda), região para destaque e cor (0 pele, 1 escuro).
function volumes(f) {
  const lista = [];
  const fem = !!f.fem;
  const m = fem ? 0.86 : 1;
  const largura = fem ? 0.86 : 1;
  const elipse = (c, r, base, regiao, k = 0.025, cor = 0) => lista.push({ c, r, base, regiao, k, cor });
  const cone = (a, b, ra, rb, regiao, k = 0.025, cor = 0) => lista.push({ a, b, ra, rb, regiao, k, cor });

  const Q = rotacao(f.quadril);
  const quadril = [f.px, f.h, f.pz];
  const q = (x, y, z) => soma(quadril, aplicar(Q, [x, y, z]));
  const T = compor(Q, rotacao(f.tronco));
  const coluna = q(0, 0.13, 0);
  const t = (x, y, z) => soma(coluna, aplicar(T, [x, y, z]));
  const vac = f.cintura;
  const asa = f.asa;

  // Tronco
  const cx = fem ? 0.9 : 1;
  elipse(t(0, 0.21, -0.005), [0.142 * cx, 0.2, 0.1], T, 'tronco', 0.04);
  elipse(t(0, 0.02, -0.012 - vac * 0.012), [(0.122 - vac * 0.014) * cx, 0.15, 0.082 - vac * 0.026], T, 'abdomen', 0.05);
  for (const s of [-1, 1]) {
    const inclina = (z, x = 0, y = 0) => compor(T, rotacao([x, y * s, z * s]));
    elipse(t(s * 0.076 * cx, 0.282, 0.076), [0.082 * m, 0.058 * m, 0.042 * m], inclina(-12, 0, 16), 'peito', 0.014);
    if (fem) elipse(t(s * 0.066, 0.262, 0.092), [0.056, 0.05, 0.044], T, 'peito', 0.012, 1);
    elipse(t(s * (0.112 + asa * 0.05) * cx, 0.205, -0.035 + asa * 0.012), [(0.046 + asa * 0.014) * m, 0.15, 0.05 * m], inclina(-14 - asa * 10), 'costas', 0.03);
    elipse(t(s * 0.075 * cx, 0.31, -0.078), [0.075 * m, 0.085, 0.036 * m], inclina(-10), 'costas', 0.018);
    cone(t(s * 0.034, 0.18, -0.09), t(s * 0.034, -0.05, -0.068), 0.024, 0.032, 'lombar', 0.014);
    cone(t(s * 0.03, 0.455, -0.022), t(s * 0.15 * largura, 0.385, -0.022), 0.046 * m, 0.036 * m, 'ombros', 0.03);
    [0.145, 0.088, 0.03].forEach((y, i) => elipse(t(s * 0.034, y, 0.082 - vac * (0.02 + i * 0.014) - i * 0.005), [0.031, 0.026, 0.019], T, 'abdomen', 0.009));
    elipse(t(s * 0.03, -0.045, 0.062 - vac * 0.03), [0.03, 0.05, 0.02], T, 'abdomen', 0.014);
    elipse(t(s * (0.1 - vac * 0.014) * cx, 0.02, 0.018), [0.03, 0.085, 0.05], inclina(8), 'abdomen', 0.022);
  }

  // Cabeça e pescoço
  const C = compor(T, rotacao(f.cabeca));
  const nuca = t(0, 0.45, -0.006);
  const c = (x, y, z) => soma(nuca, aplicar(C, [x, y, z]));
  cone(t(0, 0.4, -0.02), c(0, 0.06, 0.008), 0.062 * m, 0.052 * m, 'cabeca', 0.03);
  elipse(c(0, 0.165, 0.014), [0.07, 0.09, 0.084], C, 'cabeca', 0.02);
  elipse(c(0, 0.105, 0.035), [0.051, 0.045, 0.054], C, 'cabeca', 0.02);
  elipse(c(0, 0.142, 0.1), [0.011, 0.02, 0.013], C, 'cabeca', 0.01);
  for (const s of [-1, 1]) elipse(c(s * 0.071, 0.145, 0.008), [0.01, 0.024, 0.017], C, 'cabeca', 0.008);
  elipse(c(0, 0.195, -0.004), [0.073, 0.076, 0.085], C, 'cabelo', 0.003, 1);
  if (fem) {
    elipse(c(0, 0.16, -0.055), [0.062, 0.085, 0.045], C, 'cabelo', 0.01, 1);
    elipse(c(0, 0.24, -0.075), [0.036, 0.034, 0.036], C, 'cabelo', 0.004, 1);
  }

  // Quadril, glúteos e pernas
  elipse(q(0, 0.02, 0), [0.138 * (fem ? 1.04 : 1), 0.1, 0.092], Q, 'quadril', 0.03, 1);
  const L = 0.43;
  for (const [s, pe] of [[1, f.pe_e], [-1, f.pe_d]]) {
    elipse(q(s * 0.072, -0.015, -0.062), [0.08 * (fem ? 1.08 : 1), 0.092, 0.075 * (fem ? 1.08 : 1)], Q, 'gluteos', 0.016, fem ? 0 : 1);
    const calc = f.salto ? Math.max(0.75, pe.calc ?? 0) : pe.calc ?? 0;
    const junta = q(s * 0.092, -0.01, 0);
    const frente = aplicar(rotacao([0, s * (pe.ponta ?? 10), 0]), [0, 0, 1]);
    const [joelho, tornozelo] = dobrar(junta, [s * pe.x, pe.y ?? 0.075 + calc * 0.11, pe.z], L, L, pe.joelho ? [pe.joelho[0] * s, pe.joelho[1], pe.joelho[2]] : soma(frente, [0, 0.05, 0]));
    const coxa = unir(menos(joelho, junta));
    const canela = unir(menos(tornozelo, joelho));
    let adiante = unir(soma(frente, coxa, -escalar(frente, coxa)));
    if (pe.joelho) adiante = unir(menos(joelho, mistura(junta, tornozelo, 0.5)));
    adiante = unir(soma(adiante, coxa, -escalar(adiante, coxa)));
    const fora = vezes(unir(vetorial(coxa, adiante)), -1);
    const lado = vezes(fora, escalar(fora, aplicar(Q, [s, 0, 0])) >= 0 ? 1 : -1);
    const base = [lado, vezes(coxa, -1), adiante];
    const p = (d, x, z) => soma(soma(soma(junta, coxa, d), lado, x), adiante, z);
    cone(junta, joelho, 0.078 * m, 0.047 * m, 'coxas', 0.03);
    elipse(p(0.19, 0.004, 0.036), [0.05 * m, 0.17, 0.045 * m], base, 'coxas', 0.016);
    elipse(p(0.2, 0.046, 0.012), [0.044 * m, 0.16, 0.052 * m], base, 'coxas', 0.016);
    elipse(p(0.335, -0.03, 0.026), [0.031 * m, 0.062, 0.031 * m], base, 'coxas', 0.012);
    elipse(p(0.12, -0.04, 0), [0.048 * m, 0.13, 0.058 * m], base, 'coxas', 0.025);
    elipse(p(0.22, 0.018, -0.042), [0.038 * m, 0.15, 0.04 * m], base, 'posteriores', 0.014);
    elipse(p(0.22, -0.03, -0.038), [0.034 * m, 0.15, 0.038 * m], base, 'posteriores', 0.014);
    if (!fem) cone(junta, p(0.13, 0, 0), 0.09, 0.083, 'quadril', 0.006, 1);
    elipse(soma(joelho, adiante, 0.012), [0.043, 0.048, 0.042], base, 'coxas', 0.02);

    const tras = unir(soma(vezes(adiante, -1), canela, escalar(adiante, canela)));
    const bc = [lado, vezes(canela, -1), vezes(tras, -1)];
    const n = (d, x, z) => soma(soma(soma(joelho, canela, d), lado, x), tras, z);
    cone(joelho, tornozelo, 0.045 * m, 0.03, 'panturrilhas', 0.025);
    elipse(n(0.135, -0.02, 0.032), [0.033 * m, 0.098, 0.037 * m], bc, 'panturrilhas', 0.012);
    elipse(n(0.125, 0.022, 0.028), [0.031 * m, 0.09, 0.035 * m], bc, 'panturrilhas', 0.012);
    elipse(n(0.16, 0.012, -0.018), [0.022, 0.13, 0.022], bc, 'panturrilhas', 0.015);

    const chao = pe.y === undefined ? 0.028 : Math.max(0.028, tornozelo[1] - 0.075);
    const bola = [tornozelo[0] + frente[0] * (0.125 - calc * 0.03), chao, tornozelo[2] + frente[2] * (0.125 - calc * 0.03)];
    const calcanhar = soma(tornozelo, [-frente[0] * 0.035, -0.042, -frente[2] * 0.035]);
    const sapato = f.salto ? 1 : 0;
    cone(tornozelo, soma(bola, [0, 0.006, 0]), 0.033, 0.03, 'pes', 0.02);
    cone(calcanhar, bola, 0.032, 0.029, 'pes', 0.02, sapato);
    cone(bola, soma(bola, frente, 0.055), 0.031, 0.021, 'pes', 0.015, sapato);
    if (f.salto) cone(calcanhar, [calcanhar[0], 0.012, calcanhar[2]], 0.017, 0.009, 'pes', 0.008, 1);
  }

  // Braços: `a` e `f` são direções do braço e do antebraço; `m` é o ponto da mão, com o cotovelo para `c`.
  const LB = 0.285;
  const LA = 0.25;
  const pulsos = {};
  const membros = [['e', 1], ['d', -1]].sort(([x], [y]) => /^mao/.test(f[`braco_${x}`].m) - /^mao/.test(f[`braco_${y}`].m));
  for (const [nome, s] of membros) {
    const b = f[`braco_${nome}`];
    const dir = (v) => unir(aplicar(T, [v[0] * s, v[1], v[2]]));
    const sobe = b.a ? Math.max(0, unir(b.a)[1]) : b.sobe ?? 0;
    const ombro = t(s * (0.185 + asa * 0.012) * largura, 0.365 + sobe * 0.05, -0.01);
    let cotovelo;
    let pulso;
    if (b.a) {
      cotovelo = soma(ombro, dir(b.a), LB);
      pulso = soma(cotovelo, dir(b.f), LA);
    } else {
      const alvo = b.m === 'mao_e' || b.m === 'mao_d' ? soma(pulsos[b.m.slice(-1)], aplicar(T, b.ajuste ?? [0, 0, 0.03])) : t(b.m[0] * s, b.m[1], b.m[2]);
      [cotovelo, pulso] = dobrar(ombro, alvo, LB, LA, dir(b.c ?? [1, 0, 0]));
    }
    pulsos[nome] = pulso;
    const braco = unir(menos(cotovelo, ombro));
    const ante = unir(menos(pulso, cotovelo));
    const flexao = (1 - escalar(braco, ante)) / 2;
    let dentro = soma(ante, braco, -escalar(ante, braco));
    dentro = tamanho(dentro) > 0.12 ? unir(dentro) : unir(soma(aplicar(T, [0, 0, 1]), braco, -escalar(aplicar(T, [0, 0, 1]), braco)));
    const lateral = vetorial(braco, dentro);
    const base = [lateral, vezes(braco, -1), dentro];
    const p = (d, x, z) => soma(soma(soma(ombro, braco, d), lateral, x), dentro, z);
    const fora = aplicar(T, [s, 0, 0]);
    elipse(soma(soma(ombro, braco, 0.035), fora, 0.014), [0.064 * m, 0.078 * m, 0.064 * m], base, 'ombros', 0.018);
    cone(t(s * (0.115 + asa * 0.045) * cx, 0.2, -0.035), p(0.075, 0, 0), 0.05 * m, 0.036 * m, 'costas', 0.045);
    cone(ombro, cotovelo, 0.05 * m, 0.037 * m, 'bracos', 0.025);
    elipse(p(0.155 + flexao * 0.012, 0, 0.022 + flexao * 0.02), [0.036 * m, 0.088 - flexao * 0.022, (0.031 + flexao * 0.016) * m], base, 'bracos', 0.012);
    elipse(p(0.14, 0.012, -0.026), [0.037 * m, 0.1, 0.034 * m], base, 'bracos', 0.014);
    const meio = mistura(cotovelo, pulso, 0.3);
    const bf = [lateral, vezes(ante, -1), vetorial(vezes(ante, -1), lateral).map((v) => -v)];
    cone(cotovelo, pulso, 0.036 * m, 0.025 * m, 'antebracos', 0.02);
    elipse(meio, [0.043 * m, 0.082, 0.038 * m], bf, 'antebracos', 0.018);
    const mao = b.mao ?? f.mao;
    if (mao === 'aberta') {
      elipse(soma(pulso, ante, 0.05), [0.017, 0.052, 0.036], [lateral, ante, vetorial(lateral, ante)], 'maos', 0.014);
      elipse(soma(pulso, ante, 0.115), [0.012, 0.05, 0.03], [lateral, ante, vetorial(lateral, ante)], 'maos', 0.012);
      cone(soma(pulso, ante, 0.03), soma(soma(pulso, ante, 0.075), vetorial(lateral, ante), 0.045), 0.013, 0.01, 'maos', 0.01);
    } else {
      elipse(soma(pulso, ante, 0.045), [0.034, 0.044, 0.038], [lateral, ante, vetorial(lateral, ante)], 'maos', 0.016);
    }
  }

  // Deitar e girar o corpo inteiro, depois apoiar no chão.
  const G = compor(rotacao([0, f.giro, 0]), rotacao([-f.tomba, 0, 0]));
  for (const v of lista) {
    for (const ponto of ['c', 'a', 'b']) if (v[ponto]) v[ponto] = aplicar(G, v[ponto]);
    if (v.base) v.base = compor(G, v.base);
    v.raio = v.c ? Math.max(...v.r) : Math.max(v.ra, v.rb);
    v.min = v.c ? soma(v.c, [-v.raio, -v.raio, -v.raio]) : v.a.map((x, i) => Math.min(x, v.b[i]) - v.raio);
    v.max = v.c ? soma(v.c, [v.raio, v.raio, v.raio]) : v.a.map((x, i) => Math.max(x, v.b[i]) + v.raio);
  }
  return lista;
}

function distancia(v, x, y, z) {
  if (v.c) {
    const dx = x - v.c[0], dy = y - v.c[1], dz = z - v.c[2];
    const [A, B, C] = v.base;
    const p = (dx * A[0] + dy * A[1] + dz * A[2]) / v.r[0];
    const q = (dx * B[0] + dy * B[1] + dz * B[2]) / v.r[1];
    const w = (dx * C[0] + dy * C[1] + dz * C[2]) / v.r[2];
    const k0 = Math.sqrt(p * p + q * q + w * w);
    const k1 = Math.sqrt((p * p) / (v.r[0] * v.r[0]) + (q * q) / (v.r[1] * v.r[1]) + (w * w) / (v.r[2] * v.r[2]));
    return k1 < 1e-6 ? -Math.min(...v.r) : (k0 * (k0 - 1)) / k1;
  }
  const { a, b } = v;
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const px = x - a[0], py = y - a[1], pz = z - a[2];
  const h = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1)));
  return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (v.ra + (v.rb - v.ra) * h);
}

// Malha por "surface nets": um vértice por célula cortada pela superfície.
export function malha(figura, destaque = [], passo = 0.011) {
  const lista = volumes(figura);
  const folga = 0.055;
  const min = [0, 1, 2].map((i) => Math.min(...lista.map((v) => v.min[i])) - folga);
  const max = [0, 1, 2].map((i) => Math.max(...lista.map((v) => v.max[i])) + folga);
  const [nx, ny, nz] = min.map((m, i) => Math.ceil((max[i] - m) / passo) + 1);
  const campo = new Float32Array(nx * ny * nz).fill(1);
  for (const v of lista) {
    const de = v.min.map((x, i) => Math.max(0, Math.floor((x - folga - min[i]) / passo)));
    const ate = v.max.map((x, i) => Math.min([nx, ny, nz][i] - 1, Math.ceil((x + folga - min[i]) / passo)));
    for (let k = de[2]; k <= ate[2]; k++) for (let j = de[1]; j <= ate[1]; j++) for (let i = de[0], o = i + nx * (j + ny * k); i <= ate[0]; i++, o++) {
      const d = distancia(v, min[0] + i * passo, min[1] + j * passo, min[2] + k * passo);
      const c = campo[o];
      const h = Math.max(v.k - Math.abs(c - d), 0) / v.k;
      campo[o] = Math.min(c, d) - h * h * v.k * 0.25;
    }
  }
  const amostra = (x, y, z) => {
    const fx = Math.max(0, Math.min(nx - 1.001, (x - min[0]) / passo)), fy = Math.max(0, Math.min(ny - 1.001, (y - min[1]) / passo)), fz = Math.max(0, Math.min(nz - 1.001, (z - min[2]) / passo));
    const i = fx | 0, j = fy | 0, k = fz | 0, u = fx - i, v = fy - j, w = fz - k, o = i + nx * (j + ny * k), s = nx, r = nx * ny;
    const e = (q) => campo[q] * (1 - u) + campo[q + 1] * u;
    return (e(o) * (1 - v) + e(o + s) * v) * (1 - w) + (e(o + r) * (1 - v) + e(o + r + s) * v) * w;
  };

  const vert = new Int32Array(nx * ny * nz).fill(-1);
  const pos = [];
  const idx = [];
  const salto = [1, nx, nx * ny];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = i + nx * (j + ny * k);
    let negativos = 0;
    for (let n = 0; n < 8; n++) if (campo[o + (n & 1) + (n >> 1 & 1) * nx + (n >> 2) * nx * ny] < 0) negativos++;
    if (negativos === 0 || negativos === 8) continue;
    let sx = 0, sy = 0, sz = 0, total = 0;
    for (let n = 0; n < 8; n++) for (let e = 0; e < 3; e++) {
      if (n >> e & 1) continue;
      const a = campo[o + (n & 1) + (n >> 1 & 1) * nx + (n >> 2) * nx * ny];
      const b = campo[o + (n & 1) + (n >> 1 & 1) * nx + (n >> 2) * nx * ny + salto[e]];
      if (a < 0 === b < 0) continue;
      const t = a / (a - b);
      sx += (n & 1) + (e === 0 ? t : 0); sy += (n >> 1 & 1) + (e === 1 ? t : 0); sz += (n >> 2) + (e === 2 ? t : 0); total++;
    }
    vert[o] = pos.length / 3;
    pos.push(min[0] + (i + sx / total) * passo, min[1] + (j + sy / total) * passo, min[2] + (k + sz / total) * passo);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = i + nx * (j + ny * k);
    for (let e = 0; e < 3; e++) {
      const dentro = campo[o] < 0;
      if (dentro === campo[o + salto[e]] < 0) continue;
      const u = salto[(e + 1) % 3], v = salto[(e + 2) % 3];
      const [a, b, c, d] = [vert[o], vert[o - u], vert[o - u - v], vert[o - v]];
      if (dentro) idx.push(a, b, c, a, c, d);
      else idx.push(a, c, b, a, d, c);
    }
  }

  const n = pos.length / 3;
  const dados = new Float32Array(n * 9); // posição, normal, escuro, destaque, oclusão
  const marcados = new Set(destaque);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
    const e = passo * 0.8;
    const g = unir([amostra(x + e, y, z) - amostra(x - e, y, z), amostra(x, y + e, z) - amostra(x, y - e, z), amostra(x, y, z + e) - amostra(x, y, z - e)]);
    const perto = [1, 1, 1, 1]; // pele, escuro, marcado, não marcado
    for (const v of lista) {
      if (x < v.min[0] - 0.04 || x > v.max[0] + 0.04 || y < v.min[1] - 0.04 || y > v.max[1] + 0.04 || z < v.min[2] - 0.04 || z > v.max[2] + 0.04) continue;
      const d = distancia(v, x, y, z);
      perto[v.cor] = Math.min(perto[v.cor], d);
      const grupo = marcados.has(v.regiao) ? 2 : 3;
      perto[grupo] = Math.min(perto[grupo], d);
    }
    const passa = (d, l) => Math.max(0, Math.min(1, 0.5 + d / l));
    let oclusao = 0;
    for (const r of [0.018, 0.045]) oclusao += Math.max(0, Math.min(1, amostra(x + g[0] * r, y + g[1] * r, z + g[2] * r) / r)) / 2;
    dados.set([x, y, z, ...g, passa(perto[0] - perto[1], 0.004), marcados.size ? passa(perto[3] - perto[2], 0.008) : 0, oclusao], i * 9);
  }
  return { dados, indices: new Uint32Array(idx), min, max };
}

const VERTICE = `#version 300 es
in vec3 p; in vec3 n; in vec3 c; uniform float giro, zoom, prop; uniform vec3 centro; out vec3 vn, vc;
void main() {
  float s = sin(giro), k = cos(giro); mat3 r = mat3(k, 0, -s, 0, 1, 0, s, 0, k);
  vec3 q = r * (p - centro); vn = r * n; vc = c;
  float w = 6.0 - q.z;
  gl_Position = vec4(q.x * zoom * 6.0 / prop, (q.y + q.z * 0.07) * zoom * 6.0, -q.z * 0.2 * w, w);
}`;
const FRAGMENTO = `#version 300 es
precision highp float; in vec3 vn, vc; out vec4 cor;
uniform vec3 pele, sombra, claro, escuro, marca;
void main() {
  vec3 n = normalize(vn);
  float luz = 0.5 + 0.5 * dot(n, normalize(vec3(-0.45, 0.75, 0.6)));
  float brilho = pow(max(dot(n, normalize(vec3(-0.3, 0.55, 0.9))), 0.0), 14.0);
  float ao = smoothstep(0.25, 1.0, vc.z);
  float tom = luz * mix(0.35, 1.0, ao);
  vec3 corpo = mix(pele, marca, vc.y);
  vec3 c = mix(sombra, corpo, smoothstep(0.12, 0.72, tom));
  c = mix(c, claro, brilho * 0.45 * ao * (1.0 - vc.y * 0.5));
  vec3 roupa = mix(escuro, sombra, smoothstep(0.55, 1.0, tom) * 0.5);
  roupa = mix(roupa, c, vc.y * 0.85);
  cor = vec4(mix(c, roupa, vc.x), 1.0);
}`;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

// Desenha uma malha no canvas. Devolve null quando o aparelho não tem WebGL2.
export function visor(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true });
  if (!gl) return null;
  const prog = gl.createProgram();
  for (const [tipo, fonte] of [[gl.VERTEX_SHADER, VERTICE], [gl.FRAGMENT_SHADER, FRAGMENTO]]) {
    const sh = gl.createShader(tipo);
    gl.shaderSource(sh, fonte);
    gl.compileShader(sh);
    gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  const u = (nome) => gl.getUniformLocation(prog, nome);
  const cores = { pele: '#cdb9a6', sombra: '#6b4a45', claro: '#f8f1de', escuro: '#2a1216', marca: '#ff7a1f' };
  for (const [nome, h] of Object.entries(cores)) gl.uniform3fv(u(nome), hex(h));
  gl.enable(gl.DEPTH_TEST);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  ['p', 'n', 'c'].forEach((nome, i) => {
    const l = gl.getAttribLocation(prog, nome);
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 36, i * 12);
  });
  let atual;
  const v = {
    giro: 0,
    mostrar(m) {
      atual = m;
      gl.bufferData(gl.ARRAY_BUFFER, m.dados, gl.STATIC_DRAW);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.indices, gl.STATIC_DRAW);
      v.desenhar();
    },
    desenhar() {
      if (!atual) return;
      const { min, max } = atual;
      const prop = canvas.width / canvas.height;
      const centro = min.map((x, i) => (x + max[i]) / 2);
      const raio = Math.max((max[1] - min[1]) / 2, Math.hypot(max[0] - centro[0], v.livre ? max[2] - centro[2] : 0) / prop);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(u('giro'), v.giro);
      gl.uniform1f(u('zoom'), 0.97 / raio);
      gl.uniform1f(u('prop'), prop);
      gl.uniform3fv(u('centro'), centro);
      gl.drawElements(gl.TRIANGLES, atual.indices.length, gl.UNSIGNED_INT, 0);
    },
    fechar() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
  return v;
}
