import { test, expect, beforeAll } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Document, NodeIO, type Node } from '@gltf-transform/core';
import { createIO, optimizeAll } from '../../tools/pipeline/optimize.ts';
import type { Structure } from '../../tools/pipeline/types.ts';

/** Esfera UV indexada (segs×rings) com centro e raio dados. */
function sphere(doc: Document, name: string, radius: number, segs = 48, rings = 32): Node {
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  for (let r = 0; r <= rings; r++) {
    const v = (r / rings) * Math.PI;
    for (let s = 0; s <= segs; s++) {
      const u = (s / segs) * Math.PI * 2;
      const n = [Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)];
      nor.push(...n);
      pos.push(n[0]! * radius, n[1]! * radius + 1, n[2]! * radius);
    }
  }
  for (let r = 0; r < rings; r++) for (let s = 0; s < segs; s++) {
    const a = r * (segs + 1) + s, b = a + segs + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const buf = doc.getRoot().listBuffers()[0] ?? doc.createBuffer();
  const prim = doc.createPrimitive()
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(pos)).setBuffer(buf))
    .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(nor)).setBuffer(buf))
    .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(idx)).setBuffer(buf));
  return doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim));
}

const fake = (id: string, sourceKey: string, r: number): Structure => ({
  id, sourceKey, rawName: sourceKey, display: id, base: id, system: 'visceral', layer: 'organs', tissue: 'organ',
  side: null, isVariant: false, attachment: null, isGroup: false, parent: null, children: [],
  bbox: [[-r, 1 - r, -r], [r, 1 + r, r]], center: [0, 1, 0], tris: 0, hasUV: false,
  license: 'CC-BY-SA-4.0', nonCommercial: false, chunk: 'organs', lods: [],
});

let rawDir = '';
let outDir = '';
const structures = [fake('a', 'Big organ.001', 0.1), fake('b', 'Tiny gland', 0.004)];

beforeAll(async () => {
  rawDir = mkdtempSync(join(tmpdir(), 'atlas-raw-'));
  outDir = mkdtempSync(join(tmpdir(), 'atlas-out-'));
  const doc = new Document();
  doc.createBuffer();
  const scene = doc.createScene('Scene');
  const group = doc.createNode('Some group.g');
  scene.addChild(group);
  group.addChild(sphere(doc, 'Big organ.001', 0.1));
  scene.addChild(sphere(doc, 'Tiny gland', 0.004));
  scene.addChild(sphere(doc, 'Not in chunk', 0.05));
  await new NodeIO().write(join(rawDir, 'visceral.glb'), doc);
});

test('LOD reduz triângulos, preserva ids e pula LOD1 de minúsculas', async () => {
  const report = await optimizeAll(structures, rawDir, outDir);

  const io = await createIO();
  const lod0 = await io.read(join(outDir, 'organs.lod0.glb'));
  expect(lod0.getRoot().listNodes().map((n) => n.getName()).sort()).toEqual(['a', 'b']);
  expect(lod0.getRoot().listNodes().every((n) => (n.getExtras() as { id?: string }).id === n.getName())).toBe(true);
  expect(lod0.getRoot().listExtensionsUsed().map((e) => e.extensionName)).toContain('EXT_meshopt_compression');

  const [a, b] = structures;
  expect(a!.lods).toHaveLength(3);
  expect(a!.lods[1]!).toBeLessThanOrEqual(a!.lods[0]! * 0.55);
  expect(a!.lods[2]!).toBeLessThan(a!.lods[1]!);
  expect(b!.lods).toHaveLength(2); // minúscula: só LOD0 + LOD2

  const lod1 = await io.read(join(outDir, 'organs.lod1.glb'));
  expect(lod1.getRoot().listNodes().map((n) => n.getName())).toEqual(['a']);

  expect(report.map((r) => `${r.chunk}:${r.lod}`).sort()).toEqual(['organs:0', 'organs:1', 'organs:2']);
  expect(report.every((r) => r.bytes > 0 && r.tris > 0)).toBe(true);
}, 60_000);
