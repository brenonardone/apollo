// Lê data/poses3d.json: figuras com herança, músculos por grupo e etapas de cada pose.
export const ETAPAS = ['Pés', 'Pernas', 'Tronco', 'Braços', 'Expressão corporal'];

// Junta uma figura com a sua base. Braços e pés em par substituem os de cada lado.
export function figura(dados, f) {
  const d = typeof f === 'string' ? dados.figuras[f] : f;
  if (!d) throw new Error(`figura inexistente: ${f}`);
  const { base, ...resto } = d;
  if (!base) return resto;
  const b = { ...figura(dados, base) };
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
  const { quadril, tronco, cabeca, vacuo, dorsal, bracos, braco_e, braco_d, estica, ...pes } = fim;
  const solto = figura(dados, d.corpo === 'mulher' ? 'bracos-soltos-mulher' : 'bracos-soltos');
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
