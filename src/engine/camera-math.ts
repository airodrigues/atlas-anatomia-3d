/** Contas da câmera que não dependem do Three.js (testáveis sem navegador). */
export interface XYZ {
  x: number;
  y: number;
  z: number;
}
type Box = [[number, number, number], [number, number, number]];

export const clampHeight = (y: number, range: readonly [number, number]): number => Math.min(range[1], Math.max(range[0], y));

/**
 * Leva o ponto observado para a altura `y` (limitada à faixa) movendo câmera e alvo juntos:
 * o ângulo de visão e o zoom ficam como estavam. Devolve o deslocamento aplicado.
 */
export function shiftToHeight(position: XYZ, target: XYZ, y: number, range: readonly [number, number]): number {
  const dy = clampHeight(y, range) - target.y;
  target.y += dy;
  position.y += dy;
  return dy;
}

/** Faixa vertical ocupada por um conjunto de caixas (`null` se nenhuma tiver caixa). */
export function heightRangeOf(boxes: readonly (Box | null | undefined)[]): [number, number] | null {
  let min = Infinity;
  let max = -Infinity;
  for (const b of boxes) {
    if (!b) continue;
    min = Math.min(min, b[0][1]);
    max = Math.max(max, b[1][1]);
  }
  return min <= max ? [min, max] : null;
}
