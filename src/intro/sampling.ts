import { gauss, seeded } from './random.ts';

/**
 * Converte uma imagem em tons de cinza (figura clara sobre fundo preto) numa nuvem de pontos.
 * Toda nuvem é um Float32Array com 4 números por ponto: x, y, z, brilho (0–1).
 * Regiões mais claras recebem mais pontos; a espessura vem da distância à borda da figura.
 */
export interface SampleOpts {
  /** Brilho que separa figura de fundo, 0–1. */
  threshold: number;
  /** Expoente aplicado ao brilho: > 1 reforça o contraste. */
  gamma: number;
  /** Reforço de pontos no contorno. */
  edgeBoost: number;
  /** Espessura relativa (0 = chapado). */
  depth: number;
  /** Maior dimensão da figura, em unidades de cena. */
  size: number;
}

const ANIMAL: SampleOpts = { threshold: 0.12, gamma: 1.6, edgeBoost: 0.5, depth: 0.5, size: 2.6 };
export const FIGURE_OPTS: Record<'celula' | 'peixe' | 'tetrapode' | 'mamifero' | 'ancestral', SampleOpts> = {
  celula: { threshold: 0.06, gamma: 1.8, edgeBoost: 0.9, depth: 0.85, size: 1.7 },
  peixe: ANIMAL,
  tetrapode: ANIMAL,
  mamifero: ANIMAL,
  ancestral: { ...ANIMAL, size: 1.8 },
};

/** Distância (em pixels) de cada pixel da figura até a borda mais próxima — aproximação em duas passadas. */
function distanceToEdge(mask: Uint8Array, w: number, h: number): Float32Array {
  const d = new Float32Array(w * h);
  const BIG = 1e9;
  for (let i = 0; i < w * h; i++) d[i] = mask[i] ? BIG : 0;
  const B = Math.SQRT2;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!mask[i]) continue;
      let v = d[i]!;
      if (x > 0) v = Math.min(v, d[i - 1]! + 1);
      if (y > 0) v = Math.min(v, d[i - w]! + 1);
      if (x > 0 && y > 0) v = Math.min(v, d[i - w - 1]! + B);
      if (x < w - 1 && y > 0) v = Math.min(v, d[i - w + 1]! + B);
      d[i] = x === 0 || y === 0 ? Math.min(v, 1) : v;
    }
  for (let y = h - 1; y >= 0; y--)
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      if (!mask[i]) continue;
      let v = d[i]!;
      if (x < w - 1) v = Math.min(v, d[i + 1]! + 1);
      if (y < h - 1) v = Math.min(v, d[i + w]! + 1);
      if (x < w - 1 && y < h - 1) v = Math.min(v, d[i + w + 1]! + B);
      if (x > 0 && y < h - 1) v = Math.min(v, d[i + w - 1]! + B);
      d[i] = x === w - 1 || y === h - 1 ? Math.min(v, 1) : v;
    }
  return d;
}

export function sampleImage(lum: Float32Array, w: number, h: number, count: number, opts: SampleOpts, seed: number): Float32Array {
  const out = new Float32Array(count * 4);
  const mask = new Uint8Array(w * h);
  let x0 = w, x1 = -1, y0 = h, y1 = -1, inside = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (lum[i]! > opts.threshold) {
        mask[i] = 1;
        inside++;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  if (inside === 0) return out; // imagem sem figura: todos os pontos na origem

  // estica o brilho da figura (percentis 4–98 → 0–1), para o sombreado virar contraste de verdade
  const step = Math.max(1, Math.floor(inside / 20000));
  const sample: number[] = [];
  for (let i = 0, n = 0; i < w * h; i++) if (mask[i] && n++ % step === 0) sample.push(lum[i]!);
  sample.sort((a, b) => a - b);
  const lo = sample[Math.floor(sample.length * 0.04)]!;
  const hi = sample[Math.min(sample.length - 1, Math.floor(sample.length * 0.98))]!;
  const norm = (v: number): number => (hi > lo ? Math.min(1, Math.max(0, (v - lo) / (hi - lo))) : 1);

  const dist = distanceToEdge(mask, w, h);
  let dmax = 0;
  const cdf = new Float64Array(w * h);
  let acc = 0;
  for (let i = 0; i < w * h; i++) {
    if (mask[i]) {
      const d = dist[i]!;
      if (d > dmax) dmax = d;
      acc += 0.06 + Math.pow(norm(lum[i]!), opts.gamma) + opts.edgeBoost * Math.max(0, 1 - d / 4);
    }
    cdf[i] = acc;
  }

  const rand = seeded(seed);
  const cx = (x0 + x1 + 1) / 2;
  const cy = (y0 + y1 + 1) / 2;
  const scale = opts.size / Math.max(x1 - x0 + 1, y1 - y0 + 1);
  for (let n = 0; n < count; n++) {
    const target = rand() * acc;
    let a = 0;
    let b = w * h - 1;
    while (a < b) {
      const mid = (a + b) >> 1;
      if (cdf[mid]! <= target) a = mid + 1;
      else b = mid;
    }
    const px = (a % w) + rand();
    const py = Math.floor(a / w) + rand();
    // espessura: perfil arredondado (raiz) a partir da distância à borda
    const half = Math.sqrt(dist[a]! * dmax) * opts.depth;
    // a maior parte dos pontos fica perto da superfície (frente ou costas); o resto preenche o miolo
    const u = rand() < 0.7 ? (rand() < 0.5 ? -1 : 1) * (0.75 + 0.25 * rand()) : rand() * 2 - 1;
    out[n * 4] = (px - cx) * scale;
    out[n * 4 + 1] = -(py - cy) * scale;
    out[n * 4 + 2] = u * half * scale;
    out[n * 4 + 3] = norm(lum[a]!);
  }
  return out;
}

/** Repete `points` até dar `count` pontos; as repetições recebem um desvio gaussiano de `jitter` unidades. */
export function expandPoints(points: Float32Array, count: number, jitter: number, seed: number): Float32Array {
  const out = new Float32Array(count * 4);
  const n = Math.floor(points.length / 4);
  if (n === 0) return out;
  const rand = seeded(seed);
  for (let i = 0; i < count; i++) {
    const s = (i % n) * 4;
    const k = i < n ? 0 : jitter;
    out[i * 4] = points[s]! + (k ? gauss(rand) * k : 0);
    out[i * 4 + 1] = points[s + 1]! + (k ? gauss(rand) * k : 0);
    out[i * 4 + 2] = points[s + 2]! + (k ? gauss(rand) * k : 0);
    out[i * 4 + 3] = points[s + 3]!;
  }
  return out;
}
