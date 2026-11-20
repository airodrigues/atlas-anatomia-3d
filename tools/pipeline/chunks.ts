import type { Layer, Structure } from './types.ts';

/** Camadas grandes, fatiadas por região do corpo para streaming. */
const REGION_SPLIT: ReadonlySet<Layer> = new Set(['muscles', 'skeleton', 'arteries', 'veins', 'nerves']);

export type Region = 'head' | 'trunk' | 'upper-limb' | 'lower-limb';

/**
 * Região pelo centro (Y-up, metros; corpo com ~1,75 m, braços pendentes).
 * Braço vem antes de perna: as mãos ficam abaixo de 0,85 m, mas com |x| > 0,19 m.
 */
export function regionOf([x, y]: readonly number[]): Region {
  if (y! > 1.45) return 'head';
  if (Math.abs(x!) > 0.19) return 'upper-limb';
  if (y! < 0.85) return 'lower-limb';
  return 'trunk';
}

export function chunkFor(s: Pick<Structure, 'layer' | 'center'> & { sex?: Structure['sex'] }): string {
  // peças só do corpo feminino vão em chunks próprios: quem vê o masculino não os baixa
  if (s.sex === 'f') return `${s.layer}-female`;
  if (!REGION_SPLIT.has(s.layer) || !s.center) return s.layer;
  return `${s.layer}-${regionOf(s.center)}`;
}

export function assignChunks(structures: Structure[]): void {
  for (const s of structures) if (!s.isGroup) s.chunk = chunkFor(s);
}
