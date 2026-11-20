import type { Attachment, NameKind, Side } from './types.ts';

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
  /** Área de origem (`.o[n]l/r`) ou inserção (`.e[n]l/r`) de músculo sobre o osso. */
  attachment: Attachment;
}

const BLENDER_DUP = /\.\d{3}$/;
const SUFFIX = /\.(l|r|j|i|g|t|s)$/;
const ATTACH = /\.([oe])\d*([lr])$/;
const COMBINING_MARKS = new RegExp('[\\u0300-\\u036f]', 'g');

export function parseName(raw: string): ParsedName {
  const rawName = raw.trim().replace(BLENDER_DUP, '');
  if (/^Cross Section [XYZ]\b/.test(rawName)) {
    return { rawName, base: rawName, display: rawName, side: null, kind: 'cross-section', isVariant: false, attachment: null };
  }

  let base = rawName;
  let side: Side = null;
  let kind: NameKind = 'structure';
  let attachment: Attachment = null;

  const att = base.match(ATTACH);
  if (att) {
    attachment = att[1] === 'o' ? 'origin' : 'insertion';
    side = att[2] as 'l' | 'r';
    base = base.slice(0, -att[0].length);
  }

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
  return { rawName, base, display, side, kind, isVariant, attachment };
}

/** Slug ASCII estável: minúsculas, `[a-z0-9]` separados por `-`, com `-origem`/`-insercao` e `-l`/`-r` no fim. */
export function slugify(base: string, side: Side, attachment: Attachment = null): string {
  const core =
    base
      .normalize('NFD')
      .replace(COMBINING_MARKS, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'sem-nome';
  const att = attachment === 'origin' ? '-origem' : attachment === 'insertion' ? '-insercao' : '';
  return side ? `${core}${att}-${side}` : `${core}${att}`;
}
