/**
 * `npm run alvos` compara os alvos do mouse com o retrato em tests/content/alvos.json;
 * `npm run alvos -- gravar` regrava o retrato (só quando a mudança de alvo é deliberada).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PUBLIC_DATA_DIR, ROOT } from '../pipeline/config.ts';
import type { Structure } from '../pipeline/types.ts';
import { loadEntries } from './build.ts';
import { resolveContent } from './resolve.ts';

const FILE = join(ROOT, 'tests', 'content', 'alvos.json');
const structures = JSON.parse(readFileSync(join(PUBLIC_DATA_DIR, 'structures.json'), 'utf8')) as Structure[];
const r = resolveContent(structures, loadEntries());
const now: Record<string, number> = {};
for (const s of structures) { const l = r.get(s.id)!.landmark; if (l) now[l] = (now[l] ?? 0) + 1; }
const sorted = Object.fromEntries(Object.entries(now).sort(([a], [b]) => a.localeCompare(b)));
if (process.argv[2] === 'gravar' || !existsSync(FILE)) { writeFileSync(FILE, JSON.stringify(sorted, null, 1) + '\n'); console.log('gravado:', Object.keys(sorted).length, 'alvos'); }
else {
  const before = JSON.parse(readFileSync(FILE, 'utf8')) as Record<string, number>;
  const diff: string[] = [];
  for (const k of new Set([...Object.keys(before), ...Object.keys(sorted)])) if (before[k] !== sorted[k]) diff.push(`${k}: ${before[k] ?? '—'} → ${sorted[k] ?? '—'}`);
  console.log(diff.length ? 'MUDOU:\n' + diff.join('\n') : `alvos inalterados (${Object.keys(sorted).length})`);
}
