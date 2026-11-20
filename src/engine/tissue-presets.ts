import { ALL_TISSUES, type Layer, type Tissue } from '../../tools/pipeline/types.ts';

/** Tipo de relevo procedural (em espaço de mundo; não depende de UV). */
export type DetailKind = 'none' | 'grain' | 'fibers' | 'cells' | 'pores';

export interface TissuePreset {
  color: number;
  roughness: number;
  /** Verniz úmido. */
  clearcoat: number;
  clearcoatRoughness: number;
  sheen: number;
  /** Borda translúcida (imita luz atravessando o tecido), 0–1. */
  rim: number;
  rimColor: number;
  /** `scale` em ciclos por metro; `strength` = altura do relevo em metros. */
  detail: { kind: DetailKind; scale: number; strength: number };
  /** Variação de tom por peça (±). */
  variation: number;
}

const p = (
  color: number, roughness: number, clearcoat: number, clearcoatRoughness: number, rim: number, rimColor: number,
  kind: DetailKind, scale: number, strength: number, variation = 0.03, sheen = 0,
): TissuePreset => ({ color, roughness, clearcoat, clearcoatRoughness, sheen, rim, rimColor, detail: { kind, scale, strength }, variation });

export const TISSUE_PRESETS: Record<Tissue, TissuePreset> = {
  skin: p(0xd9a383, 0.5, 0.1, 0.4, 0.5, 0xff8866, 'pores', 900, 0.00015, 0.02, 0.3),
  hair: p(0x2a1c14, 0.7, 0.15, 0.5, 0.1, 0x6b4a36, 'fibers', 1200, 0.0003, 0.03),
  muscle: p(0x9c2a22, 0.38, 0.7, 0.25, 0.35, 0xff5a3c, 'fibers', 700, 0.0006, 0.06),
  tendon: p(0xe9e2d2, 0.32, 0.7, 0.2, 0.25, 0xfff0d0, 'fibers', 900, 0.0004),
  fascia: p(0xe4dac8, 0.4, 0.5, 0.3, 0.3, 0xfff0d0, 'fibers', 500, 0.0003),
  ligament: p(0xe6dfcf, 0.34, 0.65, 0.2, 0.25, 0xfff0d0, 'fibers', 900, 0.0004),
  bone: p(0xe6d9bd, 0.62, 0.08, 0.5, 0.12, 0xffe2b0, 'pores', 500, 0.0005, 0.04),
  tooth: p(0xf3efe2, 0.2, 0.9, 0.08, 0.2, 0xffffff, 'grain', 1500, 0.00005, 0.01),
  cartilage: p(0xa9bfd0, 0.28, 0.8, 0.15, 0.45, 0xdff3ff, 'grain', 600, 0.0002),
  'joint-capsule': p(0xcbd6dd, 0.32, 0.7, 0.2, 0.4, 0xe8f4ff, 'grain', 500, 0.0002),
  liver: p(0x7a2318, 0.3, 0.9, 0.12, 0.3, 0xff4a2a, 'grain', 400, 0.0003),
  spleen: p(0x6e2238, 0.3, 0.9, 0.12, 0.3, 0xff4a6a, 'grain', 400, 0.0003),
  kidney: p(0x8a3226, 0.3, 0.9, 0.12, 0.3, 0xff5a3a, 'grain', 400, 0.0003),
  lung: p(0xe2928f, 0.5, 0.5, 0.3, 0.45, 0xffb0a0, 'cells', 350, 0.0006),
  gut: p(0xe6927a, 0.3, 0.9, 0.12, 0.4, 0xff8060, 'grain', 300, 0.0004),
  stomach: p(0xd98470, 0.3, 0.9, 0.12, 0.4, 0xff8060, 'grain', 300, 0.0004),
  organ: p(0xc05a50, 0.32, 0.85, 0.15, 0.35, 0xff7060, 'grain', 400, 0.0003),
  gland: p(0xd9a25e, 0.35, 0.7, 0.2, 0.4, 0xffc890, 'cells', 600, 0.0004),
  heart: p(0xa0222a, 0.32, 0.85, 0.15, 0.35, 0xff4a40, 'fibers', 500, 0.0005, 0.04),
  brain: p(0xdcaaa2, 0.4, 0.7, 0.2, 0.45, 0xffc0b0, 'grain', 500, 0.0003),
  eye: p(0xf2f2ec, 0.1, 1, 0.03, 0.2, 0xffffff, 'grain', 2000, 0.00002, 0.01),
  artery: p(0xd21f2c, 0.25, 0.9, 0.1, 0.35, 0xff6a50, 'grain', 800, 0.00015, 0.04),
  vein: p(0x3d43b4, 0.25, 0.9, 0.1, 0.35, 0x8090ff, 'grain', 800, 0.00015, 0.04),
  nerve: p(0xf0d27a, 0.35, 0.6, 0.2, 0.3, 0xfff0b0, 'fibers', 1500, 0.0002),
  lymph: p(0x9cc24a, 0.35, 0.7, 0.2, 0.35, 0xd8ff90, 'grain', 700, 0.0002),
  attachment: p(0xc04a7a, 0.5, 0.3, 0.3, 0.2, 0xff90b8, 'grain', 600, 0.0002),
  membrane: p(0xe8c9c0, 0.35, 0.7, 0.2, 0.45, 0xffe0d8, 'grain', 400, 0.0002),
  reference: p(0x3de8ff, 0.6, 0, 0.5, 0, 0x3de8ff, 'none', 1, 0),
};

/** Tecidos que precisam parecer orgânicos (tudo menos os planos de referência). */
export const ORGANIC: Tissue[] = ALL_TISSUES.filter((t) => t !== 'reference');

/** Cores didáticas por camada (modo Atlas). */
export const ATLAS_COLORS: Record<Layer, number> = {
  skin: 0xe3b28f,
  hair: 0x4a3628,
  muscles: 0xc0392b,
  fasciae: 0xd9c7a3,
  membranes: 0xe6b8c4,
  skeleton: 0xf0e6c8,
  joints: 0x7fb3d5,
  organs: 0xe67e22,
  arteries: 0xe01e1e,
  veins: 0x1e50e0,
  heart: 0xb01030,
  brain: 0xc77dff,
  nerves: 0xf1c40f,
  lymph: 0x2ecc71,
  attachments: 0xd35fa0,
  references: 0x00bcd4,
};
