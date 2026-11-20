/**
 * Peças femininas: de onde vêm e como entram no atlas. Tabela escrita à mão.
 * Fonte: HRA 3D Reference Object Library (HuBMAP), Visible Human Female, CC BY 4.0.
 * Os nomes seguem o padrão do Z-Anatomy (`.l`/`.r` = lado, `.g` = grupo) para o resto do pipeline tratar igual.
 */
import type { Layer, Tissue } from '../types.ts';

/** Como a peça é encaixada no corpo-base. */
export type Fit = 'pelvis' | 'breast';

export interface FemalePiece {
  /** Arquivo em vendor/hra-feminino e nome do nó dentro dele. */
  file: string;
  node: string;
  /** Nome no atlas (chave do nó). */
  key: string;
  parent: string | null;
  layer: Layer;
  tissue: Tissue;
  fit: Fit;
  /** Teto de triângulos (os originais chegam a 370 mil numa peça só). */
  maxTris: number;
}

export interface FemaleGroup {
  key: string;
  parent: string | null;
}

/** Peça feita a partir do próprio corpo-base (não vem da HRA). */
export interface DerivedPiece {
  key: string;
  parent: string | null;
  layer: Layer;
  tissue: Tissue;
  /** `cap`: fechamento da pele genital, deste lado; `urethra`: tubo curto a partir do colo da bexiga. */
  how: 'cap' | 'urethra';
}

/** Estrutura já existente que adota uma raiz feminina (id do atlas). */
export const ADOPTED_BY: Record<string, string> = {
  'Female genital system.g': 'genital-systems',
  'Female urethra': 'urinary-system',
  'Female urogenital region.l': 'regions-of-perineum',
  'Female urogenital region.r': 'regions-of-perineum',
};

export const FEMALE_GROUPS: FemaleGroup[] = [
  { key: 'Female genital system.g', parent: null },
  { key: 'Uterus.g', parent: 'Female genital system.g' },
  { key: 'Uterine tube.l.g', parent: 'Female genital system.g' },
  { key: 'Uterine tube.r.g', parent: 'Female genital system.g' },
];

const organ = (file: string, node: string, key: string, parent: string, maxTris: number, tissue: Tissue = 'organ'): FemalePiece => ({
  file, node, key, parent, layer: 'organs', tissue, fit: 'pelvis', maxTris,
});

function tube(side: 'l' | 'r'): FemalePiece[] {
  const S = side.toUpperCase();
  const file = `3d-vh-f-fallopian-tube-${side}.glb`;
  const parent = `Uterine tube.${side}.g`;
  return [
    organ(file, `VH_F_isthmus_of_fallopian_tube_${S}`, `Isthmus of uterine tube.${side}`, parent, 1200),
    organ(file, `VH_F_ampulla_of_uterine_tube_${S}`, `Ampulla of uterine tube.${side}`, parent, 3000),
    organ(file, `VH_F_uterine_tube_infundibulum_${S}`, `Infundibulum of uterine tube.${side}`, parent, 1200),
    // "fibria" é como está escrito no arquivo de origem
    organ(file, `VH_F_fibria_of_uterine_tube_${S}`, `Fimbriae of uterine tube.${side}`, parent, 1600),
  ];
}

function breast(side: 'l' | 'r'): FemalePiece[] {
  const S = side.toUpperCase();
  const file = `3d-vh-f-mammary-gland-${side}.glb`;
  const root = `Breast.${side}`;
  const piece = (node: string, key: string, parent: string | null, layer: Layer, tissue: Tissue, maxTris: number): FemalePiece => ({
    file, node: `VH_F_${node}_${S}`, key: `${key}.${side}`, parent, layer, tissue, fit: 'breast', maxTris,
  });
  return [
    // a peça "fat" da origem é o volume da mama: aqui ela é a mama vista de fora, na camada da pele
    piece('fat', 'Breast', null, 'skin', 'skin', 9000),
    piece('areola', 'Areola', root, 'skin', 'skin', 1500),
    piece('nipple', 'Nipple', root, 'skin', 'skin', 1200),
    piece('mammary_lobes', 'Lobes of mammary gland', root, 'organs', 'gland', 14000),
    piece('main_lactiferous_ducts', 'Lactiferous ducts', root, 'organs', 'gland', 9000),
    piece('main_lactiferous_sinuses', 'Lactiferous sinuses', root, 'organs', 'gland', 2500),
    piece('suspensory_ligaments', 'Suspensory ligaments of breast', root, 'organs', 'ligament', 7000),
  ];
}

