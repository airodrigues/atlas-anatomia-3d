import { dimColor, mixColor, PALETTE } from './palette.ts';
import { HOME_VIEW } from '../engine/home-view.ts';
import { LIFE, type Frame, type ShapeId } from './timeline.ts';

/**
 * Aparência de cada instante da abertura. Lógica pura: recebe o quadro lógico e devolve números.
 *
 * Cada forma tem uma aparência "em repouso" (como ela é quando está parada na tela). Durante uma transição,
 * os valores gerais são misturados entre a forma de origem e a de destino; os valores por lado (cor, tamanho,
 * força) vão separados para a placa de vídeo, que mistura partícula a partícula conforme cada uma viaja.
 * Como a aparência em repouso é contínua no tempo, o conjunto nunca dá salto.
 */
export interface SideLook {
  /** Tamanho da partícula, em unidades de cena. */
  size: number;
  /** Força (opacidade) de cada partícula, afinada para 300 mil partículas. */
  alpha: number;
  /** 0 = todas com a mesma força · 1 = a força segue o brilho do ponto (mostra o volume). */
  contrast: number;
  /** 0 = disco macio · 1 = ponto nítido. */
  sharpness: number;
  /** Quanto das partículas de "gás" (uma em cada quatro) vira nuvem grande e macia. */
  gas: number;
  /** Manchas de brilho que se movem na superfície. */
  granule: number;
  /** Quanto os pontos mais claros puxam para a cor quente. */
  hot: number;
  /** Quanto da segunda cor entra, sorteada por partícula. */
  tone: number;
  /** 0 = a cor acompanha o brilho aos poucos · 1 = corte seco em 0,5 (continente × oceano). */
  split: number;
  color: number;
  colorDim: number;
  colorHot: number;
  color2: number;
}

export interface Look {
  /** Progresso da transição já com a curva de aceleração, 0–1. */
  mix: number;
  /** Lado da forma de origem e lado da forma de destino. */
  a: SideLook;
  b: SideLook;
  /** Valores já misturados (para leitura e testes). */
  size: number;
  alpha: number;
  gas: number;
  gain: number;
  sparkle: number;
  swirl: number;
  puff: number;
  stagger: number;
  noiseAmp: number;
  noiseTransit: number;
  noiseFreq: number;
  noiseSpeed: number;
  breath: number;
  /** Brilho central (estrela e Sol). */
  glow: number;
  glowColor: number;
  glowScale: number;
  /** Cintilação das estrelas de fundo. */
  twinkle: number;
  camera: { position: [number, number, number]; target: [number, number, number] };
  /** Rotação do conjunto. */
  spin: [number, number, number];
  scale: number;
}

type Vec3 = [number, number, number];
interface Rest extends SideLook {
  gain: number;
  sparkle: number;
  noiseAmp: number;
  noiseFreq: number;
  noiseSpeed: number;
  breath: number;
  glow: number;
  glowColor: number;
  glowScale: number;
  twinkle: number;
  camPos: Vec3;
  camTarget: Vec3;
  spin: Vec3;
  scale: number;
}

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const ramp = (t: number, a: number, b: number): number => clamp01((t - a) / (b - a));
const smooth = (x: number): number => x * x * (3 - 2 * x);
const bell = (t: number, center: number, width: number): number => Math.exp(-(((t - center) / width) ** 2));
/** Exata nas pontas, para a câmera final coincidir com a do atlas sem erro de arredondamento. */
const lerp = (a: number, b: number, k: number): number => (k <= 0 ? a : k >= 1 ? b : a + (b - a) * k);
const lerp3 = (a: Vec3, b: Vec3, k: number): Vec3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

/** Vista inicial do atlas: a figura humana termina exatamente nela. Os números são os do motor. */
const HOME_POSITION: Vec3 = [HOME_VIEW.target[0], HOME_VIEW.cameraY, HOME_VIEW.target[2] + HOME_VIEW.distance];
const HOME_TARGET: Vec3 = [...HOME_VIEW.target];
const ORIGIN: Vec3 = [0, 0, 0];

