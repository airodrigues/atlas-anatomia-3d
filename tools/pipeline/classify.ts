import type { SystemId } from './config.ts';
import type { CollectionRef } from './layers-csv.ts';
import type { Attachment, Layer, Tissue } from './types.ts';
import { FEMALE_CLASS } from './female/table.ts';

export interface Classification {
  layer: Layer;
  tissue: Tissue;
}

type Rule = [RegExp, Tissue];

/** Primeiro testa as regras no próprio nome; se nada casar, nos ancestrais (do pai para a raiz). */
function refine(base: string, ancestry: string[], rules: Rule[], fallback: Tissue): Tissue {
  for (const name of [base, ...ancestry]) {
    for (const [re, tissue] of rules) if (re.test(name)) return tissue;
  }
  return fallback;
}

const hasAncestor = (ancestry: string[], re: RegExp) => ancestry.some((a) => re.test(a));

/** Membranas que envolvem órgãos (escondem o que está dentro): pleura, peritônio/omentos, meninges. */
const MEMBRANE = /pleura|omentum|mesocolon|mesentery|peritone|meninges|^dura$|cranial dura|spinal dura|^pia$|cranial pia|spinal pia|arachnoid/i;
const isMembrane = (base: string, ancestry: string[]) => MEMBRANE.test(base) || hasAncestor(ancestry, /^meninges$|^peritoneal structures$/i);

const VISCERAL_RULES: Rule[] = [
  [/\bliver\b/i, 'liver'],
  [/stomach/i, 'stomach'],
  [/colon|jejunum|ileum|duodenum|intestine|caecum|cecum|appendix|rectum|oesophagus|esophagus/i, 'gut'],
  [/lung|bronch|trachea/i, 'lung'],
  [/kidney|renal/i, 'kidney'],
  [/spleen/i, 'spleen'],
  [/gland|thyroid|pancreas|prostate|testis|ovary|hypophysis|thymus/i, 'gland'],
  [/eyeball|\beye\b|retina|cornea/i, 'eye'],
];

const JOINT_RULES: Rule[] = [
  [/ligament/i, 'ligament'],
  [/cartilage|meniscus|\bdiscs?\b|labrum|symphysis/i, 'cartilage'],
  [/capsule|synovial|bursa/i, 'joint-capsule'],
];

/**
 * O sistema decide a camada; o nome e os ancestrais só refinam o tecido dentro do
 * conjunto permitido daquele sistema (nunca cruza sistemas).
 */
export function classify(
  system: SystemId,
  base: string,
  ancestry: string[],
  collections: CollectionRef[],
  attachment: Attachment = null,
): Classification {
  if (attachment) return { layer: 'attachments', tissue: 'attachment' };
  if ((system === 'visceral' || system === 'nervous') && isMembrane(base, ancestry)) return { layer: 'membranes', tissue: 'membrane' };
  switch (system) {
    case 'skeletal': {
      if (hasAncestor(ancestry, /^(anterior |posterior )?teeth$/i)) return { layer: 'skeleton', tissue: 'tooth' };
      const cart = /cartilage/i.test(base) || hasAncestor(ancestry, /cartilage/i);
      return { layer: 'skeleton', tissue: cart ? 'cartilage' : 'bone' };
    }
    case 'muscular': {
      if (/fascia|retinaculum/i.test(base) || hasAncestor(ancestry, /^fasciae\b/i)) return { layer: 'fasciae', tissue: 'fascia' };
      if (/bursa/i.test(base) || hasAncestor(ancestry, /^bursae\b/i)) return { layer: 'muscles', tissue: 'joint-capsule' };
      if (/tendon|aponeurosis|sheath/i.test(base) || hasAncestor(ancestry, /^tendon sheaths\b/i)) return { layer: 'muscles', tissue: 'tendon' };
      return { layer: 'muscles', tissue: 'muscle' };
    }
    case 'cardiovascular': {
      if (/^heart$/i.test(base) || hasAncestor(ancestry, /^heart$/i)) return { layer: 'heart', tissue: 'heart' };
      const arterial = hasAncestor(ancestry, /^arterial system$/i);
      const venous =
        hasAncestor(ancestry, /^venous system$/i) ||
        collections.some((c) => c.collection === 'Veins') ||
        (!arterial && /\bveins?\b|\bvena\b|venous/i.test(base));
      return venous ? { layer: 'veins', tissue: 'vein' } : { layer: 'arteries', tissue: 'artery' };
    }
    case 'nervous': {
      if (hasAncestor(ancestry, /^sense organs$/i) || /^sense organs$/i.test(base))
        return { layer: 'organs', tissue: hasAncestor(ancestry, /^eye$/i) || /^eye$/i.test(base) ? 'eye' : 'organ' };
      if (hasAncestor(ancestry, /^central nervous system$/i) || /^central nervous system$/i.test(base))
        return { layer: 'brain', tissue: 'brain' };
      return { layer: 'nerves', tissue: 'nerve' };
    }
    case 'visceral':
      return { layer: 'organs', tissue: refine(base, ancestry, VISCERAL_RULES, 'organ') };
    case 'joints':
      return { layer: 'joints', tissue: refine(base, ancestry, JOINT_RULES, 'ligament') };
    case 'regions': {
      const hair = /hair|eyelash/i.test(base) || hasAncestor(ancestry, /^hairs$/i);
      return hair ? { layer: 'hair', tissue: 'hair' } : { layer: 'skin', tissue: 'skin' };
    }
    case 'lymphoid':
      return { layer: 'lymph', tissue: /spleen/i.test(base) ? 'spleen' : 'lymph' };
    case 'references':
      return { layer: 'references', tissue: 'reference' };
    case 'female': {
      // peças escolhidas à mão: a tabela diz a camada e o tecido; os grupos seguem os órgãos
      const own = FEMALE_CLASS.get(base);
      if (own) return { ...own };
      if (/^(Female genital system|Uterus|Uterine tube)$/.test(base)) return { layer: 'organs', tissue: 'organ' };
      throw new Error(`Peça feminina fora da tabela: ${base}`);
    }
  }
}