const UTERUS = '3d-vh-f-uterus.glb';

/**
 * Ficam de fora, de propósito: as paredes anterior e posterior do útero (repetem o corpo e o fundo, na mesma posição),
 * os óstios e os cornos (detalhes minúsculos), os tubérculos da aréola; e os arquivos de pele, pelve, bexiga e placenta.
 */
export const FEMALE_PIECES: FemalePiece[] = [
  organ(UTERUS, 'VH_F_fundus_of_uterus', 'Fundus of uterus', 'Uterus.g', 3062),
  organ(UTERUS, 'VH_F_body_of_uterus', 'Body of uterus', 'Uterus.g', 5344),
  organ(UTERUS, 'VH_F_lower_uterine_segment', 'Isthmus of uterus', 'Uterus.g', 1408),
  organ(UTERUS, 'VH_F_cervix', 'Cervix of uterus', 'Uterus.g', 3508),
  // só existe a parte de cima da vagina, onde ela abraça o colo do útero
  organ(UTERUS, 'VH_F_cervicovaginal_junction', 'Vaginal fornix', 'Female genital system.g', 3766),
  organ('3d-vh-f-ovary-l.glb', 'VH_F_left_ovary', 'Ovary.l', 'Female genital system.g', 424, 'gland'),
  organ('3d-vh-f-ovary-r.glb', 'VH_F_right_ovary', 'Ovary.r', 'Female genital system.g', 424, 'gland'),
  ...tube('l'),
  ...tube('r'),
  ...breast('l'),
  ...breast('r'),
];

export const DERIVED_PIECES: DerivedPiece[] = [
  // fechamento liso e neutro no lugar da pele genital masculina
  { key: 'Female urogenital region.l', parent: null, layer: 'skin', tissue: 'skin', how: 'cap' },
  { key: 'Female urogenital region.r', parent: null, layer: 'skin', tissue: 'skin', how: 'cap' },
  // a uretra feminina é curta e quase reta: um tubo do colo da bexiga até a pele
  { key: 'Female urethra', parent: null, layer: 'organs', tissue: 'organ', how: 'urethra' },
];

/** Encaixe no corpo-base (metros). Valores escolhidos no teste de encaixe; ver docs/DECISIONS.md. */
export const FIT = {
  /** Translação das peças da pelve: o útero fica sobre a bexiga e à frente do reto. */
  pelvis: [0.015, 0.851, 0.029] as [number, number, number],
  /** Onde fica o mamilo no corpo-base (lado esquerdo; o direito é espelhado em x). */
  nipple: [0.109, 1.284] as [number, number],
  /** Quanto a mama afunda na pele do tórax para a borda não ficar solta. */
  breastSink: 0.003,
  /** A doadora era obesa: a espessura da mama é reduzida a esta fração. */
  breastThickness: 0.6,
  /** A mama afina até zero nesta distância da borda, para emendar na pele sem degrau. */
  breastTaper: 0.02,
  /** Uretra feminina: do colo da bexiga do corpo-base, para baixo e para a frente, uns 4 cm. */
  urethra: { from: [0, 0.834, -0.016] as [number, number, number], to: [0, 0.798, 0.004] as [number, number, number], radius: 0.0022 },
  /** Fechamento da pele genital: área (x, y), tamanho da célula e quanto fica atrás da pele vizinha. */
  cap: { x: 0.045, y: [0.735, 0.848] as [number, number], cell: 0.0015, sink: 0.001, overlap: 2 },
} as const;

export const FEMALE_LICENSE = {
  license: 'CC-BY-4.0',
  nonCommercial: false,
  credit: 'HRA 3D Reference Object Library (HuBMAP), Visible Human Female — encaixado, simplificado e reposicionado',
} as const;

const PARSE_SUFFIX = /(\.(l|r|g))+$/;
/** Nome-base de uma chave (sem `.l`/`.r`/`.g`). */
export const baseOf = (key: string): string => key.replace(PARSE_SUFFIX, '');
/** Camada e tecido pelo nome-base. */
export const FEMALE_CLASS: ReadonlyMap<string, { layer: Layer; tissue: Tissue }> = new Map(
  [...FEMALE_PIECES, ...DERIVED_PIECES].map((p) => [baseOf(p.key), { layer: p.layer, tissue: p.tissue }]),
);