const P = PALETTE;
const FIGURE_START = new Map<ShapeId, number>(LIFE.map((f) => [f.shape, f.start]));

/** Aparência de uma forma parada, no instante t. */
function rest(shape: ShapeId, t: number, frame: Frame): Rest {
  switch (shape) {
    case 'nuvem':
      return {
        size: 0.012, alpha: 0.05, contrast: 0, sharpness: 0.75, gas: 1, granule: 0, hot: 0, tone: 1, split: 0,
        color: P.nuvem[0], colorDim: P.nuvem[0], colorHot: P.nuvem[1], color2: P.nuvem[1],
        gain: 1.1, sparkle: 1, noiseAmp: 0.1, noiseFreq: 1.1, noiseSpeed: 0.1, breath: 0,
        glow: 0, glowColor: P.estrela[0], glowScale: 4.2, twinkle: 0,
        camPos: [0, 0.5, 7.4 - 1.4 * smooth(ramp(t, 0, 10))], camTarget: ORIGIN, spin: [0, t * 0.06, 0.25], scale: 1,
      };
    case 'estrela': {
      const age = ramp(t, 10.5, 20);
      const color = age < 0.5 ? mixColor(P.estrela[0], P.estrela[1], age * 2) : mixColor(P.estrela[1], P.estrela[2], (age - 0.5) * 2);
      const ignicao = bell(t, 10.6, 0.5);
      return {
        size: 0.012, alpha: 0.085, contrast: 0.85, sharpness: 0.75, gas: 0, granule: 1, hot: 0.5, tone: 0, split: 0,
        color, colorDim: dimColor(color, 0.35), colorHot: mixColor(P.estrelaQuente[0], P.estrelaQuente[1], age), color2: color,
        gain: 1.1 + 0.25 * age + 2.5 * ignicao, sparkle: 0.4, noiseAmp: 0.03, noiseFreq: 1.1 + age * 2.4, noiseSpeed: 0.1 + age * 0.5,
        breath: 0.012 * age + 0.02 * bell(t, 19, 1.2),
        glow: 0.3 * (0.85 + 0.15 * Math.sin(t * 2.2)) * (1 + 3 * ignicao), glowColor: color, glowScale: 4.2 * (1 + 0.5 * ramp(t, 17.5, 20)), twinkle: 0,
        camPos: [0, 0.5, 6.0], camTarget: ORIGIN, spin: [0, t * 0.06, 0.25], scale: 1 + 0.4 * smooth(ramp(t, 17.5, 20)),
      };
    }
    case 'remanescente':
      return {
        size: 0.012, alpha: 0.05, contrast: 0.8, sharpness: 0.7, gas: 0.7, granule: 0, hot: 0.75, tone: 0.55, split: 0,
        color: P.remanescente[0], colorDim: dimColor(P.remanescente[0], 0.3), colorHot: P.remanescenteQuente, color2: P.remanescente[1],
        gain: 1.25 - 0.25 * ramp(t, 24, 31), sparkle: 1, noiseAmp: 0.06, noiseFreq: 1.3, noiseSpeed: 0.15, breath: 0,
        glow: 0.22 * (1 - ramp(t, 22, 29)), glowColor: P.remanescenteQuente, glowScale: 6, twinkle: 1,
        camPos: [0, 0.4, 10.6], camTarget: ORIGIN, spin: [0, t * 0.06, 0], scale: 1 + 0.12 * ramp(t, 22, 31),
      };
    case 'disco':
      return {
        size: 0.011, alpha: 0.06, contrast: 0.9, sharpness: 0.75, gas: 0.25, granule: 0, hot: 0.7, tone: 0.35, split: 0,
        color: P.disco[0], colorDim: dimColor(P.disco[1], 0.6), colorHot: P.sol, color2: P.disco[1],
        gain: 1.05, sparkle: 0.8, noiseAmp: 0.02, noiseFreq: 1.5, noiseSpeed: 0.15, breath: 0,
        glow: 0.55 * smooth(ramp(t, 33, 36)), glowColor: P.sol, glowScale: 2.2, twinkle: 0.4,
        camPos: [0, 3.0, 6.8], camTarget: ORIGIN, spin: [0, (t - 30) * 0.3, 0], scale: 1,
      };
    case 'terra': {
      const cool = smooth(ramp(t, 40.5, 43.2)); // de incandescente a azul
      return {
        size: 0.013, alpha: 0.2, contrast: 0.35 * (1 - cool), sharpness: 0.6, gas: 0, granule: 1 - 0.75 * cool, hot: 0.8 * (1 - cool) + 0.25 * cool, tone: 0, split: cool,
        color: mixColor(P.terra.magma, P.terra.continente, cool), colorDim: mixColor(P.terra.magmaEscuro, P.terra.oceano, cool),
        colorHot: mixColor(P.terra.magmaQuente, P.terra.nuvens, cool), color2: P.terra.continente,
        gain: 1.5 - 0.2 * cool, sparkle: 0.3, noiseAmp: 0.012 * (1 - cool) + 0.003, noiseFreq: 3, noiseSpeed: 0.3, breath: 0,
        glow: 0.28 * (1 - cool) + 0.1 * cool, glowColor: mixColor(P.terra.magma, P.terra.oceano, cool), glowScale: 3.2, twinkle: 0,
        camPos: [0, 0.25, 4.2], camTarget: ORIGIN, spin: [0, (t - 37) * 0.35, 0.2], scale: 1,
      };
    }
    case 'humano': {
      const s = smooth(frame.flash); // durante o clarão a figura cresce, clareia e perde o contorno
      const batida = Math.max(0, Math.sin(t * 2.6)) ** 6;
      return {
        size: 0.0062 * (1 + 1.5 * s), alpha: 0.18 + 0.3 * s, contrast: 1 - s, sharpness: 0.7 * (1 - s), gas: 0, granule: 0, hot: 0.8, tone: 0, split: 0,
        color: mixColor(P.vida.forma, P.claraoFigura.forma, s), colorDim: mixColor(P.vida.escuro, P.claraoFigura.escuro, s),
        colorHot: P.claraoFigura.quente, color2: P.vida.forma,
        gain: 1 + 0.22 * batida + 3 * s, sparkle: 1, noiseAmp: 0.004 + 0.03 * s, noiseFreq: 2.2, noiseSpeed: 0.25, breath: 0.006,
        glow: 0, glowColor: P.claraoFigura.forma, glowScale: 3, twinkle: 0,
        camPos: HOME_POSITION, camTarget: HOME_TARGET, spin: ORIGIN, scale: 1,
      };
    }
    case 'poeira-humano':
      return {
        size: 0.012, alpha: 0.05, contrast: 0, sharpness: 0.7, gas: 0, granule: 0, hot: 0, tone: 1, split: 0,
        color: P.vida.poeira[0], colorDim: P.vida.poeira[0], colorHot: P.vida.quente, color2: P.vida.poeira[1],
        gain: 1, sparkle: 1, noiseAmp: 0.1, noiseFreq: 2.2, noiseSpeed: 0.25, breath: 0,
        glow: 0, glowColor: P.vida.forma, glowScale: 3, twinkle: 0,
        camPos: HOME_POSITION, camTarget: HOME_TARGET, spin: ORIGIN, scale: 1,
      };
    default: {
      // figuras da escada da vida: paradas, oscilam um pouco para mostrar volume
      const parada = (FIGURE_START.get(shape) ?? 0) + 1.6;
      const balanco = 0.38 * Math.sin((t - parada) * 0.9) * ramp(t, parada, parada + 0.6);
      return {
        size: 0.0085, alpha: 0.05, contrast: 1, sharpness: 0.7, gas: 0, granule: 0, hot: 0.9, tone: 0, split: 0,
        color: P.vida.forma, colorDim: P.vida.escuro, colorHot: P.vida.quente, color2: P.vida.forma,
        gain: 1, sparkle: 1, noiseAmp: 0.006, noiseFreq: 1.6, noiseSpeed: 0.22, breath: 0.004,
        glow: 0, glowColor: P.vida.forma, glowScale: 3, twinkle: 0,
        camPos: [0, 0, 5.2], camTarget: ORIGIN, spin: [0, balanco, 0], scale: 1,
      };
    }
  }
}

