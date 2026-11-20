import type { Engine } from '../engine/engine';

// "lado esquerdo" e não "esquerdo": o nome pode ser feminino (Patela, Tíbia, Artéria femoral)
const SIDE = { l: ' (lado esquerdo)', r: ' (lado direito)' } as const;

/** Acrescenta o lado, a não ser que o nome já o diga ("Artéria testicular direita"). */
export function withSide(text: string, side: 'l' | 'r' | null): string {
  if (!side || /esquerd|direit/i.test(text)) return text;
  return text + SIDE[side];
}

/** Nome de ficha para usar no meio de uma frase: sem o parêntese de apoio e com minúscula só na inicial. */
export function inlineName(nome: string): string {
  const base = nome.replace(/\s*\([^)]*\)\s*$/, '');
  return base.charAt(0).toLowerCase() + base.slice(1);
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

/**
 * Rótulo do item um nível acima. Num grupo (sistema, região) a parte "faz parte" dele; quando o item de cima
 * é outra peça (o tronco de um vaso ou nervo, o osso de uma área de fixação), dizemos só que está ligado a ela.
 */
export const rotuloAcima = (isGroup: boolean): string => (isGroup ? 'Faz parte de' : 'Ligado a');
export const VER_ORGAOS_FEMININOS = 'Ver útero, ovários e tubas';
export const TAG_INGLES = 'nome técnico em inglês';
export const ROTULO_INGLES = 'Em inglês';
export const ROTULO_BOM_SABER = 'Bom saber';
export const AVISO = 'Conteúdo educativo. Não substitui avaliação médica.';
/** Limites do corpo feminino, sempre à vista quando ele está escolhido. */
export const NOTA_FEMININO =
  'Os órgãos femininos vêm de outro modelo e foram encaixados neste corpo, que é masculino: posição, tamanho e formato são aproximados. Não há vulva, e da vagina só aparece a parte de cima.';
/** Registro de que o aviso geral foi lido; mudar a versão faz o aviso reaparecer para todos. */
export const AVISO_KEY = 'atlas.aviso';
export const AVISO_VERSION = '1';
