// Estátua 3D do Apollo: um corpo único com esqueleto, posado por direções de braços, pernas e tronco.
// Eixos: y para cima, z para onde o atleta olha, x positivo é o lado esquerdo dele. Medidas em metros.
import {
  ACESFilmicToneMapping, AmbientLight, BackSide, BoxGeometry, CircleGeometry, Color, DirectionalLight, LatheGeometry, Euler, GLTFLoader, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, NearestFilter, NoColorSpace, OrbitControls, PCFShadowMap, PerspectiveCamera, PMREMGenerator, Quaternion, Scene,
  SRGBColorSpace, TextureLoader, Vector2, Vector3, WebGLRenderer,
} from './three.min.js';

const GRAU = Math.PI / 180;
const v3 = (a) => new Vector3(...a);
const girar = ([x = 0, y = 0, z = 0] = []) => new Quaternion().setFromEuler(new Euler(x * GRAU, y * GRAU, z * GRAU, 'YXZ'));
const espelho = ([x = 0, y = 0, z = 0] = []) => [x, -y, -z];

// Orientação que leva o par (eixo, apoio) do repouso ao par desejado.
function base(eixo, apoio) {
  const a = eixo.clone().normalize();
  const c = new Vector3().crossVectors(a, apoio).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(a, new Vector3().crossVectors(c, a), c));
}
const levar = (e0, p0, e1, p1) => base(e1, p1).multiply(base(e0, p0).invert());

