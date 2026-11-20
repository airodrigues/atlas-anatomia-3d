/**
 * Gera o sistema `female` em build/raw (female.glb + female.nodes.json), no mesmo formato que o Blender grava
 * para os outros sistemas: malhas em coordenadas do corpo-base, um nó por peça, nome do nó = chave.
 *
 * - Peças da pelve: translação fixa (útero sobre a bexiga, à frente do reto).
 * - Mamas: alinhadas pelo mamilo e assentadas sobre a pele do tórax do corpo-base.
 * - Pele genital: uma ponte lisa e neutra entre a pele vizinha, no lugar da região urogenital masculina.
 * - Uretra: um tubo curto e reto a partir do colo da bexiga do corpo-base.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Document, type NodeIO } from '@gltf-transform/core';
import { MeshoptSimplifier } from 'meshoptimizer';
import { createIO } from '../optimize.ts';
import type { BBox, RawNode, SystemNodes } from '../types.ts';
import {
  boxOf, diffuseFill, drape, edgeWeight, fillHoles, gridMesh, heightMap, smooth, tube, vertexNormals, weld, type Grid, type TriMesh,
} from './geometry.ts';
import { femaleNodes, type Measured } from './nodes.ts';
import { DERIVED_PIECES, FEMALE_PIECES, FIT, type FemalePiece } from './table.ts';

export const HRA_DIR_NAME = 'hra-feminino';

/** Malha de um nó, com todas as primitivas juntas e a transformação do nó aplicada. */
function extract(doc: Document, nodeName: string, where: string): TriMesh {
  const node = doc.getRoot().listNodes().find((n) => n.getName() === nodeName && n.getMesh());
  if (!node) throw new Error(`Nó "${nodeName}" não encontrado em ${where}`);
  const m = node.getWorldMatrix();
  const positions: number[] = [];
  const indices: number[] = [];
  for (const prim of node.getMesh()!.listPrimitives()) {
    const pos = prim.getAttribute('POSITION');
    if (!pos) continue;
    const offset = positions.length / 3;
    const v = [0, 0, 0];
    for (let i = 0; i < pos.getCount(); i++) {
      pos.getElement(i, v);
      positions.push(
        m[0]! * v[0]! + m[4]! * v[1]! + m[8]! * v[2]! + m[12]!,
        m[1]! * v[0]! + m[5]! * v[1]! + m[9]! * v[2]! + m[13]!,
        m[2]! * v[0]! + m[6]! * v[1]! + m[10]! * v[2]! + m[14]!,
      );
    }
    const idx = prim.getIndices();
    if (idx) for (let i = 0; i < idx.getCount(); i++) indices.push(offset + idx.getScalar(i));
    else for (let i = 0; i < pos.getCount(); i++) indices.push(offset + i);
  }
  return weld({ positions: new Float32Array(positions), indices: new Uint32Array(indices) });
}

const translate = (p: Float32Array, [tx, ty, tz]: readonly [number, number, number]): Float32Array => {
  const out = Float32Array.from(p);
  for (let i = 0; i < out.length; i += 3) {
    out[i] = out[i]! + tx;
    out[i + 1] = out[i + 1]! + ty;
    out[i + 2] = out[i + 2]! + tz;
  }
  return out;
};

/** Volume com sinal de uma malha fechada: negativo = faces viradas para dentro. */
function signedVolume(mesh: TriMesh): number {
  const p = mesh.positions;
  let v = 0;
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const a = mesh.indices[t]! * 3, b = mesh.indices[t + 1]! * 3, c = mesh.indices[t + 2]! * 3;
    v += p[a]! * (p[b + 1]! * p[c + 2]! - p[b + 2]! * p[c + 1]!) - p[a + 1]! * (p[b]! * p[c + 2]! - p[b + 2]! * p[c]!) + p[a + 2]! * (p[b]! * p[c + 1]! - p[b + 1]! * p[c]!);
  }
  return v / 6;
}
const flip = (mesh: TriMesh): TriMesh => {
  const indices = Uint32Array.from(mesh.indices);
  for (let t = 0; t < indices.length; t += 3) [indices[t + 1], indices[t + 2]] = [indices[t + 2]!, indices[t + 1]!];
  return { positions: mesh.positions, indices };
};

/** Tira os vértices que nenhum triângulo usa. */
function compact(mesh: TriMesh): TriMesh {
  const remap = new Int32Array(mesh.positions.length / 3).fill(-1);
  const positions: number[] = [];
  const indices = new Uint32Array(mesh.indices.length);
  for (let i = 0; i < mesh.indices.length; i++) {
    const v = mesh.indices[i]!;
    if (remap[v] === -1) {
      remap[v] = positions.length / 3;
      positions.push(mesh.positions[v * 3]!, mesh.positions[v * 3 + 1]!, mesh.positions[v * 3 + 2]!);
    }
    indices[i] = remap[v]!;
  }
  return { positions: new Float32Array(positions), indices };
}