interface Transit {
  swirl: number;
  puff: number;
  noise: number;
  stagger: number;
  ease: (x: number) => number;
}
const SUAVE: Transit = { swirl: 2.6, puff: 0.7, noise: 0.5, stagger: 0.5, ease: smooth };
/** Como as partículas viajam até cada forma. */
function transit(to: ShapeId): Transit {
  switch (to) {
    case 'estrela': // colapso: começa devagar e acelera
      return { swirl: 3.2, puff: 0, noise: 0.25, stagger: 0.45, ease: (x) => x * x * x };
    case 'remanescente': // explosão: sai de uma vez e desacelera
      return { swirl: 0.4, puff: 0.6, noise: 0.15, stagger: 0.25, ease: (x) => 1 - (1 - x) ** 3 };
    case 'disco':
      return { swirl: 2.6, puff: 0, noise: 0.2, stagger: 0.5, ease: smooth };
    case 'terra':
      return { swirl: 2.0, puff: 0, noise: 0.15, stagger: 0.5, ease: smooth };
    case 'humano':
      return { swirl: 2.4, puff: 0.15, noise: 0.25, stagger: 0.5, ease: smooth };
    default: {
      // escada da vida: o sentido do redemoinho alterna a cada forma
      const i = LIFE.findIndex((f) => f.shape === to);
      return { ...SUAVE, swirl: i % 2 ? -SUAVE.swirl : SUAVE.swirl };
    }
  }
}