// Traduz uma pose (direções fáceis de escrever) em rotações de ossos.
// Braço: por direções (braco, antebraco) ou pelo pulso (m, no corpo em repouso; em = osso de referência ou "mao").
function resolver(pose, rep) {
  const mundo = {};
  const pos = {};
  let erguer = 0; // quanto os braços sobem, para juntar o deltoide
  let flexao = 0; // quanto os cotovelos dobram, para o pico do bíceps
  const { P, pai } = rep;
  const seguir = (nome, q) => {
    const p = pai[nome];
    mundo[nome] = q ?? (p ? mundo[p].clone() : new Quaternion());
    pos[nome] = p ? P[nome].clone().sub(P[p]).applyQuaternion(mundo[p]).add(pos[p]) : P[nome].clone();
  };
  const local = (nome, e) => seguir(nome, mundo[pai[nome]].clone().multiply(girar(e)));
  const lados = [['l', 1], ['r', -1]];

  seguir('Root');
  mundo.pelvis = girar(pose.quadril);
  // Pés primeiro: a altura do quadril sai do quanto as pernas esticam.
  const pes = lados.map(([lado, s]) => {
    const n = (nome) => `${nome}_${lado}`;
    const pe = pose.pes ?? pose[lado === 'l' ? 'pe_e' : 'pe_d'];
    const giroPe = girar([0, s * pe.ponta, 0]);
    const qPe = giroPe.clone().multiply(girar([pe.calcanhar ?? 0, 0, 0]));
    const bola = v3([s * pe.x, P[n('ball')].y - rep.chao + (pe.y ?? 0), pe.z]);
    const alvo = P[n('foot')].clone().sub(P[n('ball')]).applyQuaternion(qPe).add(bola);
    const [l1, l2] = [P[n('calf')].distanceTo(P[n('thigh')]), P[n('foot')].distanceTo(P[n('calf')])];
    return { lado, s, n, pe, giroPe, qPe, alvo, l1, l2 };
  });
  const [px, pz] = [pose.x ?? 0, pose.z ?? 0];
  const altura = pose.altura ?? Math.min(...pes.map(({ n, alvo, l1, l2 }) => {
    const o = P[n('thigh')].clone().sub(P.pelvis).applyQuaternion(mundo.pelvis);
    const r = (l1 + l2) * (pose.estica ?? 0.992);
    return alvo.y + Math.sqrt(Math.max(0.01, r * r - (alvo.x - px - o.x) ** 2 - (alvo.z - pz - o.z) ** 2)) - o.y;
  }));
  pos.pelvis = new Vector3(px, altura, pz);
  const terco = (pose.tronco ?? [0, 0, 0]).map((g) => g / 3);
  for (const n of ['spine_01', 'spine_02', 'spine_03']) local(n, terco);
  const meia = (pose.cabeca ?? [0, 0, 0]).map((g) => g / 2);
  local('neck_01', meia);
  local('head', meia);

  const braco = ([lado, s]) => {
    const n = (nome) => `${nome}_${lado}`;
    const b = pose[lado === 'l' ? 'braco_e' : 'braco_d'] ?? pose.bracos;
    const dir = (d) => v3([d[0] * s, d[1], d[2]]).normalize().applyQuaternion(mundo.spine_03);
    local(n('clavicle'), s > 0 ? b.escapula : espelho(b.escapula));
    const u0 = P[n('lowerarm')].clone().sub(P[n('upperarm')]);
    const f0 = P[n('hand')].clone().sub(P[n('lowerarm')]);
    const [l1, l2] = [u0.length(), f0.length()];
    u0.normalize();
    f0.normalize();
    let u1, f1;
    if (b.m) {
      const ombro = P[n('upperarm')].clone().sub(P[n('clavicle')]).applyQuaternion(mundo[n('clavicle')]).add(P[n('clavicle')].clone().sub(P.spine_03).applyQuaternion(mundo.spine_03).add(pos.spine_03));
      const em = b.em === 'coxa' ? n('thigh') : b.em ?? 'pelvis';
      const alvo = em === 'mao'
        ? dir(b.m).multiplyScalar(v3(b.m).length()).add(pos[`hand_${lado === 'l' ? 'r' : 'l'}`])
        : v3([b.m[0] * s, b.m[1], b.m[2]]).sub(P[em]).applyQuaternion(mundo[em]).add(pos[em]);
      const reto = alvo.sub(ombro);
      const d = Math.min(reto.length(), (l1 + l2) * 0.995);
      reto.normalize();
      const c = dir(b.cotovelo);
      c.addScaledVector(reto, -c.dot(reto)).normalize();
      const a = (d * d + l1 * l1 - l2 * l2) / (2 * d);
      u1 = reto.clone().multiplyScalar(a).addScaledVector(c, Math.sqrt(Math.max(0, l1 * l1 - a * a)));
      f1 = reto.multiplyScalar(d).sub(u1).normalize();
      u1.normalize();
    } else [u1, f1] = [dir(b.braco), dir(b.antebraco)];
    erguer += Math.min(1, Math.max(0, u1.clone().applyQuaternion(mundo.spine_03.clone().invert()).y + 0.45) / 0.55) / 2;
    flexao += (0.35 - u1.dot(f1)) / 1.1 / 2;
    const cheio = levar(u0, f0, u1, f1);
    const clav = mundo[n('clavicle')];
    const arco = new Quaternion().setFromUnitVectors(u0.clone().applyQuaternion(clav), u1).multiply(clav);
    seguir(n('upperarm'), arco.clone().slerp(cheio, 0.4));
    seguir(n('upperarm_twist'), cheio);
    const ante = new Quaternion().setFromUnitVectors(f0.clone().applyQuaternion(cheio), f1).multiply(cheio);
    seguir(n('lowerarm'), ante);
    const palma = rep.palma[lado];
    const eixo = rep.nos[lado];
    if (b.dedos) {
      // Mão com direção própria: o antebraço acompanha a torção.
      const qMao = levar(rep.mao[lado].dedo, palma, dir(b.dedos), dir(b.palma));
      const dif = qMao.clone().multiply(ante.clone().invert());
      if (dif.w < 0) dif.set(-dif.x, -dif.y, -dif.z, -dif.w);
      const torce = 2 * Math.atan2(dif.x * f1.x + dif.y * f1.y + dif.z * f1.z, dif.w);
      seguir(n('lowerarm_twist'), new Quaternion().setFromAxisAngle(f1, torce * 0.85).multiply(ante));
      seguir(n('hand'), qMao);
    } else {
      seguir(n('lowerarm_twist'), new Quaternion().setFromAxisAngle(f1, (b.punho?.[0] ?? 0) * s * GRAU).multiply(ante));
      const [, dobra = 0, desvio = 0] = b.punho ?? [];
      seguir(n('hand'), mundo[n('lowerarm_twist')].clone()
        .multiply(new Quaternion().setFromAxisAngle(eixo, dobra * GRAU)).multiply(new Quaternion().setFromAxisAngle(palma, desvio * s * GRAU)));
    }
    const fecha = b.mao ?? 0.25;
    for (const dedo of ['index', 'middle', 'ring', 'pinky']) {
      [74, 84, 40].forEach((g, i) => {
        const nome = n(`${dedo}_0${i + 1}`);
        seguir(nome, mundo[pai[nome]].clone().multiply(new Quaternion().setFromAxisAngle(eixo, g * fecha * GRAU)));
      });
    }
    // Polegar por direções: base, meio e ponta cruzando por cima dos dedos.
    [[0.7, 0.6, 0.35], [0.5, 0.45, -0.75], [0.15, 0.1, -1]].forEach((d, i) => {
      const nome = n(`thumb_0${i + 1}`);
      const { dedo, dentro, raio } = rep.mao[lado];
      const alvoP = new Vector3().addScaledVector(dedo, d[0]).addScaledVector(dentro, d[1]).addScaledVector(raio, d[2]).normalize();
      const q = new Quaternion().slerp(new Quaternion().setFromUnitVectors(rep.polegar[lado][i], alvoP), fecha);
      seguir(nome, mundo[n('hand')].clone().multiply(q));
    });
  };
  // Pernas: o pé fica plantado e o joelho se ajusta.
  for (const { s, n, pe, giroPe, qPe, alvo, l1, l2 } of pes) {
    seguir(n('thigh'));
    const quadril = pos[n('thigh')];
    const reto = alvo.clone().sub(quadril);
    const dist = Math.min(reto.length(), (l1 + l2) * 0.9995);
    reto.normalize();
    const frente = pe.joelho ? v3([pe.joelho[0] * s, pe.joelho[1], pe.joelho[2]]).normalize() : new Vector3(0, 0, 1).applyQuaternion(giroPe);
    const polo = frente.clone().addScaledVector(reto, -frente.dot(reto)).normalize();
    const a = (dist * dist + l1 * l1 - l2 * l2) / (2 * dist);
    const joelho = quadril.clone().addScaledVector(reto, a).addScaledVector(polo, Math.sqrt(Math.max(0, l1 * l1 - a * a)));
    // A frente da coxa e da canela segue o joelho; a do pé inverteria com a coxa na horizontal.
    const z = new Vector3(0, 0, 1);
    const coxa0 = P[n('calf')].clone().sub(P[n('thigh')]);
    const canela0 = P[n('foot')].clone().sub(P[n('calf')]);
    seguir(n('thigh'), levar(coxa0, z, joelho.clone().sub(quadril), polo));
    seguir(n('calf'), levar(canela0, z, alvo.clone().sub(joelho), polo));
    seguir(n('foot'), qPe);
    seguir(n('ball'), giroPe.clone().multiply(girar([(pe.calcanhar ?? 0) * 0.15, 0, 0])));
  }
  // Quem se apoia na outra mão vem depois.
  (pose.braco_e?.em === 'mao' ? [...lados].reverse() : lados).forEach(braco);
  const ossos = {};
  for (const nome of Object.keys(mundo)) ossos[nome] = pai[nome] ? mundo[pai[nome]].clone().invert().multiply(mundo[nome]) : mundo[nome];
  // Giro do corpo inteiro no palco; "deitado" põe as costas no chão.
  const vira = girar([0, pose.giro ?? 0, 0]);
  if (pose.deitado) vira.multiply(girar([-90, 0, 0]));
  ossos.pelvis = vira.clone().multiply(ossos.pelvis);
  const sobe = new Vector3(0, pose.deitado ? 0.197 : 0, 0);
  const centro = pose.deitado ? new Vector3(0, 0, altura).applyQuaternion(girar([0, pose.giro ?? 0, 0])) : new Vector3();
  const noPalco = (p) => p.clone().applyQuaternion(vira).add(sobe).add(centro);
  const pontos = ['head', 'hand_l', 'hand_r', 'middle_03_l', 'middle_03_r', 'foot_l', 'foot_r', 'calf_l', 'calf_r', 'lowerarm_l', 'lowerarm_r'].map((o) => [o, noPalco(pos[o])]);
  const topo = Math.max(...pontos.map(([o, p]) => p.y + (o === 'head' ? (pose.deitado ? 0.1 : 0.2) : 0.05)));
  const raio = Math.max(...pontos.map(([, p]) => Math.hypot(p.x, p.z))) + (pose.deitado ? 0.15 : 0);
  // Raio do chão que a pose ocupa, para o pedestal.
  const piso = Math.max(...pontos.map(([, p]) => (p.y < 0.4 ? Math.hypot(p.x, p.z) : 0)));
  return { ossos, flexao, erguer, piso, topo, raio, pelve: noPalco(pos.pelvis).sub(pos.Root) };
}

