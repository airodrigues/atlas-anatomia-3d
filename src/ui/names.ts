import type { Engine } from '../engine/engine';

// "lado esquerdo" e não "esquerdo": o nome pode ser feminino (Patela, Tíbia, Artéria femoral)
const SIDE = { l: ' (lado esquerdo)', r: ' (lado direito)' } as const;

/** Acrescenta o lado, a não ser que o nome já o diga ("Artéria testicular direita"). */
export function withSide(text: string, side: 'l' | 'r' | null): string {
  if (!side || /esquerd|direit/i.test(text)) return text;
  return text + SIDE[side];
}

export interface DisplayName {
  text: string;
  /** Sem nome em português: mostra o nome técnico em inglês, marcado. */
  ingles: boolean;
  /** Nome técnico em inglês da fonte, quando o exibido é uma tradução do dicionário (para conferência). */
  tecnico: string | null;
}

/** Nome a exibir de uma estrutura. */
export function displayName(engine: Engine, id: string): DisplayName {
  const n = engine.nameOf(id);
  return { text: withSide(n.text, n.side), ingles: n.origem === 'ingles', tecnico: n.origem === 'traduzido' ? n.tecnico : null };
}

export const TAG_INGLES = 'nome técnico em inglês';
export const ROTULO_INGLES = 'Em inglês';
export const AVISO = 'Conteúdo educativo. Não substitui avaliação médica.';
