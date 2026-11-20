import type { Vec3 } from '../../tools/pipeline/types.ts';

const SMALL_M = 0.03;
const LARGE_M = 0.3;
const SCALE_SMALL = 1.14;
const SCALE_LARGE = 1.05;

/** Aumento no hover: 14% para peças pequenas (≤ 3 cm), 5% para grandes (≥ 30 cm), linear no log da diagonal. */
export function scaleFor(diagonalM: number): number {
  const t = (Math.log(Math.max(diagonalM, 1e-6)) - Math.log(SMALL_M)) / (Math.log(LARGE_M) - Math.log(SMALL_M));
  return SCALE_SMALL + (SCALE_LARGE - SCALE_SMALL) * Math.min(1, Math.max(0, t));
}

/** Avanço em direção à câmera, em metros. */
export function advanceFor(diagonalM: number): number {
  return Math.min(0.02, 0.15 * diagonalM);
}

export function easeOutCubic(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return 1 - (1 - c) ** 3;
}

/**
 * out = T(advance) · T(center) · S(scale) · T(−center) · base   (4×4 coluna-maior).
 * Parte linear = scale·I; translação = advance + center·(1 − scale).
 */
export function hoverMatrix(out: Float32Array, base: ArrayLike<number>, center: Vec3, scale: number, advance: Vec3): Float32Array {
  const tx = advance[0] + center[0] * (1 - scale);
  const ty = advance[1] + center[1] * (1 - scale);
  const tz = advance[2] + center[2] * (1 - scale);
  for (let c = 0; c < 16; c += 4) {
    const w = base[c + 3]!;
    out[c] = scale * base[c]! + tx * w;
    out[c + 1] = scale * base[c + 1]! + ty * w;
    out[c + 2] = scale * base[c + 2]! + tz * w;
    out[c + 3] = w;
  }
  return out;
}
