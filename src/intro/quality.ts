/** Níveis de qualidade da abertura: quantidade de partículas desenhadas. */
export const QUALITY_COUNTS = [600_000, 300_000, 150_000] as const;

/** Acima desta média por quadro (ms), a abertura desce um nível. */
export const SLOW_FRAME_MS = 14;
/** Quantos quadros seguidos entram na média. */
export const QUALITY_WINDOW = 45;
/** Intervalo mínimo entre duas reduções (ms). */
export const QUALITY_COOLDOWN_MS = 3000;

/** A reserva WebGL2 começa um nível abaixo. */
export function initialCount(backend: 'webgpu' | 'webgl2'): number {
  return backend === 'webgpu' ? QUALITY_COUNTS[0] : QUALITY_COUNTS[1];
}

/** Dada a quantidade atual e a média de QUALITY_WINDOW quadros, devolve a quantidade a usar (a mesma, ou um nível abaixo). */
export function nextCount(count: number, avgMs: number): number {
  if (avgMs <= SLOW_FRAME_MS) return count;
  return QUALITY_COUNTS.find((c) => c < count) ?? count;
}
