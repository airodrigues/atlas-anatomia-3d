import type { Sex } from '../../tools/pipeline/types.ts';

/** Corpo mostrado. O corpo-base é masculino; no feminino somem as peças masculinas e entram as femininas. Sem dependências: a interface importa daqui. */
export type Body = Sex;

export const DEFAULT_BODY: Body = 'm';
export const BODY_STORAGE_KEY = 'atlas.corpo';

export const BODIES: { id: Body; label: string; param: string }[] = [
  { id: 'm', label: 'Masculino', param: 'masculino' },
  { id: 'f', label: 'Feminino', param: 'feminino' },
];

const isBody = (v: string | null): v is Body => v === 'm' || v === 'f';

/** `?corpo=feminino` (ou `masculino`) no endereço ganha da preferência salva. */
export function resolveBody(search: string, stored: string | null): Body {
  const fromUrl = new URLSearchParams(search).get('corpo');
  const byParam = BODIES.find((b) => b.param === fromUrl);
  if (byParam) return byParam.id;
  return isBody(stored) ? stored : DEFAULT_BODY;
}