const side = (r: Rest): SideLook => ({
  size: r.size, alpha: r.alpha, contrast: r.contrast, sharpness: r.sharpness, gas: r.gas, granule: r.granule, hot: r.hot, tone: r.tone, split: r.split,
  color: r.color, colorDim: r.colorDim, colorHot: r.colorHot, color2: r.color2,
});

export function lookAt(frame: Frame, t: number): Look {
  const a = rest(frame.from, t, frame);
  const b = rest(frame.to, t, frame);
  const tr = transit(frame.to);
  const e = tr.ease(clamp01(frame.mix));
  // câmera, rotação e escala seguem sempre uma curva suave, mesmo quando as partículas saem de uma vez (explosão)
  const c = smooth(clamp01(frame.mix));
  const explosao = frame.to === 'remanescente' || frame.to === 'estrela' ? bell(t, 20.35, 0.55) : 0; // clarão da explosão
  return {
    mix: e,
    a: side(a),
    b: side(b),
    size: lerp(a.size, b.size, e),
    alpha: lerp(a.alpha, b.alpha, e),
    gas: lerp(a.gas, b.gas, e),
    gain: lerp(a.gain, b.gain, e) + 3 * explosao,
    sparkle: lerp(a.sparkle, b.sparkle, e),
    swirl: tr.swirl,
    puff: tr.puff,
    stagger: tr.stagger,
    noiseAmp: lerp(a.noiseAmp, b.noiseAmp, e),
    noiseTransit: tr.noise,
    noiseFreq: lerp(a.noiseFreq, b.noiseFreq, e),
    noiseSpeed: lerp(a.noiseSpeed, b.noiseSpeed, e),
    breath: lerp(a.breath, b.breath, e),
    glow: lerp(a.glow, b.glow, e) + 2.5 * explosao,
    glowColor: mixColor(a.glowColor, b.glowColor, e),
    glowScale: lerp(a.glowScale, b.glowScale, e),
    twinkle: lerp(a.twinkle, b.twinkle, e),
    camera: { position: lerp3(a.camPos, b.camPos, c), target: lerp3(a.camTarget, b.camTarget, c) },
    spin: lerp3(a.spin, b.spin, c),
    scale: lerp(a.scale, b.scale, c),
  };
}
