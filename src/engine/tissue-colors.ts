import type { Layer } from '../../tools/pipeline/types.ts';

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

