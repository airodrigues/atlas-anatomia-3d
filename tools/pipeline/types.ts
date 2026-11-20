/** Tipos compartilhados entre pipeline (Node) e site (navegador). Não importar nada de Node aqui. */
export type SystemId =
  | 'skeletal'
  | 'muscular'
  | 'cardiovascular'
  | 'nervous'
  | 'joints'
  | 'regions'
  | 'lymphoid'
  | 'visceral'
  | 'references'
  /** Peças do corpo feminino (outra fonte; não passam pelo Blender). */
  | 'female';

export type Side = 'l' | 'r' | null;
/** De que corpo é a peça; ausente = vale para os dois. */
export type Sex = 'f' | 'm';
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
  /** Id de uma estrutura de outro sistema que adota este nó como filho (só para raízes). */
  parentId?: string;
}

export interface SystemNodes {
  system: SystemId;
  nodes: RawNode[];
  labels: { name: string; position: Vec3 }[];
}

export type Layer =
  | 'skin'
  | 'hair'
  | 'muscles'
  | 'fasciae'
  | 'membranes'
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
  'skin', 'hair', 'muscles', 'fasciae', 'membranes', 'skeleton', 'joints', 'organs', 'arteries', 'veins', 'heart', 'brain', 'nerves', 'lymph', 'attachments', 'references',
];

export const ALL_TISSUES = [
  'skin', 'hair', 'muscle', 'tendon', 'fascia', 'ligament', 'bone', 'tooth', 'cartilage', 'joint-capsule',
  'liver', 'spleen', 'kidney', 'lung', 'gut', 'stomach', 'organ', 'gland', 'heart', 'brain', 'eye',
  'artery', 'vein', 'nerve', 'lymph', 'attachment', 'membrane', 'reference',
] as const;
export type Tissue = (typeof ALL_TISSUES)[number];

export interface Structure {
  id: string;
  /** RawNode.key — nome do nó no GLB do sistema. */
  sourceKey: string;
  rawName: string;
  display: string;
  base: string;
  system: SystemId;
  layer: Layer;
  tissue: Tissue;
  side: Side;
  isVariant: boolean;
  attachment: Attachment;
  /** Peça só do corpo feminino ou só do masculino; ausente = dos dois. */
  sex?: Sex;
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

export interface ChunkLod {
  lod: number;
  file: string;
  bytes: number;
  tris: number;
  /** Triângulos deste LOD / triângulos do LOD0 do chunk. */
  ratio: number;
}

export interface Manifest {
  /** `sex`: chunk só de um dos corpos (o outro não o baixa). */
  chunks: { name: string; layer: Layer; sex?: Sex; lods: ChunkLod[] }[];
  totalBytes: number;
  lod0Bytes: number;
}
