import type { Layer, Tissue } from '../../tools/pipeline/types.ts';

/** Cores base por tecido (spec §6.1). Visual definitivo vem no Plano 3 (materiais TSL). */
const COLORS: Record<Tissue, number> = {
  skin: 0xd9a383,
  hair: 0x3a2a1e,
  muscle: 0x8e1b1b,
  tendon: 0xeee8dc,
  fascia: 0xe6dccb,
  ligament: 0xeee8dc,
  bone: 0xe8dcc4,
  tooth: 0xf4f1e8,
  cartilage: 0x9fb4c7,
  'joint-capsule': 0xc9d4dc,
  liver: 0x6e1f1a,
  spleen: 0x6b2335,
  kidney: 0x7a2a22,
  lung: 0xe59a9a,
  gut: 0xe8957f,
  stomach: 0xd98673,
  organ: 0xb5524a,
  gland: 0xd8a06a,
  heart: 0x9c1f24,
  brain: 0xd9a8a0,
  eye: 0xf0f0ea,
  artery: 0xd0182a,
  vein: 0x3b3fa8,
  nerve: 0xf2d27a,
  lymph: 0x9bbf4a,
  attachment: 0xc04a7a,
  membrane: 0xe8c9c0,
  reference: 0x3de8ff,
};

export function tissueColor(t: Tissue): number {
  return COLORS[t];
}

/** Camadas ligadas na vista inicial (design §5.3). */
export const DEFAULT_LAYER_STATE: Record<Layer, boolean> = {
  skin: true,
  hair: false,
  muscles: false,
  fasciae: false,
  membranes: false,
  skeleton: true,
  joints: false,
  organs: true,
  arteries: true,
  veins: true,
  heart: true,
  brain: true,
  nerves: true,
  lymph: false,
  attachments: false,
  references: false,
};

export const LAYER_LABELS: Record<Layer, string> = {
  skin: 'Pele',
  hair: 'Cabelo e pelos',
  muscles: 'Músculos',
  fasciae: 'Fáscias',
  membranes: 'Membranas (pleura, peritônio, meninges)',
  skeleton: 'Esqueleto',
  joints: 'Articulações e ligamentos',
  organs: 'Órgãos',
  arteries: 'Artérias',
  veins: 'Veias',
  heart: 'Coração',
  brain: 'Encéfalo e medula',
  nerves: 'Nervos',
  lymph: 'Sistema linfático',
  attachments: 'Inserções musculares',
  references: 'Planos de referência',
};

export const SKIN_OPACITY = 0.15;
