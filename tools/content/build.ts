/**
 * `npm run content` — valida as fichas de `content/pt-BR/*.json`, resolve a herança para todas as estruturas
 * e grava `public/data/content.json` (o que o site carrega).
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PUBLIC_DATA_DIR, ROOT, VENDOR_DIR } from '../pipeline/config.ts';
import type { Structure } from '../pipeline/types.ts';
import { buildNames, loadNames, type NameSources } from './names.ts';
import { resolveContent, type Via } from './resolve.ts';
import { baseKey, lintWording, validateEntry, type Entry } from './schema.ts';

export const CONTENT_DIR = join(ROOT, 'content', 'pt-BR');
const DEFINITIONS_DIR = join(VENDOR_DIR, 'Z-Anatomy PC', 'Assets', 'Definitions');

export interface ContentJson {
  entries: Record<string, Entry>;
  /** id → [ficha própria, ficha herdada, via, parte reconhecível] */
  ids: Record<string, [string | null, string, Via, string | null]>;
  /** Descrição automática por nome-base (Wikipédia via Z-Anatomy, tradução automática). */
  descriptions: Record<string, string>;
  /** Nome em português por nome-base (dicionário escrito à mão, sem revisão); quem tem ficha usa o nome da ficha. */
  names: Record<string, string>;
  stats: Record<Via, number>;
}

/** Lê todas as fichas (`*.json` com um array de fichas cada). Chave repetida é erro. */
export function loadEntries(dir = CONTENT_DIR): Map<string, Entry> {
  const entries = new Map<string, Entry>();
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
    for (const e of JSON.parse(readFileSync(join(dir, file), 'utf8')) as Entry[]) {
      if (entries.has(e.key)) throw new Error(`Ficha repetida: ${e.key} (${file})`);
      entries.set(e.key, e);
    }
  }
  return entries;
}

/** 1º parágrafo útil da seção em português da definição (≤ 2 frases, ≤ 400 caracteres). */
export function autoDescription(text: string): string | null {
  const i = text.indexOf(';;;PT;;;');
  if (i < 0) return null;
  const j = text.indexOf(';;;FR;;;', i);
  const lines = text.slice(i + 8, j < 0 ? undefined : j).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const para = lines.slice(1).find((l) => !l.startsWith('=') && l.length >= 40 && !/https?:/.test(l));
  if (!para) return null;
  const sentences = para.match(/[^.!?]+[.!?]+/g) ?? [para];
  let out = '';
  for (const s of sentences.slice(0, 2)) if ((out + s).length <= 400) out += s;
  return (out || para.slice(0, 400)).trim();
}

export function buildContent(structures: Structure[], entries: Map<string, Entry>, nameSources?: NameSources): ContentJson {
  const problems = [...entries.values()].flatMap((e) => [...validateEntry(e), ...lintWording(e)]);
  const known = new Set(structures.filter((s) => !s.attachment).map(baseKey));
  for (const k of entries.keys()) if (!k.startsWith('@') && !known.has(k)) problems.push(`${k}: nenhuma estrutura tem este nome-base`);
  if (problems.length) throw new Error('Fichas inválidas:\n' + problems.join('\n'));

  let names: Record<string, string> = {};
  if (nameSources) {
    const n = buildNames(structures, entries, nameSources);
    if (n.problems.length) throw new Error('Nomes inválidos:\n' + n.problems.join('\n'));
    if (n.pending.length) throw new Error(`Nomes sem decisão (${n.pending.length}); traduza ou ponha nas exceções:\n` + n.pending.join('\n'));
    names = n.names;
  }

  const resolved = resolveContent(structures, entries);
  const stats: Record<Via, number> = { propria: 0, orgao: 0, ancestral: 0, camada: 0, isenta: 0 };
  const ids: ContentJson['ids'] = {};
  for (const s of structures) {
    const r = resolved.get(s.id)!;
    ids[s.id] = [r.own, r.inherit, r.via, r.landmark];
    if (!s.isGroup) stats[r.via]++;
  }

  const descriptions: Record<string, string> = {};
  if (existsSync(DEFINITIONS_DIR)) {
    const files = new Map(readdirSync(DEFINITIONS_DIR).map((f) => [f.replace(/\.txt$/, '').toLowerCase(), f]));
    for (const s of structures) {
      const key = baseKey(s);
      if (s.attachment || key in descriptions || entries.has(key)) continue;
      const file = files.get(s.display.toLowerCase()) ?? files.get(s.base.toLowerCase());
      const d = file ? autoDescription(readFileSync(join(DEFINITIONS_DIR, file), 'utf8')) : null;
      if (d) descriptions[key] = d;
    }
  }
  return { entries: Object.fromEntries(entries), ids, descriptions, names, stats };
}

export function runContentBuild(): ContentJson {
  const structures = JSON.parse(readFileSync(join(PUBLIC_DATA_DIR, 'structures.json'), 'utf8')) as Structure[];
  const content = buildContent(structures, loadEntries(), loadNames());
  mkdirSync(PUBLIC_DATA_DIR, { recursive: true });
  writeFileSync(join(PUBLIC_DATA_DIR, 'content.json'), JSON.stringify(content));
  return content;
}

if (import.meta.url === `file:///${process.argv[1]?.replace(/\\/g, '/')}`) {
  const c = runContentBuild();
  const n = Object.keys(c.entries).filter((k) => !k.startsWith('@')).length;
  console.log(`conteúdo: ${n} fichas + ${Object.keys(c.entries).length - n} reservas · ${Object.keys(c.descriptions).length} descrições automáticas`);
  console.log('estruturas por via:', JSON.stringify(c.stats));
  console.log(`nomes traduzidos: ${Object.keys(c.names).length}`);
}
