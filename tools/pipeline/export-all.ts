import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { FBX_DIR_IN_REPO, FBX_FILES, RAW_DIR, VENDOR_DIR } from './config.ts';
import { runBlender } from './blender-run.ts';

/** Exporta os 9 FBX (N em paralelo). Pula sistemas cujo .glb e .nodes.json são mais novos que o FBX. */
export async function exportAll(opts: { concurrency?: number; force?: boolean } = {}): Promise<void> {
  const queue = [...FBX_FILES];
  const worker = async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      const fbx = join(VENDOR_DIR, FBX_DIR_IN_REPO, item.file);
      const glb = join(RAW_DIR, `${item.system}.glb`);
      const json = join(RAW_DIR, `${item.system}.nodes.json`);
      const fresh =
        !opts.force && existsSync(glb) && existsSync(json) &&
        statSync(glb).mtimeMs > statSync(fbx).mtimeMs && statSync(json).mtimeMs > statSync(fbx).mtimeMs;
      if (fresh) {
        console.log(`  blender: ${item.system} (cache)`);
        continue;
      }
      const t = Date.now();
      await runBlender(fbx, item.system, RAW_DIR);
      console.log(`  blender: ${item.system} ${((Date.now() - t) / 1000).toFixed(1)} s`);
    }
  };
  await Promise.all(Array.from({ length: opts.concurrency ?? 3 }, worker));
}

if (import.meta.url === `file:///${process.argv[1]?.replace(/\\/g, '/')}`) {
  exportAll({ force: process.argv.includes('--force') }).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