function repouso(corpo) {
  const P = {};
  const pai = {};
  for (const o of corpo.skeleton.bones) {
    P[o.name] = o.getWorldPosition(new Vector3());
    pai[o.name] = o.parent?.isBone ? o.parent.name : null;
  }
  const rep = { P, pai, palma: {}, nos: {}, polegar: {}, mao: {}, chao: Infinity };
  const y = corpo.geometry.attributes.position;
  for (let i = 0; i < y.count; i++) rep.chao = Math.min(rep.chao, y.getY(i));
  for (const [l, s] of [['l', 1], ['r', -1]]) {
    const dedo = P[`middle_02_${l}`].clone().sub(P[`middle_01_${l}`]).normalize();
    const nos = P[`index_01_${l}`].clone().sub(P[`pinky_01_${l}`]).normalize();
    rep.palma[l] = new Vector3().crossVectors(dedo, nos).multiplyScalar(s).normalize();
    // Girar em torno dos nós fecha os dedos em direção à palma.
    rep.nos[l] = new Vector3().crossVectors(dedo, rep.palma[l]).normalize();
    rep.mao[l] = { dedo, raio: nos, dentro: new Vector3().crossVectors(rep.nos[l], dedo).normalize() };
    const ponto = [1, 2, 3].map((i) => P[`thumb_0${i}_${l}`]);
    const [d1, d2] = [ponto[1].clone().sub(ponto[0]).normalize(), ponto[2].clone().sub(ponto[1]).normalize()];
    rep.polegar[l] = [d1, d2, d2];
  }
  return rep;
}

