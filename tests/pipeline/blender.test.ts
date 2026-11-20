import { test, expect } from 'vitest';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { BLENDER_PATH, FBX_DIR_IN_REPO, VENDOR_DIR } from '../../tools/pipeline/config.ts';
import { runBlender } from '../../tools/pipeline/blender-run.ts';
import type { RawNode, SystemNodes } from '../../tools/pipeline/types.ts';

const fbx = (f: string) => join(VENDOR_DIR, FBX_DIR_IN_REPO, f);
const ready = existsSync(BLENDER_PATH) && existsSync(fbx('LymphoidOrgans100.fbx'));

test.skipIf(!ready)(
  'LymphoidOrgans: 164 estruturas, zero rótulos, corpo em pé em Y, chaves batem com o GLB',
  async () => {
    const tmp = mkdtempSync(join(tmpdir(), 'atlas-blender-'));
    await runBlender(fbx('LymphoidOrgans100.fbx'), 'lymphoid', tmp);

    const j = JSON.parse(readFileSync(join(tmp, 'lymphoid.nodes.json'), 'utf8')) as SystemNodes;
    const meshes = j.nodes.filter((n: RawNode) => n.type === 'MESH');
    expect(meshes).toHaveLength(164);
    expect(j.nodes.some((n) => /\.(j|i)(\.\d{3})?$/.test(n.key))).toBe(false);
    expect(j.nodes.some((n) => n.key.startsWith('Cross Section'))).toBe(false);
    expect(j.labels.length).toBe(56);

    const keys = new Set(j.nodes.map((n) => n.key));
    expect(j.nodes.every((n) => n.parentKey === null || keys.has(n.parentKey))).toBe(true);

    const maxY = Math.max(...meshes.map((n) => n.bbox![1][1]));
    expect(maxY).toBeGreaterThan(1.5);
    expect(maxY).toBeLessThan(1.9);

    expect(existsSync(join(tmp, 'lymphoid.glb'))).toBe(true);
    const glbNames = (await new NodeIO().read(join(tmp, 'lymphoid.glb'))).getRoot().listNodes().map((n) => n.getName());
    for (const m of meshes) expect(glbNames).toContain(m.key);

    // EMPTYs sem nenhum MESH descendente foram removidos
    const hasMeshBelow = (key: string): boolean =>
      j.nodes.some((n) => n.parentKey === key && (n.type === 'MESH' || hasMeshBelow(n.key)));
    for (const e of j.nodes.filter((n) => n.type === 'EMPTY')) expect(hasMeshBelow(e.key)).toBe(true);
  },
  180_000,
);
