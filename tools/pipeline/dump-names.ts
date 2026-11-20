import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FBX_FILES, RAW_DIR, BUILD_DIR } from './config.ts';
import type { RawNode, SystemNodes } from './types.ts';

/** Grava build/names-<system>.txt (árvore indentada) e build/groups-<system>.txt (só EMPTYs com contagem de meshes). */
export function dumpNames(): void {
  for (const { system } of FBX_FILES) {
    const j = JSON.parse(readFileSync(join(RAW_DIR, `${system}.nodes.json`), 'utf8')) as SystemNodes;
    const kids = new Map<string | null, RawNode[]>();
    for (const n of j.nodes) kids.set(n.parentKey, [...(kids.get(n.parentKey) ?? []), n]);
    const meshCount = (k: string): number =>
      (kids.get(k) ?? []).reduce((a, c) => a + (c.type === 'MESH' ? 1 : 0) + meshCount(c.key), 0);
    const all: string[] = [];
    const groups: string[] = [];
    const walk = (parent: string | null, depth: number) => {
      for (const n of kids.get(parent) ?? []) {
        all.push(`${'  '.repeat(depth)}${n.key} [${n.type === 'MESH' ? 'M' : 'E'}]`);
        if (n.type === 'EMPTY' || (kids.get(n.key)?.length ?? 0) > 0)
          groups.push(`${'  '.repeat(depth)}${n.key} (${meshCount(n.key)})`);
        walk(n.key, depth + 1);
      }
    };
    walk(null, 0);
    writeFileSync(join(BUILD_DIR, `names-${system}.txt`), all.join('\n'));
    writeFileSync(join(BUILD_DIR, `groups-${system}.txt`), groups.join('\n'));
  }
}

if (import.meta.url === `file:///${process.argv[1]?.replace(/\\/g, '/')}`) dumpNames();
