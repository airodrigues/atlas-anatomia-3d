import type { SystemId } from './config.ts';

export type Side = 'l' | 'r' | null;
export type NameKind = 'structure' | 'label' | 'group' | 'cross-section';

export type Vec3 = [number, number, number];
export type BBox = [Vec3, Vec3];

/** Nó exportado pelo Blender (`<system>.nodes.json`). */
export interface RawNode {
  /** Nome exato do objeto no Blender == node.name no GLB. Chave de ligação. */
  key: string;
  parentKey: string | null;
  name: string;
  type: 'MESH' | 'EMPTY';
  bbox: BBox | null;
  tris: number;
  verts: number;
  hasUV: boolean;
}

export interface SystemNodes {
  system: SystemId;
  nodes: RawNode[];
  labels: { name: string; position: Vec3 }[];
}
