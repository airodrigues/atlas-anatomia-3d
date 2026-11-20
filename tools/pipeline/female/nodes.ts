import type { BBox, RawNode } from '../types.ts';
import { ADOPTED_BY, DERIVED_PIECES, FEMALE_GROUPS, FEMALE_PIECES } from './table.ts';

export interface Measured {
  bbox: BBox;
  tris: number;
  verts: number;
}

/** Nós do sistema feminino no formato que o resto do pipeline espera (o mesmo que o Blender grava). */
export function femaleNodes(measured: ReadonlyMap<string, Measured>): RawNode[] {
  const adopted = (key: string) => (ADOPTED_BY[key] ? { parentId: ADOPTED_BY[key] } : {});
  const groups: RawNode[] = FEMALE_GROUPS.map((g) => ({
    key: g.key, parentKey: g.parent, name: g.key, type: 'EMPTY', bbox: null, tris: 0, verts: 0, hasUV: false, ...adopted(g.key),
  }));
  const meshes: RawNode[] = [...FEMALE_PIECES, ...DERIVED_PIECES].map((p) => {
    const m = measured.get(p.key);
    if (!m) throw new Error(`Peça feminina sem malha gerada: ${p.key}`);
    return { key: p.key, parentKey: p.parent, name: p.key, type: 'MESH', bbox: m.bbox, tris: m.tris, verts: m.verts, hasUV: false, ...adopted(p.key) };
  });
  return [...groups, ...meshes];
}
