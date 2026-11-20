import type { Engine } from '../engine/engine';

// "lado esquerdo" e não "esquerdo": o nome pode ser feminino (Patela, Tíbia, Artéria femoral)
const SIDE = { l: ' (lado esquerdo)', r: ' (lado direito)' } as const;

/** Nome a exibir de uma estrutura; `ingles` = ainda sem nome em português escrito à mão. */
export function displayName(engine: Engine, id: string): { text: string; ingles: boolean } {
  const n = engine.nameOf(id);
  return { text: n.text + (n.side ? SIDE[n.side] : ''), ingles: !n.manual };
}

export const TAG_INGLES = 'nome técnico em inglês';
export const AVISO = 'Conteúdo educativo. Não substitui avaliação médica.';
