import * as THREE from 'three/webgpu';
import { HOME_VIEW } from '../engine/home-view.ts';
import { cos, float, hash, instancedBufferAttribute, instanceIndex, length, mix, mx_noise_vec3, pass, sin, smoothstep, uniform, uv, vec3, vec4 } from 'three/tsl';
import { bloom } from 'three/examples/jsm/tsl/display/BloomNode.js';
import type { Look, SideLook } from './looks.ts';
import { lookAt } from './looks.ts';
import { PALETTE } from './palette.ts';
import { initialCount, nextCount, QUALITY_COOLDOWN_MS, QUALITY_COUNTS, QUALITY_WINDOW } from './quality.ts';
import type { ShapeStore } from './shape-store.ts';
import type { Frame, ShapeId } from './timeline.ts';

/**
 * Desenhista das partículas da abertura: tela e desenhista próprios, separados do atlas.
 *
 * Cada partícula tem um destino em duas formas (buffers P e I). A placa de vídeo mistura os dois destinos
 * conforme o relógio, então qualquer instante pode ser desenhado diretamente, sem simular os anteriores.
 * As formas de posição par na sequência moram no buffer P e as de posição ímpar no I; quando uma transição
 * termina, a forma seguinte é enviada ao buffer que ficou livre, com o conjunto parado (custo medido: nenhum).
 */
export interface ParticleStage {
  readonly backend: 'webgpu' | 'webgl2';
  readonly count: number;
  /** Carrega as formas do trecho, sobe para a placa e desenha um quadro. Resolve quando o quadro foi desenhado. */
  draw(frame: Frame, t: number): Promise<void>;
  /** Desenha já, com o que estiver na placa; se as formas do trecho ainda não chegaram, devolve false. Usado pelo laço de animação. */
  tryDraw(frame: Frame, t: number): boolean;
  /** Desenha alguns quadros para compilar tudo. Depois disso `draw` não engasga. */
  warmUp(): Promise<void>;
  setCount(count: number): void;
  resize(): void;
  stats(): { avgMs: number; worstMs: number; frames: number };
  dispose(): void;
}

// Os tipos do three não acompanham todos os operadores dos nós; estes apelidos dizem o que cada nó é de fato.
type V4 = ReturnType<typeof vec4>;
type V3 = ReturnType<typeof vec3>;
type F = ReturnType<typeof float>;
const c3 = (u: unknown): V3 => u as V3;

/** Ordem das formas na sequência; a posição decide em qual buffer cada uma mora. */
const ORDER: readonly ShapeId[] = ['nuvem', 'estrela', 'remanescente', 'disco', 'terra', 'celula', 'peixe', 'tetrapode', 'mamifero', 'ancestral', 'humano'];
/** true = buffer P (posição par) · false = buffer I. A poeira da versão curta fica no I, oposto ao da figura humana. */
const inP = (shape: ShapeId): boolean => shape !== 'poeira-humano' && ORDER.indexOf(shape) % 2 === 0;

/** As partículas de gás são 6× maiores e proporcionalmente mais fracas (valores do teste de aparência). */
const GAS_SIZE = 5;
const GAS_ALPHA = 1.5;
/** Os valores de força foram afinados com esta quantidade de partículas. */
const TUNED_COUNT = 300_000;
/** Superamostragem: até 1,5× a resolução da tela, com teto de 6 milhões de pixels. */
const SUPERSAMPLE_MAX = 1.5;
const PIXEL_BUDGET = 6e6;
const BACKGROUND_STARS = 2500;

function sideUniforms() {
  return {
    size: uniform(0.012),
    alpha: uniform(0.05),
    contrast: uniform(0),
    sharpness: uniform(0.7),
    gas: uniform(0),
    granule: uniform(0),
    hot: uniform(0),
    tone: uniform(0),
    split: uniform(0),
    color: uniform(new THREE.Color()),
    colorDim: uniform(new THREE.Color()),
    colorHot: uniform(new THREE.Color()),
    color2: uniform(new THREE.Color()),
  };
}
type SideUniforms = ReturnType<typeof sideUniforms>;
function applySide(u: SideUniforms, s: SideLook): void {
  u.size.value = s.size;
  u.alpha.value = s.alpha;
  u.contrast.value = s.contrast;
  u.sharpness.value = s.sharpness;
  u.gas.value = s.gas;
  u.granule.value = s.granule;
  u.hot.value = s.hot;
  u.tone.value = s.tone;
  u.split.value = s.split;
  u.color.value.set(s.color);
  u.colorDim.value.set(s.colorDim);
  u.colorHot.value.set(s.colorHot);
  u.color2.value.set(s.color2);
}

