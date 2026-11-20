import type { SystemId } from './config.ts';
import { baseOf, DERIVED_PIECES, FEMALE_LICENSE } from './female/table.ts';

export interface LicenseInfo {
  license: string;
  nonCommercial: boolean;
  credit?: string;
}

const DEFAULT: LicenseInfo = { license: 'CC-BY-SA-4.0', nonCommercial: false };
const DERIVED = new Set(DERIVED_PIECES.map((p) => baseOf(p.key)));

/**
 * Licença por estrutura. Regras NC conhecidas:
 * - "Anatomy of the Inner Ear" (University of Dundee, CC BY-NC-SA 4.0) → tudo dentro de `Internal ear.g`.
 * - "Kidney" by lissiecowley (CC BY-NC 4.0): não aparece como objeto separado nos FBX do GitHub
 *   (só `Kidney.l/.r` do BodyParts3D) — registrado como não identificado no relatório.
 */
export function licenseFor(system: SystemId, base: string, ancestry: string[]): LicenseInfo {
  if (system === 'nervous' && [base, ...ancestry].some((n) => /^internal ear$/i.test(n))) {
    return { license: 'CC-BY-NC-SA-4.0', nonCommercial: true, credit: 'Anatomy of the Inner Ear, University of Dundee' };
  }
  // peças femininas vêm da HRA (CC BY 4.0); as derivadas do próprio corpo-base seguem a licença dele
  if (system === 'female' && !DERIVED.has(base)) return { ...FEMALE_LICENSE };
  return { ...DEFAULT };
}
