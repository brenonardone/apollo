// Lê data/poses3d.json: figuras com herança, músculos por grupo e etapas de cada pose.
export const ETAPAS = ['Pés', 'Pernas', 'Tronco', 'Braços', 'Expressão corporal'];

// Junta uma figura com a sua base. Braços e pés em par substituem os de cada lado.
export function figura(dados, f) {
  const d = typeof f === 'string' ? dados.figuras[f] : f;
  if (!d) throw new Error(`figura inexistente: ${f}`);
  const { base, ...resto } = d;
  if (!base) return resto;
  const b = { ...figura(dados, base) };
  if (resto.bracos || resto.braco_e || resto.braco_d) delete b.outro;
  if (resto.bracos) { delete b.braco_e; delete b.braco_d; }
  if (resto.pes) { delete b.pe_e; delete b.pe_d; }
  return { ...b, ...resto };
}

export const musculosDe = (dados, grupos) => grupos.flatMap((g) => dados.grupos[g]);

// Cada etapa: { nome, texto, pose, musculos }; sequências não têm nome. "passos" são os textos da ficha em data/poses.json.
export function etapasDe(dados, id, passos) {
  const d = dados.poses[id];
  if (d.quadros) {
    return passos.map((texto, i) => {
      const [f, ...grupos] = d.quadros[i] ?? [];
      return { nome: null, texto, pose: figura(dados, f ?? d.figura), musculos: musculosDe(dados, grupos) };
    });
  }
  const fim = figura(dados, d.figura);
  const { quadril, tronco, cabeca, vacuo, dorsal, bracos, braco_e, braco_d, outro, estica, ...pes } = fim;
  const solto = figura(dados, fim.altura ? 'bracos-soltos-avanco' : d.corpo === 'mulher' ? 'bracos-soltos-mulher' : 'bracos-soltos');
  const pernas = estica ? { ...pes, estica } : pes;
  const corpo = { ...pernas, ...(quadril && { quadril }), ...(tronco && { tronco }), ...(vacuo && { vacuo }) };
  const { cabeca: _, ...semRosto } = fim;
  const poses = [{ ...pes, ...solto }, { ...pernas, ...solto }, { ...corpo, ...solto }, semRosto, fim];
  const grupos = [d.pes ?? ['panturrilhas'], d.pernas ?? ['coxas', 'panturrilhas'], d.tronco ?? ['abdômen'], d.bracos ?? d.principais, []];
  return ETAPAS.map((nome, i) => ({ nome, texto: d.etapas[i], pose: poses[i], musculos: musculosDe(dados, grupos[i]) }));
}

// Tudo o que as imagens mostram: a pose pronta e depois cada etapa. "palco" é o enquadramento.
export function quadrosDe(dados, id, passos) {
  const d = dados.poses[id];
  const fim = figura(dados, d.figura);
  return [{ pose: fim, musculos: [], palco: fim }, ...etapasDe(dados, id, passos).map((e) => ({ ...e, palco: d.quadros ? e.pose : fim }))];
}

const lados = (f) => [f.braco_e ?? f.bracos, f.braco_d ?? f.bracos];

// Adapta ao outro corpo uma figura feita para um deles. "outro" traz os braços já acertados para ele;
// sem isso, vale a regra geral: o feminino tem a cintura mais estreita e a nuca mais baixa.
export function noOutroCorpo({ outro, ...f }, corpo) {
  if (outro) {
    if (outro.braco_e) delete f.bracos;
    return { ...f, ...outro };
  }
  const [largura, nuca] = corpo === 'mulher' ? [0.78, -0.07] : [1 / 0.78, 0.07];
  const braco = (b) => {
    if (!b?.m || b.em === 'mao') return b;
    const [x, y, z] = b.m;
    return { ...b, m: b.em === 'head' ? [x, y + nuca, z] : x > 0.14 ? [x * largura, y, z] : b.m };
  };
  const novo = { ...f };
  for (const k of ['bracos', 'braco_e', 'braco_d']) if (f[k]) novo[k] = braco(f[k]);
  return novo;
}

