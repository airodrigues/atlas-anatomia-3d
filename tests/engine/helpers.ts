import type { BBox, Layer, Manifest, Structure, Vec3 } from '../../tools/pipeline/types.ts';

const base = (id: string, extra: Partial<Structure>): Structure => ({
  id, sourceKey: id, rawName: id, display: id, base: id, system: 'visceral', layer: 'organs', tissue: 'organ',
  side: null, isVariant: false, attachment: null, isGroup: false, parent: null, children: [], bbox: null, center: null,
  tris: 10, hasUV: false, license: 'CC-BY-SA-4.0', nonCommercial: false, chunk: 'organs', lods: [10], ...extra,
});

export const mesh = (id: string, parent: string | null = null, bbox: BBox = [[0, 0, 0], [1, 1, 1]], layer: Layer = 'organs'): Structure =>
  base(id, { parent, bbox, center: [0, 1, 2].map((i) => (bbox[0][i]! + bbox[1][i]!) / 2) as Vec3, layer });

export const group = (id: string, children: string[], parent: string | null = null): Structure =>
  base(id, { isGroup: true, children, parent, chunk: '', lods: [] });

export const manifestOf = (byLayer: Partial<Record<Layer, string[]>>): Manifest => ({
  chunks: Object.entries(byLayer).flatMap(([layer, names]) =>
    names!.map((name) => ({ name, layer: layer as Layer, lods: [{ lod: 0, file: `${name}.lod0.glb`, bytes: 1, tris: 1, ratio: 1 }] })),
  ),
  totalBytes: 0,
  lod0Bytes: 0,
});

export const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

/** Aplica matriz 4×4 coluna-maior a um ponto. */
export function apply(m: ArrayLike<number>, p: Vec3): Vec3 {
  const r = (i: number) => m[i]! * p[0] + m[4 + i]! * p[1] + m[8 + i]! * p[2] + m[12 + i]!;
  return [r(0), r(1), r(2)].map((v) => Math.round(v * 1e6) / 1e6) as Vec3;
}

export function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

export const flush = () => new Promise<void>((r) => setTimeout(r, 0));
