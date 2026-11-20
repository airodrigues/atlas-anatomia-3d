import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const VENDOR_DIR = join(ROOT, 'vendor', 'z-anatomy');
export const BUILD_DIR = join(ROOT, 'build');
export const RAW_DIR = join(BUILD_DIR, 'raw');
export const PUBLIC_MODELS_DIR = join(ROOT, 'public', 'models');
export const PUBLIC_DATA_DIR = join(ROOT, 'public', 'data');

export const REPO = 'LluisV/Z-Anatomy';
export const BRANCH = 'PC-Version';

export const BLENDER_PATH =
  process.env.BLENDER_PATH ?? 'C:\\Program Files\\Blender Foundation\\Blender 4.5\\blender.exe';

export type SystemId =
  | 'skeletal'
  | 'muscular'
  | 'cardiovascular'
  | 'nervous'
  | 'joints'
  | 'regions'
  | 'lymphoid'
  | 'visceral'
  | 'references';

export const FBX_DIR_IN_REPO = 'Resources/Models/FBX';

export const FBX_FILES: { system: SystemId; file: string }[] = [
  { system: 'skeletal', file: 'SkeletalSystem100.fbx' },
  { system: 'muscular', file: 'MuscularSystem100.fbx' },
  { system: 'cardiovascular', file: 'CardioVascular41.fbx' },
  { system: 'nervous', file: 'NervousSystem100.fbx' },
  { system: 'joints', file: 'Joints100.fbx' },
  { system: 'regions', file: 'Regions of human body100.fbx' },
  { system: 'lymphoid', file: 'LymphoidOrgans100.fbx' },
  { system: 'visceral', file: 'VisceralSystem100.fbx' },
  { system: 'references', file: 'References100.fbx' },
];

/** Estruturas reais esperadas (spec ~3.960 menos 27 planos de corte). */
export const EXPECTED_STRUCTURES = 3933;

export const LOD_RATIOS = { lod1: 0.5, lod2: 0.18 } as const;
/** Diagonal da bbox (m) abaixo da qual a estrutura só tem LOD0 + LOD2. */
export const TINY_DIAGONAL_M = 0.015;

export const BUDGET = {
  lod0TargetBytes: 40e6,
  lod0LimitBytes: 70e6,
  chunkMinBytes: 1e6,
  chunkMaxBytes: 6e6,
  lod2MaxRatio: 0.3,
} as const;
