import type { Sex, SystemId } from './types.ts';

/** Nomes (da peça ou de um ancestral) que só existem no corpo masculino. */
const MALE = /\bpenis\b|\btestis\b|testicular|^male (genital system|internal genitalia|external genitalia)$|^prostate$|^seminal gland$|^ductus deferens$|^epididymis$|^ejaculatory duct$/i;
/**
 * Peças que os dois corpos têm, mas que no corpo-base têm a forma masculina e por isso somem no feminino:
 * a uretra (longa, por dentro do pênis), a pele da região genital e os vasos e o nervo que descem até o escroto
 * (no corpo feminino ficariam para fora da pele).
 */
const MALE_SHAPE = new Set([
  'Urethra',
  'Urogenital region',
  'External pudendal veins',
  'Superficial external pudendal artery',
  'Genital branch of genitofemoral nerve',
]);

/** De que corpo é a peça: `f`, `m` ou `null` (vale para os dois). */
export function sexOf(system: SystemId, base: string, ancestry: string[]): Sex | null {
  if (system === 'female') return 'f';
  if (MALE_SHAPE.has(base)) return 'm';
  return [base, ...ancestry].some((n) => MALE.test(n)) ? 'm' : null;
}
