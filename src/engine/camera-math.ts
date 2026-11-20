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

/** Partes com raio maior que isto (m) não abrem janela de corte: seria esconder metade de tudo. */
export const CUT_MAX_RADIUS = 0.13;

/**
 * Janela de corte para a parte em foco: o que está fora do foco e na frente dela (entre a câmera e o centro,
 * dentro deste raio) deixa de ser desenhado, para órgãos fundos (útero, próstata, pâncreas) aparecerem.
 * Raio 0 = sem janela.
 */
export function cutWindowOf(box: [number[], number[]] | null): { center: [number, number, number]; radius: number } {
  if (!box) return { center: [0, 0, 0], radius: 0 };
  const center = [0, 1, 2].map((k) => (box[0][k]! + box[1][k]!) / 2) as [number, number, number];
  const radius = Math.hypot(box[1][0]! - box[0][0]!, box[1][1]! - box[0][1]!, box[1][2]! - box[0][2]!) / 2;
  return { center, radius: radius > CUT_MAX_RADIUS ? 0 : radius };
}
