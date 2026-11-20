/**
 * `npm run assets` — gera tudo a partir do GitHub do Z-Anatomy e da biblioteca da HRA (peças femininas):
 * fetch → Blender (por sistema) → peças femininas → structures → chunks → LOD + meshopt → dados + relatório.
 * Flags: --skip-fetch (usa vendor/ como está), --force (re-exporta no Blender).
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { EXPECTED_STRUCTURES, FBX_DIR_IN_REPO, FBX_FILES, PUBLIC_DATA_DIR, PUBLIC_MODELS_DIR, RAW_DIR, ROOT, VENDOR_DIR } from './config.ts';
import { fetchAll } from './fetch.ts';
import { exportAll } from './export-all.ts';
import { loadAllCollections } from './layers-csv.ts';
import { buildStructures } from './build-structures.ts';
import { assignChunks } from './chunks.ts';
import { optimizeAll } from './optimize.ts';
import { buildManifest, renderReport, validate, warnings } from './report.ts';
import { parseName, slugify } from './names.ts';
import { runContentBuild } from '../content/build.ts';
import { buildFemale, HRA_DIR_NAME } from './female/build.ts';
import { fetchFemale } from './female/source.ts';
import { DERIVED_PIECES, FEMALE_PIECES } from './female/table.ts';
import type { SystemNodes } from './types.ts';

const args = new Set(process.argv.slice(2));
const HRA_DIR = join(ROOT, 'vendor', HRA_DIR_NAME);
/** Estruturas do corpo-base mais as peças femininas. */
const EXPECTED = EXPECTED_STRUCTURES + FEMALE_PIECES.length + DERIVED_PIECES.length;
const step = (msg: string) => console.log(`\n▶ ${msg}`);

async function main(): Promise<number> {
  const t0 = Date.now();

  step('1/5 Download do GitHub');
  if (args.has('--skip-fetch')) console.log('  pulado (--skip-fetch)');
  else {
    try {
      const r = await fetchAll();
      console.log(`  baixados ${r.downloaded}, já atualizados ${r.skipped}`);
    } catch (e) {
      const haveAll = FBX_FILES.every((f) => existsSync(join(VENDOR_DIR, FBX_DIR_IN_REPO, f.file)));
      if (!haveAll) throw e;
      console.warn(`  ⚠️ download falhou (${(e as Error).message}); seguindo com vendor/ existente`);
    }
    const f = await fetchFemale({ destDir: HRA_DIR });
    console.log(`  peças femininas (HRA): baixados ${f.downloaded}, já conferidos ${f.skipped}`);
  }

  step('2/5 Exportação no Blender');
  await exportAll({ force: args.has('--force') });
  const female = await buildFemale({ vendorDir: join(ROOT, 'vendor'), rawDir: RAW_DIR });
  console.log(`  peças femininas: ${female.pieces} peças, ${female.tris.toLocaleString('pt-BR')} triângulos`);

  step('3/5 Estruturas, classificação e chunks');
  const systems = [...FBX_FILES.map((f) => f.system), 'female' as const].map((system) => JSON.parse(readFileSync(join(RAW_DIR, `${system}.nodes.json`), 'utf8')) as SystemNodes);
  const structures = buildStructures(systems, loadAllCollections(join(VENDOR_DIR, 'Resources', 'Layers')));
  assignChunks(structures);
  console.log(`  ${structures.filter((s) => !s.isGroup).length} estruturas, ${structures.filter((s) => s.isGroup).length} grupos`);

  step('4/5 Chunks GLB (LOD0/1/2 + meshopt)');
  rmSync(PUBLIC_MODELS_DIR, { recursive: true, force: true });
  const report = await optimizeAll(structures, RAW_DIR, PUBLIC_MODELS_DIR);

  step('5/5 Dados, validação e relatório');
  mkdirSync(PUBLIC_DATA_DIR, { recursive: true });
  const manifest = buildManifest(structures, report);
  const labels = systems.flatMap((sys) =>
    sys.labels.map((l) => {
      const p = parseName(l.name);
      return { id: slugify(p.base, p.side), system: sys.system, position: l.position };
    }),
  );
  const licenses = Object.fromEntries(
    structures.filter((s) => !s.isGroup).map((s) => [s.id, { license: s.license, nonCommercial: s.nonCommercial, ...(s.credit ? { credit: s.credit } : {}) }]),
  );
  writeFileSync(join(PUBLIC_DATA_DIR, 'structures.json'), JSON.stringify(structures));
  writeFileSync(join(PUBLIC_DATA_DIR, 'labels.json'), JSON.stringify(labels));
  writeFileSync(join(PUBLIC_DATA_DIR, 'licenses.json'), JSON.stringify(licenses));
  writeFileSync(join(PUBLIC_DATA_DIR, 'manifest.json'), JSON.stringify(manifest, null, 1));

  const errors = validate(structures, manifest, EXPECTED);
  const warns = warnings(manifest);
  writeFileSync(join(ROOT, 'assets-report.md'), renderReport(structures, manifest, errors, warns, EXPECTED));

  const content = runContentBuild();
  console.log(`  conteúdo: ${Object.keys(content.entries).length} fichas · por via ${JSON.stringify(content.stats)}`);
  console.log(`  LOD0 ${(manifest.lod0Bytes / 1e6).toFixed(1)} MB · todos os LODs ${(manifest.totalBytes / 1e6).toFixed(1)} MB`);
  for (const w of warns) console.log(`  ⚠️ ${w}`);
  for (const e of errors) console.log(`  ❌ ${e}`);
  console.log(`\n${errors.length ? 'FALHOU' : 'OK'} em ${((Date.now() - t0) / 1000).toFixed(0)} s — ver assets-report.md`);
  return errors.length ? 1 : 0;
}

main().then(
  (code) => process.exit(code),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
