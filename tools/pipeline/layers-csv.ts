import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import Papa from 'papaparse';

export interface CollectionRef {
  collection: string;
  subgroup: string;
}

/** 1ª linha = subgrupos (colunas); cada célula não vazia abaixo = nome cru (com lado, ex.: `Eyebrow.r`). */
export function parseCollectionCsv(collection: string, csvText: string): Map<string, CollectionRef> {
  const rows = Papa.parse<string[]>(csvText.replace(/^﻿/, ''), { header: false, skipEmptyLines: true }).data;
  const header = (rows[0] ?? []).map((h) => h.trim());
  const out = new Map<string, CollectionRef>();
  for (const row of rows.slice(1)) {
    row.forEach((cell, i) => {
      const name = cell?.trim();
      const subgroup = header[i];
      if (name && subgroup) out.set(name, { collection, subgroup });
    });
  }
  return out;
}

/** Lê todos os `Collections - <Nome>.csv`; um nome pode aparecer em várias coleções. */
export function loadAllCollections(dir: string): Map<string, CollectionRef[]> {
  const all = new Map<string, CollectionRef[]>();
  for (const file of readdirSync(dir)) {
    const m = file.match(/^Collections - (.+)\.csv$/);
    if (!m) continue;
    const parsed = parseCollectionCsv(m[1]!, readFileSync(join(dir, file), 'utf8'));
    for (const [name, ref] of parsed) all.set(name, [...(all.get(name) ?? []), ref]);
  }
  return all;
}