// Estúdio usado só nos reflexos do bronze.
function estudio(renderer) {
  const cena = new Scene();
  cena.add(new Mesh(new BoxGeometry(12, 12, 12), new MeshBasicMaterial({ color: new Color(0.018, 0.013, 0.013), side: BackSide })));
  const painel = (cor, forca, tam, onde) => {
    const m = new Mesh(new BoxGeometry(...tam), new MeshBasicMaterial({ color: new Color(cor).multiplyScalar(forca) }));
    m.position.set(...onde);
    m.lookAt(0, 0, 0);
    cena.add(m);
  };
  // Simétrico em meia-volta: a estátua fica bem iluminada de qualquer lado.
  for (const k of [1, -1]) {
    painel('#fff1da', 11, [1.5, 3.4, 0.1], [-4.2 * k, 3, 3.4 * k]);
    painel('#f8f1de', 1.1, [0.8, 4.5, 0.1], [4.8 * k, 1.2, 2.6 * k]);
  }
  painel('#fff1da', 5, [2.6, 0.9, 0.1], [0, 5.6, 0.01]);
  const gerador = new PMREMGenerator(renderer);
  const { texture } = gerador.fromScene(cena, 0.03);
  gerador.dispose();
  return texture;
}

function bronze(texturas, uniformes) {
  const m = new MeshStandardMaterial({ color: '#80604a', metalness: 0.94, roughness: 0.36, normalMap: texturas.relevo, normalScale: new Vector2(1, 1), envMapIntensity: 0.9 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniformes);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRepouso;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRepouso = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vRepouso;
        uniform sampler2D mapa, musculos;
        float acaso(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float mancha(vec3 x) {
          vec3 i = floor(x), f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(acaso(i), acaso(i + vec3(1, 0, 0)), f.x), mix(acaso(i + vec3(0, 1, 0)), acaso(i + vec3(1, 1, 0)), f.x), f.y),
            mix(mix(acaso(i + vec3(0, 0, 1)), acaso(i + vec3(1, 0, 1)), f.x), mix(acaso(i + vec3(0, 1, 1)), acaso(i + vec3(1, 1, 1)), f.x), f.y), f.z);
        }
        uniform float destaque[64];
        uniform float mostrar, contrair, bermuda;
        uniform vec3 corPrincipal, corConjunto, corSunga;
        vec2 marca(vec2 uv) {
          vec2 t = vec2(textureSize(musculos, 0)), p = uv * t - 0.5, f = fract(p), r = vec2(0.0);
          ivec2 b = ivec2(floor(p));
          for (int k = 0; k < 4; k++) {
            ivec2 o = ivec2(k & 1, k >> 1);
            int id = int(texelFetch(musculos, clamp(b + o, ivec2(0), ivec2(t) - 1), 0).r * 255.0 + 0.5);
            float d = id < 64 ? destaque[id] : 0.0, w = (o.x == 1 ? f.x : 1.0 - f.x) * (o.y == 1 ? f.y : 1.0 - f.y);
            r += w * vec2(d > 1.5 ? 1.0 : 0.0, d > 0.5 && d < 1.5 ? 1.0 : 0.0);
          }
          return r;
        }
        float sulco, tecido, patina; vec2 foco;`)
      .replace('#include <map_fragment>', `
        vec4 dadosPele = texture2D(mapa, vNormalMapUv);
        foco = marca(vNormalMapUv);
        sulco = smoothstep(0.5, 0.95, dadosPele.r);
        float crista = smoothstep(0.5, 0.2, dadosPele.r);
        tecido = max(smoothstep(0.49, 0.53, dadosPele.g) * (1.0 - bermuda), smoothstep(0.49, 0.53, dadosPele.b) * bermuda);
        float tensao = contrair * foco.x;
        // Pátina: o bronze escurece nas dobras e em manchas largas, e fica polido nas partes altas.
        patina = clamp(sulco * (0.75 + tensao * 0.25) + (mancha(vRepouso * 9.0) * 0.6 + mancha(vRepouso * 31.0) * 0.4 - 0.45) * 0.9, 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.42, 0.42, 0.46), patina);
        diffuseColor.rgb *= 1.0 + 0.28 * crista * (1.0 - patina);
        diffuseColor.rgb = mix(diffuseColor.rgb, corPrincipal * mix(1.0, 0.45, sulco), foco.x * mostrar * 0.8);
        diffuseColor.rgb = mix(diffuseColor.rgb, corConjunto * mix(1.0, 0.45, sulco), foco.y * mostrar * 0.55);
        diffuseColor.rgb = mix(diffuseColor.rgb, corSunga, tecido);`)
      .replace('#include <roughnessmap_fragment>', `
        float roughnessFactor = mix(roughness + sulco * 0.18 + patina * 0.14 + (mancha(vRepouso * 140.0) - 0.5) * 0.1 - contrair * foco.x * 0.06, 0.95, tecido);`)
      .replace('#include <metalnessmap_fragment>', `
        float metalnessFactor = mix(mix(metalness, 0.35, max(foco.x, foco.y) * mostrar), 0.0, tecido);`)
      .replace('#include <normal_fragment_maps>', `
        vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0;
        mapN.xy *= normalScale * (1.0 + contrair * foco.x * 0.9) * (1.0 - tecido * bermuda * 0.9);
        normal = normalize(tbn * mapN);`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        float fecho = 1.0 - sulco * 0.6 * (1.0 - tecido);
        reflectedLight.indirectSpecular *= fecho;
        reflectedLight.indirectDiffuse *= fecho;`);
  };
  return m;
}