export async function createParticleStage(canvas: HTMLCanvasElement, store: ShapeStore, opts: { forceWebGL?: boolean; count?: number } = {}): Promise<ParticleStage> {
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, forceWebGL: opts.forceWebGL ?? false, powerPreference: 'high-performance' });
  await renderer.init();
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const backend: 'webgpu' | 'webgl2' = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'webgpu' : 'webgl2';
  const TOTAL = QUALITY_COUNTS[0];
  let count = Math.min(TOTAL, opts.count ?? initialCount(backend));

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PALETTE.fundo);
  const camera = new THREE.PerspectiveCamera(HOME_VIEW.fov, 1, 0.01, 100);

  // ── partículas ────────────────────────────────────────────────────────────
  const attrP = new THREE.InstancedBufferAttribute(new Float32Array(TOTAL * 4), 4);
  const attrI = new THREE.InstancedBufferAttribute(new Float32Array(TOTAL * 4), 4);
  const aP = instancedBufferAttribute(attrP) as unknown as V4;
  const aI = instancedBufferAttribute(attrI) as unknown as V4;
  const P = sideUniforms();
  const I = sideUniforms();
  const U = {
    t: uniform(0),
    /** 0 = tudo na forma do buffer P · 1 = tudo na forma do buffer I. */
    mix: uniform(0),
    stagger: uniform(0.5),
    swirl: uniform(0),
    puff: uniform(0),
    noiseAmp: uniform(0.05),
    noiseTransit: uniform(0.2),
    noiseFreq: uniform(1.2),
    noiseSpeed: uniform(0.12),
    breath: uniform(0),
    gain: uniform(1),
    sparkle: uniform(1),
    /** Compensa a quantidade de partículas: com menos pontos, cada um brilha mais. */
    exposure: uniform(TUNED_COUNT / count),
  };

  const s1 = hash(instanceIndex);
  const s2 = hash(instanceIndex.add(1337));
  const s3 = hash(instanceIndex.add(7331));
  // cada partícula tem o seu próprio momento de partida dentro da transição
  const k = smoothstep(s1.mul(U.stagger), s1.mul(U.stagger).add(float(1).sub(U.stagger)), U.mix);
  const emTransito = sin(k.mul(Math.PI));
  const base = mix(aP.xyz, aI.xyz, k) as unknown as V3;
  const ang = emTransito.mul(U.swirl).mul(s2.add(0.5));
  const ca = cos(ang);
  const sa = sin(ang);
  const girado = vec3(base.x.mul(ca).add(base.z.mul(sa)), base.y, base.z.mul(ca).sub(base.x.mul(sa))).mul(float(1).add(emTransito.mul(U.puff).mul(s3)));
  const ruido = mx_noise_vec3(girado.mul(U.noiseFreq).add(vec3(s1.mul(3), U.t.mul(U.noiseSpeed), s2.mul(3))));
  const posicao = girado.add(ruido.mul(U.noiseAmp.add(emTransito.mul(U.noiseTransit)))).mul(float(1).add(sin(U.t.mul(1.15)).mul(U.breath)));

  /** Cor de um lado: do tom escuro ao claro conforme o brilho, "quente" nos pontos mais claros, segunda cor sorteada. */
  const corDoLado = (u: SideUniforms, brilho: F): V3 => {
    const tb = mix(brilho, smoothstep(0.45, 0.55, brilho), u.split);
    const c = mix(mix(c3(u.colorDim), c3(u.color), tb), c3(u.colorHot), smoothstep(0.55, 1, brilho).mul(u.hot));
    return mix(c, c3(u.color2), s2.mul(u.tone)) as unknown as V3;
  };
  const forcaDoLado = (u: SideUniforms, brilho: F) => mix(float(1), brilho.mul(brilho).mul(0.92).add(0.08), u.contrast);
  const cor = mix(corDoLado(P, aP.w as F), corDoLado(I, aI.w as F), k) as unknown as V3;
  const forca = mix(forcaDoLado(P, aP.w as F), forcaDoLado(I, aI.w as F), k);
  const lado = (p: SideUniforms['size'], i: SideUniforms['size']) => mix(p, i, k);

  const disco = smoothstep(1, 0, length(uv().sub(0.5)).mul(2));
  // uma em cada quatro partículas pode virar "gás": grande e macia
  const ehGas = smoothstep(0.75, 0.77, hash(instanceIndex.add(4242))).mul(lado(P.gas, I.gas));
  const perfil = mix(mix(disco.mul(disco), disco.pow(6).mul(2.4), lado(P.sharpness, I.sharpness)), disco.mul(disco), ehGas);
  const granula = mix(float(1), smoothstep(-0.35, 0.5, ruido.x).mul(1.7).add(0.15), lado(P.granule, I.granule));
  // 3% das partículas são faíscas: maiores, mais claras e cintilantes
  const faisca = smoothstep(0.97, 0.972, s3).mul(U.sparkle);
  const cintila = sin(U.t.mul(s1.mul(4).add(2)).add(s2.mul(40))).mul(0.5).add(0.5);

  const material = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending });
  material.positionNode = posicao;
  material.scaleNode = lado(P.size, I.size).mul(s3.mul(0.9).add(0.45)).mul(faisca.mul(2.2).add(1)).mul(mix(float(1), float(GAS_SIZE), ehGas));
  material.colorNode = vec4(
    cor.mul(U.gain),
    perfil.mul(lado(P.alpha, I.alpha)).mul(U.exposure).mul(forca).mul(granula).mul(mix(float(1), float(GAS_ALPHA), ehGas)).mul(faisca.mul(cintila.mul(5).add(1)).add(1)),
  );
  const particulas = new THREE.Sprite(material);
  particulas.count = count;
  particulas.frustumCulled = false;
  const grupo = new THREE.Group();
  grupo.add(particulas);
  scene.add(grupo);

  // ── brilho central (estrela e Sol) ────────────────────────────────────────
  const glowForce = uniform(0);
  const glowColor = uniform(new THREE.Color());
  const glowMat = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending });
  glowMat.colorNode = vec4(c3(glowColor), smoothstep(1, 0, length(uv().sub(0.5)).mul(2)).pow(3).mul(glowForce));
  const glow = new THREE.Sprite(glowMat);
  scene.add(glow);

  // ── estrelas de fundo ─────────────────────────────────────────────────────
  const twinkle = uniform(0);
  {
    // posições fixas numa esfera distante; a 4ª componente é o brilho de cada uma
    const pos = new Float32Array(BACKGROUND_STARS * 4);
    let a = 99;
    const r = () => {
      a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
      return a / 4294967296;
    };
    for (let i = 0; i < BACKGROUND_STARS; i++) {
      const u = r() * 2 - 1;
      const th = r() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      pos.set([s * Math.cos(th) * 40, u * 40, s * Math.sin(th) * 40, r() ** 3], i * 4);
    }
    const star = instancedBufferAttribute(new THREE.InstancedBufferAttribute(pos, 4)) as unknown as V4;
    const pisca = sin(U.t.mul(hash(instanceIndex.add(55)).mul(9).add(3)).add(hash(instanceIndex.add(77)).mul(40))).mul(0.5).add(0.5);
    const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending });
    m.positionNode = star.xyz;
    m.scaleNode = star.w.mul(0.16).add(0.05);
    m.colorNode = vec4(c3(uniform(new THREE.Color(PALETTE.estrelasFundo))), smoothstep(1, 0, length(uv().sub(0.5)).mul(2)).pow(2).mul(star.w.mul(0.8).add(0.15)).mul(mix(float(1), pisca.mul(2.2).add(0.2), twinkle)));
    const fundo = new THREE.Sprite(m);
    fundo.count = BACKGROUND_STARS;
    fundo.frustumCulled = false;
    scene.add(fundo);
  }

  // ── saída: cena em alta faixa de brilho + halo ─────────────────────────────
  const pipeline = new THREE.RenderPipeline(renderer);
  const cena = pass(scene, camera);
  const corCena = cena.getTextureNode('output');
  pipeline.outputNode = corCena.add(bloom(corCena, 0.45, 0.35, 0.25));

  const resize = (): void => {
    const w = Math.max(1, canvas.clientWidth);
    const h = Math.max(1, canvas.clientHeight);
    const dpr = window.devicePixelRatio;
    const extra = Math.max(1, Math.min(SUPERSAMPLE_MAX, Math.sqrt(PIXEL_BUDGET / (w * h * dpr * dpr))));
    renderer.setPixelRatio(dpr * extra);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener('resize', resize);

  // ── formas na placa ───────────────────────────────────────────────────────
  const held: { p: ShapeId | null; i: ShapeId | null } = { p: null, i: null };
  const ready = new Map<ShapeId, Float32Array>();
  const upload = (shape: ShapeId): void => {
    const pts = ready.get(shape)!;
    const attr = inP(shape) ? attrP : attrI;
    (attr.array as Float32Array).set(pts.length > TOTAL * 4 ? pts.subarray(0, TOTAL * 4) : pts);
    attr.needsUpdate = true;
    if (inP(shape)) held.p = shape;
    else held.i = shape;
  };
  const isHeld = (shape: ShapeId): boolean => (inP(shape) ? held.p : held.i) === shape;
  const fetchShape = async (shape: ShapeId): Promise<void> => {
    if (!ready.has(shape)) ready.set(shape, await store.get(shape));
  };
  /** Garante que as duas formas do trecho estão na placa, se já chegaram. */
  const syncShapes = (frame: Frame): boolean => {
    for (const shape of [frame.from, frame.to]) {
      if (isHeld(shape)) continue;
      if (!ready.has(shape)) {
        fetchShape(shape).catch(() => {}); // o erro aparece em draw(), para quem espera
        return false;
      }
      upload(shape);
    }
    return true;
  };

  // ── um quadro ─────────────────────────────────────────────────────────────
  const times: number[] = [];
  let lastRender = 0;
  let frames = 0;
  let lastQualityChange = 0;
  const apply = (frame: Frame, look: Look, t: number): void => {
    // o lado de origem e o de destino vão para os buffers onde cada forma mora
    const fromInP = inP(frame.from);
    applySide(P, fromInP ? look.a : look.b);
    applySide(I, fromInP ? look.b : look.a);
    U.mix.value = fromInP ? look.mix : 1 - look.mix;
    U.t.value = t;
    U.stagger.value = look.stagger;
    U.swirl.value = look.swirl;
    U.puff.value = look.puff;
    U.noiseAmp.value = look.noiseAmp;
    U.noiseTransit.value = look.noiseTransit;
    U.noiseFreq.value = look.noiseFreq;
    U.noiseSpeed.value = look.noiseSpeed;
    U.breath.value = look.breath;
    U.gain.value = look.gain;
    U.sparkle.value = look.sparkle;
    glowForce.value = look.glow;
    glowColor.value.set(look.glowColor);
    glow.scale.setScalar(look.glowScale);
    twinkle.value = look.twinkle;
    camera.position.set(...look.camera.position);
    camera.lookAt(...look.camera.target);
    grupo.rotation.set(...look.spin);
    grupo.scale.setScalar(look.scale);
  };
  const render = (frame: Frame, t: number): void => {
    apply(frame, lookAt(frame, t), t);
    pipeline.render();
    const now = performance.now();
    if (lastRender && now - lastRender < 500) {
      times.push(now - lastRender);
      if (times.length > 120) times.shift();
    }
    lastRender = now;
    frames++;
  };
  const setCount = (n: number): void => {
    count = Math.max(1, Math.min(TOTAL, Math.floor(n)));
    particulas.count = count;
    U.exposure.value = TUNED_COUNT / count;
  };
  /** Qualidade adaptável: se a média dos últimos quadros passar do limite, desce um nível. */
  const adapt = (): void => {
    if (frames % QUALITY_WINDOW || times.length < QUALITY_WINDOW) return;
    const now = performance.now();
    if (now - lastQualityChange < QUALITY_COOLDOWN_MS) return;
    const recent = times.slice(-QUALITY_WINDOW);
    const next = nextCount(count, recent.reduce((a, b) => a + b, 0) / recent.length);
    if (next !== count) {
      setCount(next);
      lastQualityChange = now;
    }
  };

  let token = 0;
  let disposed = false;
  return {
    backend,
    get count() {
      return count;
    },
    draw: async (frame, t) => {
      const mine = ++token;
      await Promise.all([fetchShape(frame.from), fetchShape(frame.to)]);
      if (disposed || mine !== token) return; // um pedido mais novo já tomou a vez
      syncShapes(frame);
      render(frame, t);
    },
    tryDraw: (frame, t) => {
      if (disposed || !syncShapes(frame)) return false;
      token++;
      render(frame, t);
      adapt();
      return true;
    },
    warmUp: async () => {
      // desenha com o que houver nos buffers: o que importa é compilar os programas antes da animação
      for (let n = 0; n < 3; n++) pipeline.render();
      const device = (renderer.backend as { device?: { queue: { onSubmittedWorkDone(): Promise<void> } } }).device;
      if (device) await device.queue.onSubmittedWorkDone();
      else await new Promise<void>((r) => requestAnimationFrame(() => r()));
      lastRender = 0;
      times.length = 0;
    },
    setCount,
    resize,
    stats: () => ({ avgMs: times.length ? times.reduce((a, b) => a + b, 0) / times.length : 0, worstMs: times.length ? Math.max(...times) : 0, frames }),
    dispose: () => {
      disposed = true;
      window.removeEventListener('resize', resize);
      renderer.dispose();
    },
  };
}