function simplifyTo(mesh: TriMesh, maxTris: number): TriMesh {
  if (mesh.indices.length / 3 <= maxTris) return mesh;
  // erro relativo ao tamanho da peça; 5% deixa reduzir bastante as peças muito densas da origem
  const [indices] = MeshoptSimplifier.simplify(mesh.indices, mesh.positions, 3, maxTris * 3, 0.05);
  return compact({ positions: mesh.positions, indices });
}

interface RawSource {
  doc: Document;
  nodes: RawNode[];
}

/** Malhas da pele do corpo-base (sem pelos) que cruzam uma caixa. */
function skinMeshes(regions: RawSource, box: BBox, except: string[] = []): TriMesh[] {
  const by = new Map(regions.nodes.map((n) => [n.key, n]));
  const isHair = (n: RawNode): boolean => {
    for (let x: RawNode | undefined = n; x; x = x.parentKey ? by.get(x.parentKey) : undefined) if (/hair|eyelash/i.test(x.key)) return true;
    return false;
  };
  const crosses = (b: BBox) => [0, 1, 2].every((k) => b[1][k]! >= box[0][k]! && b[0][k]! <= box[1][k]!);
  return regions.nodes
    .filter((n) => n.type === 'MESH' && n.bbox && !except.includes(n.key) && !isHair(n) && crosses(n.bbox))
    .map((n) => extract(regions.doc, n.key, 'regions.glb'));
}

const MALE_SKIN = ['Urogenital region.l', 'Urogenital region.r'];
/** Pele vizinha mais atrás que isto (m) é o outro lado do corpo visto pelo vão das pernas, não a frente. */
const FRONT_MIN_Z = -0.03;

/**
 * Fechamento neutro da pele genital: onde a pele masculina cobria e não há pele vizinha virada para a frente,
 * entra uma ponte lisa que continua a pele em volta. Devolve as duas metades (esquerda: x ≥ 0).
 */
function caps(regions: RawSource): { l: TriMesh; r: TriMesh } {
  const { x, y, cell, sink, overlap } = FIT.cap;
  const grid: Grid = { x0: -x, y0: y[0], cell, nx: Math.ceil((2 * x) / cell), ny: Math.ceil((y[1] - y[0]) / cell) };
  const box: BBox = [[-x - 0.01, y[0] - 0.01, -0.3], [x + 0.01, y[1] + 0.01, 0.3]];
  const footprint = heightMap(MALE_SKIN.map((k) => extract(regions.doc, k, 'regions.glb')), grid, 'max');
  const front = heightMap(skinMeshes(regions, box, MALE_SKIN), grid, 'max');
  const n = grid.nx * grid.ny;
  const known = new Float32Array(n).fill(NaN);
  let mask = new Uint8Array(n);
  let holes = 0;
  for (let k = 0; k < n; k++) {
    const hasFront = !Number.isNaN(front.z[k]!) && front.z[k]! > FRONT_MIN_Z;
    if (hasFront) known[k] = front.z[k]!;
    else if (!Number.isNaN(footprint.z[k]!)) {
      mask[k] = 1;
      holes++;
    }
  }
  if (!holes) throw new Error('Fechamento da pele genital: nenhum buraco encontrado (a pele masculina mudou?)');
  // a ponte avança um pouco por trás da pele vizinha, para não sobrar fresta
  for (let step = 0; step < overlap; step++) {
    const grown = Uint8Array.from(mask);
    for (let j = 0; j < grid.ny; j++)
      for (let i = 0; i < grid.nx; i++) {
        const k = j * grid.nx + i;
        if (mask[k] || Number.isNaN(known[k]!)) continue;
        if ((i > 0 && mask[k - 1]) || (i < grid.nx - 1 && mask[k + 1]) || (j > 0 && mask[k - grid.nx]) || (j < grid.ny - 1 && mask[k + grid.nx])) grown[k] = 1;
      }
    mask = grown;
  }
  const filled = diffuseFill({ ...grid, z: known }, 2500);
  for (let k = 0; k < n; k++) filled.z[k] = filled.z[k]! - sink;
  const all = gridMesh(filled, mask);
  const side = (keepLeft: boolean): TriMesh => {
    const idx: number[] = [];
    for (let t = 0; t < all.indices.length; t += 3) {
      const cx = (all.positions[all.indices[t]! * 3]! + all.positions[all.indices[t + 1]! * 3]! + all.positions[all.indices[t + 2]! * 3]!) / 3;
      if (cx >= 0 === keepLeft) idx.push(all.indices[t]!, all.indices[t + 1]!, all.indices[t + 2]!);
    }
    return compact({ positions: all.positions, indices: new Uint32Array(idx) });
  };
  return { l: side(true), r: side(false) };
}