// O modelo vai compactado; alguns servidores já entregam descompactado.
async function lerCorpo(endereco) {
  const r = await fetch(endereco);
  if (!r.ok) throw new Error(`modelo ${r.status}`);
  const dados = await r.arrayBuffer();
  const [a, b] = new Uint8Array(dados, 0, 2);
  if (a !== 0x1f || b !== 0x8b) return dados;
  return new Response(new Blob([dados]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

const suave = (t) => t * t * t * (t * (6 * t - 15) + 10);
const PARTES = [[/^(Root|pelvis|thigh|calf|foot|ball)/, 0, 0.8], [/^(spine|clavicle)/, 0.06, 0.88], [/^(neck|head)/, 0.16, 1], [/^(upperarm)/, 0.08, 0.92], [/./, 0.14, 1]];
// Quem estava com a mão na cabeça ou na outra mão solta primeiro o antebraço e a mão, para não raspar no corpo.
// Quem vai apoiar a mão no quadril faz o mesmo na chegada.
const SOLTAR = [[/^(lowerarm|hand|thumb|index|middle|ring|pinky)/, 0, 0.84], [/^upperarm/, 0.16, 1]];
const BRACO = /^(clavicle|upperarm|lowerarm|hand|thumb|index|middle|ring|pinky)/;
const trecho = (g, de, ate) => suave(Math.min(1, Math.max(0, (g - de) / (ate - de))));
const parte = (g, nome, solta, chega) => {
  const t = trecho(g, ...PARTES.find(([r]) => r.test(nome)).slice(1));
  const s = (solta || chega) && SOLTAR.find(([r]) => r.test(nome));
  if (!s) return t;
  const antes = trecho(g, ...s.slice(1));
  const meia = trecho(g, 0.35, 0.65);
  return t + (antes - t) * ((solta ? 1 - meia : 0) + (chega ? meia : 0));
};
const VISTAS = { frente: 0, lado: 90, costas: 180 };

export async function criarBoneco(canvas, { corpo: tipo = 'homem', roupa = 'sunga', aoMudarVista } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const url = (nome) => new URL(nome, import.meta.url).href;
  const carregador = new TextureLoader();
  const prefixo = tipo === 'mulher' ? 'mulher-' : '';
  const textura = async (nome, ajuste = {}) => {
    const t = await carregador.loadAsync(url(prefixo + nome));
    return Object.assign(t, { flipY: false, colorSpace: NoColorSpace, ...ajuste });
  };
  const [gltf, relevo, mapa, musculos] = await Promise.all([
    lerCorpo(url(`${prefixo}corpo.glb.gz`)).then((b) => new GLTFLoader().parseAsync(b, '')), textura('relevo.webp', { anisotropy: 4 }), textura('mapa.webp'),
    textura('musculos.png', { magFilter: NearestFilter, minFilter: NearestFilter, generateMipmaps: false }),
  ]);

  const cena = new Scene();
  const FUNDO = new Color('#1c0f12');
  cena.background = FUNDO;
  cena.environment = estudio(renderer);
  const nomes = gltf.parser.json.extras.musculos;
  const raiz = gltf.scene;
  cena.add(raiz);
  raiz.updateMatrixWorld(true);
  let corpo;
  raiz.traverse((o) => { if (o.isSkinnedMesh) corpo = o; });
  const rep = repouso(corpo);
  const uniformes = {
    mapa: { value: mapa }, musculos: { value: musculos }, destaque: { value: new Float32Array(64) }, mostrar: { value: 0 }, contrair: { value: 0 }, bermuda: { value: roupa === 'bermuda' ? 1 : 0 },
    corPrincipal: { value: new Color('#ff7a1f') }, corConjunto: { value: new Color('#ffc61a') }, corSunga: { value: new Color('#170a0d') },
  };
  corpo.material.dispose();
  corpo.material = bronze({ relevo }, uniformes);
  corpo.castShadow = corpo.receiveShadow = true;
  corpo.frustumCulled = false;
  const copia = (a) => Float32Array.from({ length: a.count * 3 }, (_, i) => a.getComponent(Math.floor(i / 3), i % 3));
  const ganho = copia(corpo.geometry.morphAttributes.position[0]);
  const ganhoN = copia(corpo.geometry.morphAttributes.normal[0]);
  const forma = corpo.morphTargetDictionary;
  const influencia = corpo.morphTargetInfluences;
  if (roupa === 'bermuda') influencia[forma.bermuda] = 1;
  const donos = corpo.geometry.attributes._musculo;

  // Luz fixa de galeria: dois refletores opostos. Quem dá a volta na estátua sempre vê um de frente e o outro no contorno.
  const refletor = (cor, forca, onde) => {
    const l = new DirectionalLight(cor, forca);
    l.position.set(...onde);
    l.target.position.set(0, 0.9, 0);
    l.castShadow = true;
    l.shadow.mapSize.set(1024, 1024);
    Object.assign(l.shadow.camera, { left: -1.4, right: 1.4, top: 1.5, bottom: -1.5, near: 1, far: 8 });
    l.shadow.radius = 4;
    l.shadow.bias = -0.0006;
    l.shadow.normalBias = 0.012;
    cena.add(l, l.target);
  };
  refletor('#ffeed4', 4.6, [-2.1, 4.6, 2.6]);
  refletor('#ffe6c2', 4.6, [2.1, 4.6, -2.6]);
  cena.add(new AmbientLight('#cdb9a6', 0.2));
  // As luzes não se movem: a sombra só é refeita quando a pose muda.
  renderer.shadowMap.autoUpdate = false;

  // Pedestal de pedra escura; o topo é o chão da estátua. "pisos" escurece onde o corpo encosta.
  const pisos = { value: Array.from({ length: 8 }, () => new Vector3(0, 9, 0)) };
  const pedra = (luz) => {
    const m = new MeshStandardMaterial({ color: '#1d1516', roughness: 0.5, metalness: 0, envMapIntensity: 0.35, transparent: true });
    m.onBeforeCompile = (s) => {
      s.uniforms.pisos = pisos;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vChao;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvChao = (modelMatrix * vec4(position, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vChao;\nuniform vec3 pisos[8];')
        .replace('#include <opaque_fragment>', luz
          ? `float perto = 0.0;
             for (int i = 0; i < 8; i++) perto += exp(-dot(vChao.xz - pisos[i].xz, vChao.xz - pisos[i].xz) / 0.012) * exp(-max(pisos[i].y, 0.0) * 14.0);
             outgoingLight *= (1.0 - 0.75 * min(perto, 1.0)) * (vChao.y > -0.004 ? 1.0 : 0.55);
             #include <opaque_fragment>`
          : 'outgoingLight *= 0.6;\ndiffuseColor.a = (1.0 - smoothstep(0.6, 2.2, length(vChao.xz)));\n#include <opaque_fragment>');
    };
    return m;
  };
  const perfil = [[0, 0], [0.985, 0], [0.995, -0.003], [1, -0.01], [1, -0.14]].map((p) => new Vector2(...p));
  const pedestal = new Mesh(new LatheGeometry(perfil.reverse(), 96), pedra(true));
  const chao = new Mesh(new CircleGeometry(4.5, 64), pedra(false));
  chao.rotation.x = -Math.PI / 2;
  chao.position.y = -0.14;
  for (const m of [pedestal, chao]) { m.receiveShadow = true; cena.add(m); }

  const camera = new PerspectiveCamera(26, 1, 0.1, 30);
  const controle = new OrbitControls(camera, canvas);
  Object.assign(controle, { enablePan: false, enableDamping: true, dampingFactor: 0.12, minDistance: 1.6, maxDistance: 7, minPolarAngle: 50 * GRAU, maxPolarAngle: 92 * GRAU, rotateSpeed: 0.8 });
  controle.target.set(0, 0.99, 0);
  // O dedo na vertical continua rolando a página; na horizontal gira e com dois dedos aproxima.
  canvas.style.touchAction = 'pan-y';
  const soComCtrl = (e) => { if (!e.ctrlKey) e.stopImmediatePropagation(); };
  canvas.parentElement.addEventListener('wheel', soComCtrl, { capture: true });

  let distancia = 5;
  // Altura e largura que precisam caber na tela.
  let quadroH = 2.2;
  let quadroL = 1.5;
  let vivo = true;
  let quadro = 0;
  const animacoes = new Set();
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');
  const animar = (ms, passo, curva = suave) => {
    if (calmo.matches) ms = 0;
    const inicio = performance.now();
    const a = (agora) => {
      const t = ms ? Math.min(1, Math.max(0, (agora - inicio) / ms)) : 1;
      passo(curva(t));
      if (t === 1) animacoes.delete(a);
    };
    animacoes.add(a);
    pedir();
    return a;
  };
  function desenhar(agora) {
    quadro = 0;
    if (!vivo) return;
    for (const a of [...animacoes]) a(agora);
    const mexeu = controle.update();
    renderer.render(cena, camera);
    if (mexeu || animacoes.size) pedir();
  }
  function pedir() { if (!quadro && vivo) quadro = requestAnimationFrame(desenhar); }
  controle.addEventListener('change', pedir);
  controle.addEventListener('start', () => { animacoes.delete(rodando); aoMudarVista?.(null); });

  const teclas = (e) => {
    const g = { ArrowLeft: -15, ArrowRight: 15 }[e.key];
    if (!g) return;
    e.preventDefault();
    camera.position.sub(controle.target).applyAxisAngle(new Vector3(0, 1, 0), g * GRAU).add(controle.target);
    aoMudarVista?.(null);
    pedir();
  };
  canvas.addEventListener('keydown', teclas);

  const afastamento = () => Math.max(quadroH / 2, quadroL / 2 / camera.aspect) / Math.tan((camera.fov / 2) * GRAU) + quadroL * 0.28;
  const medir = () => {
    const { clientWidth: l, clientHeight: h } = canvas;
    if (!l || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(l, h, false);
    camera.aspect = l / h;
    const nova = afastamento();
    if (camera.position.lengthSq() === 0) camera.position.set(0, controle.target.y + 0.05, nova);
    else camera.position.sub(controle.target).multiplyScalar(nova / distancia).add(controle.target);
    distancia = nova;
    camera.updateProjectionMatrix();
    pedir();
  };
  const observador = new ResizeObserver(medir);
  observador.observe(canvas);
  medir();

  let rodando;
  let mexendo;
  const pelve = corpo.skeleton.bones.find((o) => o.name === 'pelvis');
  const apoios = corpo.skeleton.bones.filter((o) => /^(ball|foot|calf)_/.test(o.name));
  const contatos = corpo.skeleton.bones.filter((o) => /^(ball|foot|calf|hand)_/.test(o.name));
  const marcarSombra = () => {
    contatos.forEach((o, i) => {
      const p = pisos.value[i].setFromMatrixPosition(o.matrixWorld);
      p.y -= /^foot/.test(o.name) ? 0.09 : /^calf/.test(o.name) ? 0.06 : 0.03;
    });
    renderer.shadowMap.needsUpdate = true;
  };
  const apoio = () => {
    raiz.updateMatrixWorld(true);
    return Math.min(...apoios.map((o) => o.matrixWorld.elements[13]));
  };
  const api = {
    corpo,
    // "palco" é a pose usada no enquadramento, ou uma lista para caber todas; sem ela, vale a própria pose.
    // "meio" é uma pose por perto da qual o movimento passa, sem parar nela.
    pose(pose, { ms = 900, palco: base = pose, meio } = {}) {
      const { ossos, pelve: destino, flexao, erguer } = resolver(pose, rep);
      const via = meio && resolver(meio, rep);
      const quadros = [base].flat().map((p) => resolver(p, rep));
      const [topo, raio, piso] = ['topo', 'raio', 'piso'].map((k) => Math.max(...quadros.map((q) => q[k])));
      const inicio = corpo.skeleton.bones.map((o) => o.quaternion.clone());
      const de = pelve.position.clone();
      const entre = new Quaternion();
      // As partes não chegam juntas: pernas e quadril puxam, o tronco segue e as mãos fecham o movimento.
      const mover = (g) => {
        corpo.skeleton.bones.forEach((o, i) => {
          const fim = ossos[o.name];
          if (!fim) return;
          const t = parte(g, o.name, meio?.solta, meio?.chega);
          if (via) {
            // Quanto maior o peso (na saída e na chegada), mais perto da pose de passagem o braço chega.
            const [w, u] = (BRACO.test(o.name) && meio.peso) || [1, 1];
            o.quaternion.slerpQuaternions(inicio[i], via.ossos[o.name], (w * t) / (1 - t + w * t))
              .slerp(entre.slerpQuaternions(via.ossos[o.name], fim, t / (t + u * (1 - t))), t);
          }
          else o.quaternion.slerpQuaternions(inicio[i], fim, t);
        });
        const t = parte(g, 'pelvis');
        if (via) pelve.position.lerpVectors(de, via.pelve, t).lerp(new Vector3().lerpVectors(via.pelve, destino, t), t);
        else pelve.position.lerpVectors(de, destino, t);
      };
      // No caminho, o ponto mais baixo do corpo continua no chão.
      const chao0 = apoio();
      mover(1);
      const chao1 = apoio();
      const alvos = { flexao: Math.max(0, Math.min(1, flexao)), vacuo: pose.vacuo ?? 0, dorsal: pose.dorsal ?? 0, erguer };
      const formas = Object.entries(alvos).filter(([k]) => k in forma).map(([k, v]) => [forma[k], influencia[forma[k]], v]);
      const [h0, l0, y0] = [quadroH, quadroL, controle.target.y];
      const h1 = Math.max(1.5, topo + 0.24);
      const p0 = pedestal.scale.x;
      const p1 = Math.max(0.62, piso + 0.27);
      const l1 = Math.max(1.5, raio * 2 + 0.2);
      animacoes.delete(mexendo);
      mover(0);
      mexendo = animar(ms, (g) => {
        mover(g);
        const t = suave(g);
        if (g < 1 && !pose.deitado) pelve.position.y += chao0 + (chao1 - chao0) * t - apoio();
        raiz.updateMatrixWorld(true);
        marcarSombra();
        for (const [i, a, b] of formas) influencia[i] = a + (b - a) * t;
        const p = p0 + (p1 - p0) * t;
        pedestal.scale.set(p, 1, p);
        const antes = controle.target.y;
        controle.target.y = y0 + ((h1 - 0.34) / 2 - y0) * t;
        camera.position.y += controle.target.y - antes;
        quadroH = h0 + (h1 - h0) * t;
        quadroL = l0 + (l1 - l0) * t;
        const nova = afastamento();
        camera.position.sub(controle.target).multiplyScalar(nova / distancia).add(controle.target);
        distancia = nova;
      }, (g) => g);
    },
    // principais e conjunto são nomes de músculos; o contrair só age nos principais.
    musculos(principais, conjunto = []) {
      const lista = uniformes.destaque.value;
      nomes.forEach((n, i) => { lista[i] = principais.includes(n) ? 2 : conjunto.includes(n) ? 1 : 0; });
      const [p, n] = [corpo.geometry.morphAttributes.position[0], corpo.geometry.morphAttributes.normal[0]];
      for (let i = 0; i < p.count; i++) {
        const k = lista[donos.getX(i)] === 2 ? 1 : 0.15;
        p.setXYZ(i, ganho[i * 3] * k, ganho[i * 3 + 1] * k, ganho[i * 3 + 2] * k);
        n.setXYZ(i, ganhoN[i * 3] * k, ganhoN[i * 3 + 1] * k, ganhoN[i * 3 + 2] * k);
      }
      corpo.geometry.dispose();
      pedir();
    },
    contrair(liga) {
      const de = uniformes.contrair.value;
      animar(450, (t) => { uniformes.contrair.value = influencia[0] = de + (liga - de) * t; renderer.shadowMap.needsUpdate = true; });
    },
    destacar(liga) {
      const de = uniformes.mostrar.value;
      animar(300, (t) => { uniformes.mostrar.value = de + (liga - de) * t; });
    },
    vista(nome, { ms = 700 } = {}) {
      const de = controle.getAzimuthalAngle();
      let falta = VISTAS[nome] * GRAU - de;
      falta = Math.atan2(Math.sin(falta), Math.cos(falta));
      const [r0, y0] = [camera.position.distanceTo(controle.target), camera.position.y - controle.target.y];
      animacoes.delete(rodando);
      rodando = animar(ms, (t) => {
        const r = r0 + (distancia - r0) * t;
        const y = y0 + (0.05 - y0) * t;
        const plano = Math.sqrt(r * r - y * y);
        camera.position.set(Math.sin(de + falta * t) * plano, y, Math.cos(de + falta * t) * plano).add(controle.target);
      });
      aoMudarVista?.(nome);
    },
    zoom(fator) {
      const r = camera.position.clone().sub(controle.target);
      const [a, b] = [r.length(), Math.min(controle.maxDistance, Math.max(controle.minDistance, r.length() / fator))];
      animar(250, (t) => camera.position.copy(r).setLength(a + (b - a) * t).add(controle.target));
    },
    imagem(foco) {
      const c = camera.clone();
      if (foco) { c.fov = foco[3]; c.lookAt(...foco); c.updateProjectionMatrix(); }
      renderer.render(cena, c);
      return canvas.toDataURL('image/png');
    },
    fechar() {
      vivo = false;
      cancelAnimationFrame(quadro);
      observador.disconnect();
      controle.dispose();
      canvas.removeEventListener('keydown', teclas);
      canvas.parentElement?.removeEventListener('wheel', soComCtrl, { capture: true });
      cena.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
      for (const t of [relevo, mapa, musculos, cena.environment]) t.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
  return api;
}
