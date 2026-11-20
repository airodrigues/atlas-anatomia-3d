import { mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { Document, NodeIO, type Node } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { cloneDocument, dedup, mergeDocuments, meshopt, prune, simplify, unpartition, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { LOD_RATIOS, TINY_DIAGONAL_M, type SystemId } from './config.ts';
import type { Structure } from './types.ts';

export interface ChunkReport {
  chunk: string;
  lod: number;
  file: string;
  bytes: number;
  tris: number;
  /** Triângulos deste LOD / triângulos do LOD0 do chunk. */
  ratio: number;
}

export async function createIO(): Promise<NodeIO> {
  await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
  return new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
}

const diagonal = (s: Structure): number => {
  if (!s.bbox) return 0;
  const [a, b] = s.bbox;
  return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
};
const isTiny = (s: Structure) => diagonal(s) < TINY_DIAGONAL_M;

function trisOf(node: Node): number {
  const mesh = node.getMesh();
  if (!mesh) return 0;
  return mesh.listPrimitives().reduce((acc, p) => {
    const idx = p.getIndices();
    return acc + (idx ? idx.getCount() : (p.getAttribute('POSITION')?.getCount() ?? 0)) / 3;
  }, 0);
}

/** Monta o documento de um chunk: só os nós das estruturas, achatados na raiz, renomeados para o id. */
async function buildChunkDoc(structs: Structure[], systemDocs: Map<SystemId, Document>): Promise<Document> {
  const target = new Document();
  target.createBuffer();
  const scene = target.createScene('Scene');

  const bySystem = new Map<SystemId, Structure[]>();
  for (const s of structs) bySystem.set(s.system, [...(bySystem.get(s.system) ?? []), s]);

  for (const [system, list] of bySystem) {
    const src = cloneDocument(systemDocs.get(system)!);
    const wanted = new Map(list.map((s) => [s.sourceKey, s.id]));
    const srcScene = src.getRoot().listScenes()[0]!;
    const kept = new Set<Node>();
    for (const node of src.getRoot().listNodes()) {
      const id = wanted.get(node.getName());
      if (id && node.getMesh()) {
        node.setMatrix(node.getWorldMatrix()); // preserva a posição ao achatar a hierarquia
        node.setName(id).setExtras({ id });
        kept.add(node);
      }
    }
    for (const node of kept) srcScene.addChild(node); // addChild remove do pai anterior
    for (const node of src.getRoot().listNodes()) if (!kept.has(node)) node.dispose();
    const missing = list.filter((s) => ![...kept].some((n) => n.getName() === s.id));
    if (missing.length) throw new Error(`Nós não encontrados no GLB de ${system}: ${missing.slice(0, 5).map((s) => s.sourceKey).join(', ')}`);
    mergeDocuments(target, src);
  }

  for (const s of target.getRoot().listScenes()) {
    if (s === scene) continue;
    for (const child of s.listChildren()) scene.addChild(child);
    s.dispose();
  }
  await target.transform(unpartition(), dedup(), weld(), prune());
  return target;
}

export async function optimizeAll(structures: Structure[], rawDir: string, outDir: string): Promise<ChunkReport[]> {
  const io = await createIO();
  mkdirSync(outDir, { recursive: true });

  const systemDocs = new Map<SystemId, Document>();
  const chunks = new Map<string, Structure[]>();
  for (const s of structures) {
    if (s.isGroup || !s.chunk) continue;
    chunks.set(s.chunk, [...(chunks.get(s.chunk) ?? []), s]);
    if (!systemDocs.has(s.system)) systemDocs.set(s.system, await io.read(join(rawDir, `${s.system}.glb`)));
  }

  const report: ChunkReport[] = [];
  for (const [chunk, list] of [...chunks].sort(([a], [b]) => a.localeCompare(b))) {
    const t0 = Date.now();
    const base = await buildChunkDoc(list, systemDocs);
    const byId = new Map(list.map((s) => [s.id, s]));
    const perLod = new Map<string, number[]>();
    let lod0Tris = 0;

    for (const [lod, ratio] of [[0, 1], [1, LOD_RATIOS.lod1], [2, LOD_RATIOS.lod2]] as const) {
      const doc = lod === 0 ? base : cloneDocument(base);
      if (lod === 1) {
        for (const n of doc.getRoot().listNodes()) if (isTiny(byId.get(n.getName())!)) n.dispose();
        await doc.transform(prune());
      }
      if (lod > 0) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.01, lockBorder: true }));

      let tris = 0;
      for (const n of doc.getRoot().listNodes()) {
        const t = trisOf(n);
        tris += t;
        perLod.set(n.getName(), [...(perLod.get(n.getName()) ?? []), t]);
      }
      if (lod === 0) lod0Tris = tris;

      await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'high' }));
      const file = `${chunk}.lod${lod}.glb`;
      await io.write(join(outDir, file), doc);
      report.push({ chunk, lod, file, bytes: statSync(join(outDir, file)).size, tris, ratio: lod0Tris ? tris / lod0Tris : 1 });
    }

    for (const [id, lods] of perLod) byId.get(id)!.lods = lods;
    console.log(`  chunk ${chunk}: ${list.length} estruturas, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  }
  return report;
}