// Por onde os braços passam quando uma das mãos sai do corpo ou chega nele: pelas costas, pelo lado ou pela frente.
const atras = (b) => (b.m ? !b.em && b.m[2] < -0.1 : b.braco[2] < -0.3 && b.antebraco[2] < 0);
const noQuadril = (b) => b.m && !b.em && b.mao < 0.5;
const DESVIO = {
  aberto: { braco: [1, -0.4, -0.05], antebraco: [1, -0.55, 0.12], escapula: [0, 0, 4], punho: [0, 0, 0], mao: 0.4 },
  costas: { braco: [1, -0.45, -0.55], antebraco: [0.8, -0.6, -0.55], escapula: [0, 0, 4], punho: [0, 0, 0], mao: 0.4 },
  lado: { braco: [1, -0.5, -0.1], antebraco: [0.7, -0.7, 0.45], escapula: [0, 0, 4], punho: [0, 5, 0], mao: 0.3 },
  frente: { braco: [0.95, -0.7, 0.25], antebraco: [0.25, -0.45, 1], escapula: [0, 0, 4], punho: [0, 5, 0], mao: 0.4 },
};

// Pose de passagem entre duas figuras: gira com um pé no ar e afasta do tronco os braços que estavam apoiados.
// Devolve undefined quando dá para ir direto.
export function passagem(de, para) {
  let giro = ((((para.giro ?? 0) - (de.giro ?? 0)) % 360) + 360) % 360;
  if (giro > 180) giro -= 360;
  const todos = [...lados(de), ...lados(para)];
  const apoiado = todos.some((b) => b.m);
  // Das costas para a frente do corpo, ou o contrário, os braços abrem por completo.
  const volta = todos.some(atras) && [de, para].every((f) => lados(f).some((b) => b.m));
  const desvio = DESVIO[volta ? 'aberto' : todos.some(atras) ? 'costas' : todos.some(noQuadril) ? 'lado' : 'frente'];
  if (Math.abs(giro) < 40 && !apoiado) return undefined;
  const { deitado, pes, pe_e, pe_d, bracos, braco_e, braco_d, ...tronco } = para;
  const [chao, ar] = [{ x: 0.15, z: 0, ponta: 18 }, { x: 0.15, z: 0.1, ponta: 18, y: 0.1, calcanhar: 35 }];
  const gira = Math.abs(giro) >= 40;
  const parado = !gira && ['pes', 'pe_e', 'pe_d'].every((k) => JSON.stringify(de[k]) === JSON.stringify(para[k]));
  // Para ajoelhar ou levantar, passa por um avanço com os pés já no lugar.
  const deJoelhos = [para, de].find((f) => f.pe_e?.joelho || f.pe_d?.joelho);
  const avanco = (pe) => (pe.joelho ? { x: pe.x, z: pe.z * 0.8, ponta: 0, calcanhar: 50 } : pe);
  return {
    ...tronco,
    solta: lados(de).some((b) => b.em === 'head' || b.em === 'mao'),
    peso: volta ? [lados(de).some((b) => b.em === 'mao') && !lados(de).some(atras) ? 1 : 5, 5] : undefined,
    chega: lados(para).some((b) => b.m && (!b.em || b.em === 'spine_03')),
    giro: (de.giro ?? 0) + giro / 2,
    ...(parado ? { ...(pes && { pes }), ...(pe_e && { pe_e }), ...(pe_d && { pe_d }) } : deJoelhos ? { pe_e: avanco(deJoelhos.pe_e), pe_d: avanco(deJoelhos.pe_d), altura: undefined, estica: 0.93 }
      : { pe_e: gira && giro > 0 ? ar : chao, pe_d: gira && giro < 0 ? ar : chao }),
    ...(apoiado ? { bracos: desvio }
      : { braco_e: lados(para)[0], braco_d: lados(para)[1] }),
  };
}
