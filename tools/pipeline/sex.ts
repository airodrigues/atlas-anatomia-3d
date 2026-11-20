import type { Sex, SystemId } from './types.ts';

/** Nomes (da peça ou de um ancestral) que só existem no corpo masculino. */
const MALE = /\bpenis\b|\btestis\b|testicular|^male (genital system|internal genitalia|external genitalia)$|^prostate$|^seminal gland$|^ductus deferens$|^epididymis$|^ejaculatory duct$/i;
/**
 * Peças do corpo-base que têm a forma masculina e por isso somem no corpo feminino:
 * a uretra (longa, por dentro do pênis) e a pele da região genital.
 */
const MALE_SHAPE = new Set(['Urethra', 'Urogenital region']);

/** De que corpo é a peça: `f`, `m` ou `null` (vale para os dois). */
export function sexOf(system: SystemId, base: string, ancestry: string[]): Sex | null {
  if (system === 'female') return 'f';
  if (MALE_SHAPE.has(base)) return 'm';
  return [base, ...ancestry].some((n) => MALE.test(n)) ? 'm' : null;
}
