import type { Layer, Structure } from './types.ts';

/** Camadas grandes, fatiadas por região do corpo para streaming. */
const REGION_SPLIT: ReadonlySet<Layer> = new Set(['muscles', 'skeleton', 'arteries', 'veins', 'nerves']);

export type Region = 'head' | 'trunk' | 'upper-limb' | 'lower-limb';

/** Região pelo centro (Y-up, metros; corpo com ~1,75 m). */
export function regionOf([x, y]: readonly number[]): Region {
  if (y! > 1.45) return 'head';
  if (y! < 0.85) return 'lower-limb';
  if (Math.abs(x!) > 0.19) return 'upper-limb';
  return 'trunk';
}

export function chunkFor(s: Pick<Structure, 'layer' | 'center'>): string {
  if (!REGION_SPLIT.has(s.layer) || !s.center) return s.layer;
  return `${s.layer}-${regionOf(s.center)}`;
}

export function assignChunks(structures: Structure[]): void {
  for (const s of structures) if (!s.isGroup) s.chunk = chunkFor(s);
}