/** Mamas de um lado: alinha pelo mamilo e assenta sobre a pele do tórax. */
function breastPieces(pieces: FemalePiece[], meshes: Map<string, TriMesh>, regions: RawSource, side: 'l' | 'r'): void {
  const mine = pieces.filter((p) => p.fit === 'breast' && p.key.endsWith(`.${side}`));
  const nipple = boxOf(meshes.get(`Nipple.${side}`)!.positions);
  const target = [side === 'l' ? FIT.nipple[0] : -FIT.nipple[0], FIT.nipple[1]];
  const shift: [number, number, number] = [target[0]! - (nipple[0][0] + nipple[1][0]) / 2, target[1]! - (nipple[0][1] + nipple[1][1]) / 2, 0];
  for (const p of mine) meshes.set(p.key, { ...meshes.get(p.key)!, positions: translate(meshes.get(p.key)!.positions, shift) });

  const fat = meshes.get(`Breast.${side}`)!;
  const [min, max] = boxOf(fat.positions);
  const cell = 0.002;
  const pad = 0.012;
  const grid: Grid = { x0: min[0] - pad, y0: min[1] - pad, cell, nx: Math.ceil((max[0] - min[0] + 2 * pad) / cell), ny: Math.ceil((max[1] - min[1] + 2 * pad) / cell) };
  const covered = heightMap([fat], grid, 'min');
  const weight = edgeWeight(covered, FIT.breastTaper);
  const back = smooth(fillHoles(covered), 2);
  // só o tronco: os braços ficam de fora (|x| > 0,2 m)
  const torso = skinMeshes(regions, [[-0.2, min[1] - pad, -0.05], [0.2, max[1] + pad, 0.3]]).filter((m) => {
    const b = boxOf(m.positions);
    return Math.max(Math.abs(b[0][0]), Math.abs(b[1][0])) <= 0.2;
  });
  const skin = smooth(fillHoles(heightMap(torso, grid, 'max')), 3);
  for (const p of mine) meshes.set(p.key, { ...meshes.get(p.key)!, positions: drape(meshes.get(p.key)!.positions, back, skin, { sink: FIT.breastSink, thickness: FIT.breastThickness, weight }) });
}

export interface FemaleBuild {
  pieces: number;
  tris: number;
  log: string[];
}

export async function buildFemale(opts: { vendorDir: string; rawDir: string }): Promise<FemaleBuild> {
  const io: NodeIO = await createIO();
  await MeshoptSimplifier.ready;
  const hraDir = join(opts.vendorDir, HRA_DIR_NAME);
  const missing = [...new Set(FEMALE_PIECES.map((p) => p.file))].filter((f) => !existsSync(join(hraDir, f)));
  if (missing.length) throw new Error(`Arquivos da HRA ausentes em ${hraDir}: ${missing.join(', ')}`);

  const docs = new Map<string, Document>();
  const docOf = async (file: string) => docs.get(file) ?? docs.set(file, await io.read(join(hraDir, file))).get(file)!;
  const regions: RawSource = {
    doc: await io.read(join(opts.rawDir, 'regions.glb')),
    nodes: (JSON.parse(readFileSync(join(opts.rawDir, 'regions.nodes.json'), 'utf8')) as SystemNodes).nodes,
  };

  const meshes = new Map<string, TriMesh>();
  for (const p of FEMALE_PIECES) {
    let mesh = extract(await docOf(p.file), p.node, p.file);
    if (signedVolume(mesh) < 0) mesh = flip(mesh);
    if (p.fit === 'pelvis') mesh = { ...mesh, positions: translate(mesh.positions, FIT.pelvis) };
    meshes.set(p.key, mesh);
  }
  breastPieces(FEMALE_PIECES, meshes, regions, 'l');
  breastPieces(FEMALE_PIECES, meshes, regions, 'r');
  const cap = caps(regions);
  for (const p of DERIVED_PIECES) {
    if (p.how === 'cap') meshes.set(p.key, p.key.endsWith('.l') ? cap.l : cap.r);
    else meshes.set(p.key, tube(FIT.urethra.from, FIT.urethra.to, FIT.urethra.radius));
  }

  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc.createScene('Scene');
  const measured = new Map<string, Measured>();
  const log: string[] = [];
  let total = 0;
  for (const p of [...FEMALE_PIECES, ...DERIVED_PIECES]) {
    const before = meshes.get(p.key)!;
    const mesh = 'maxTris' in p ? simplifyTo(before, p.maxTris) : before;
    const tris = mesh.indices.length / 3;
    if (!tris) throw new Error(`Peça feminina sem triângulos: ${p.key}`);
    total += tris;
    const prim = doc
      .createPrimitive()
      .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(mesh.positions)).setBuffer(buffer))
      .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(vertexNormals(mesh))).setBuffer(buffer))
      .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(mesh.indices)).setBuffer(buffer));
    scene.addChild(doc.createNode(p.key).setMesh(doc.createMesh(p.key).addPrimitive(prim)));
    measured.set(p.key, { bbox: boxOf(mesh.positions), tris, verts: mesh.positions.length / 3 });
    log.push(`${p.key}: ${before.indices.length / 3} → ${tris} triângulos`);
  }

  mkdirSync(opts.rawDir, { recursive: true });
  await io.write(join(opts.rawDir, 'female.glb'), doc);
  const nodes: SystemNodes = { system: 'female', nodes: femaleNodes(measured), labels: [] };
  writeFileSync(join(opts.rawDir, 'female.nodes.json'), JSON.stringify(nodes));
  return { pieces: measured.size, tris: total, log };
}
