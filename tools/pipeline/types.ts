import type { SystemId } from './config.ts';

export type Side = 'l' | 'r' | null;
export type NameKind = 'structure' | 'label' | 'group' | 'cross-section';
export type Attachment = 'origin' | 'insertion' | null;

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

export type Layer =
  | 'skin'
  | 'muscles'
  | 'skeleton'
  | 'joints'
  | 'organs'
  | 'arteries'
  | 'veins'
  | 'heart'
  | 'brain'
  | 'nerves'
  | 'lymph'
  | 'attachments'
  | 'references';

export const ALL_LAYERS: readonly Layer[] = [
  'skin', 'muscles', 'skeleton', 'joints', 'organs', 'arteries', 'veins', 'heart', 'brain', 'nerves', 'lymph', 'attachments', 'references',
];

export const ALL_TISSUES = [
  'skin', 'hair', 'muscle', 'tendon', 'fascia', 'ligament', 'bone', 'tooth', 'cartilage', 'joint-capsule',
  'liver', 'spleen', 'kidney', 'lung', 'gut', 'stomach', 'organ', 'gland', 'heart', 'brain', 'eye',
  'artery', 'vein', 'nerve', 'lymph', 'attachment', 'reference',
] as const;
export type Tissue = (typeof ALL_TISSUES)[number];

export interface Structure {
  id: string;
  /** RawNode.key — nome do nó no GLB do sistema. */
  sourceKey: string;
  rawName: string;
  display: string;
  base: string;
  system: import('./config.ts').SystemId;
  layer: Layer;
  tissue: Tissue;
  side: Side;
  isVariant: boolean;
  attachment: Attachment;
  isGroup: boolean;
  parent: string | null;
  children: string[];
  bbox: BBox | null;
  center: Vec3 | null;
  tris: number;
  hasUV: boolean;
  license: string;
  nonCommercial: boolean;
  credit?: string;
  chunk: string;
  lods: number[];
}
