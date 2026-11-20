import type { NameKind, Side } from './types.ts';

export interface ParsedName {
  /** Nome sem o sufixo de duplicata do Blender (`.001`). */
  rawName: string;
  /** Nome sem nenhum sufixo — chave para definições e CSV. */
  base: string;
  /** Nome para exibição: `base` sem parênteses externos. */
  display: string;
  side: Side;
  kind: NameKind;
  isVariant: boolean;
}

const BLENDER_DUP = /\.\d{3}$/;
const SUFFIX = /\.(l|r|j|i|g|t|s)$/;

export function parseName(raw: string): ParsedName {
  const rawName = raw.trim().replace(BLENDER_DUP, '');
  if (/^Cross Section [XYZ]\b/.test(rawName)) {
    return { rawName, base: rawName, display: rawName, side: null, kind: 'cross-section', isVariant: false };
  }

  let base = rawName;
  let side: Side = null;
  let kind: NameKind = 'structure';
  // Sufixos podem empilhar (ex.: "Nome.l.j" raramente); consome do fim para o começo.
  for (let m = base.match(SUFFIX); m; m = base.match(SUFFIX)) {
    const s = m[1];
    if (s === 'l' || s === 'r') side = side ?? s;
    else if (s === 'j' || s === 'i') kind = 'label';
    else if (s === 'g' && kind !== 'label') kind = 'group';
    base = base.slice(0, -2);
  }

  const isVariant = /^\(.*\)$/.test(base);
  const display = isVariant ? base.slice(1, -1).trim() : base;
  return { rawName, base, display, side, kind, isVariant };
}

/** Slug ASCII estável: minúsculas, `[a-z0-9]` separados por `-`, com `-l`/`-r` no fim. */
export function slugify(base: string, side: Side): string {
  const core =
    base
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'sem-nome';
  return side ? `${core}-${side}` : core;
}
