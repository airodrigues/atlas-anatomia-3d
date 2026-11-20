/**
 * Geometria usada para encaixar as peças femininas (outro corpo) no corpo-base.
 * Funções puras sobre malhas de triângulos; Y para cima, +Z para a frente, metros.
 */
import type { BBox, Vec3 } from '../types.ts';

export interface TriMesh {
  /** x, y, z de cada vértice. */
  positions: Float32Array;
  indices: Uint32Array;
}

export function boxOf(positions: ArrayLike<number>): BBox {
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const v = positions[i + k]!;
      if (v < min[k]!) min[k] = v;
      if (v > max[k]!) max[k] = v;
    }
  return [min, max];
}

/** Junta vértices na mesma posição (até `eps`) e descarta triângulos que ficaram sem área. */
export function weld(mesh: TriMesh, eps = 1e-5): TriMesh {
  const ids = new Map<string, number>();
  const out: number[] = [];
  const remap = new Uint32Array(mesh.positions.length / 3);
  for (let i = 0; i < remap.length; i++) {
    const x = mesh.positions[i * 3]!;
    const y = mesh.positions[i * 3 + 1]!;
    const z = mesh.positions[i * 3 + 2]!;
    const key = `${Math.round(x / eps)},${Math.round(y / eps)},${Math.round(z / eps)}`;
    let id = ids.get(key);
    if (id === undefined) {
      id = ids.size;
      ids.set(key, id);
      out.push(x, y, z);
    }
    remap[i] = id;
  }
  const idx: number[] = [];
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const a = remap[mesh.indices[i]!]!;
    const b = remap[mesh.indices[i + 1]!]!;
    const c = remap[mesh.indices[i + 2]!]!;
    if (a !== b && b !== c && a !== c) idx.push(a, b, c);
  }
  return { positions: new Float32Array(out), indices: new Uint32Array(idx) };
}

/** Normais por vértice (média das faces, ponderada pela área). */
export function vertexNormals(mesh: TriMesh): Float32Array {
  const p = mesh.positions;
  const n = new Float32Array(p.length);
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const a = mesh.indices[i]! * 3;
    const b = mesh.indices[i + 1]! * 3;
    const c = mesh.indices[i + 2]! * 3;
    const ux = p[b]! - p[a]!, uy = p[b + 1]! - p[a + 1]!, uz = p[b + 2]! - p[a + 2]!;
    const vx = p[c]! - p[a]!, vy = p[c + 1]! - p[a + 1]!, vz = p[c + 2]! - p[a + 2]!;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const v of [a, b, c]) {
      n[v] = n[v]! + nx;
      n[v + 1] = n[v + 1]! + ny;
      n[v + 2] = n[v + 2]! + nz;
    }
  }
  for (let i = 0; i < n.length; i += 3) {
    const len = Math.hypot(n[i]!, n[i + 1]!, n[i + 2]!) || 1;
    n[i] = n[i]! / len;
    n[i + 1] = n[i + 1]! / len;
    n[i + 2] = n[i + 2]! / len;
  }
  return n;
}

// ── Mapa de alturas (z em função de x, y) ────────────────────────────────────

export interface Grid {
  x0: number;
  y0: number;
  cell: number;
  nx: number;
  ny: number;
}
export interface HeightMap extends Grid {
  /** Altura no centro de cada célula (linha a linha); NaN = nada ali. */
  z: Float32Array;
}

/** Maior (`max`, superfície da frente) ou menor (`min`, superfície de trás) altura das malhas em cada célula. */
export function heightMap(meshes: TriMesh[], grid: Grid, mode: 'max' | 'min'): HeightMap {
  const z = new Float32Array(grid.nx * grid.ny).fill(NaN);
  const put = (i: number, j: number, v: number) => {
    if (i < 0 || j < 0 || i >= grid.nx || j >= grid.ny) return;
    const k = j * grid.nx + i;
    const cur = z[k]!;
    if (Number.isNaN(cur) || (mode === 'max' ? v > cur : v < cur)) z[k] = v;
  };
  const col = (x: number) => (x - grid.x0) / grid.cell - 0.5;
  const row = (y: number) => (y - grid.y0) / grid.cell - 0.5;
  for (const m of meshes) {
    const p = m.positions;
    for (let t = 0; t < m.indices.length; t += 3) {
      const a = m.indices[t]! * 3, b = m.indices[t + 1]! * 3, c = m.indices[t + 2]! * 3;
      const ax = col(p[a]!), ay = row(p[a + 1]!), az = p[a + 2]!;
      const bx = col(p[b]!), by = row(p[b + 1]!), bz = p[b + 2]!;
      const cx = col(p[c]!), cy = row(p[c + 1]!), cz = p[c + 2]!;
      // triângulos menores que uma célula ainda contam: cada vértice marca a célula mais próxima
      put(Math.round(ax), Math.round(ay), az);
      put(Math.round(bx), Math.round(by), bz);
      put(Math.round(cx), Math.round(cy), cz);
      const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
      if (Math.abs(den) < 1e-12) continue; // de perfil: sem área em XY
      const i0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx)));
      const i1 = Math.min(grid.nx - 1, Math.floor(Math.max(ax, bx, cx)));
      const j0 = Math.max(0, Math.ceil(Math.min(ay, by, cy)));
      const j1 = Math.min(grid.ny - 1, Math.floor(Math.max(ay, by, cy)));
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const wa = ((by - cy) * (i - cx) + (cx - bx) * (j - cy)) / den;
          const wb = ((cy - ay) * (i - cx) + (ax - cx) * (j - cy)) / den;
          const wc = 1 - wa - wb;
          if (wa < -1e-9 || wb < -1e-9 || wc < -1e-9) continue;
          put(i, j, wa * az + wb * bz + wc * cz);
        }
    }
  }
  return { ...grid, z };
}

/** Preenche as células vazias com o valor da célula preenchida mais próxima. */
export function fillHoles(map: HeightMap): HeightMap {
  const z = Float32Array.from(map.z);
  let frontier: number[] = [];
  for (let k = 0; k < z.length; k++) if (!Number.isNaN(z[k]!)) frontier.push(k);
  if (!frontier.length) throw new Error('Mapa de alturas vazio: as malhas não cobrem a grade');
  while (frontier.length) {
    const next: number[] = [];
    for (const k of frontier) {
      const i = k % map.nx;
      const j = (k - i) / map.nx;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const ni = i + di;
        const nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= map.nx || nj >= map.ny) continue;
        const nk = nj * map.nx + ni;
        if (!Number.isNaN(z[nk]!)) continue;
        z[nk] = z[k]!;
        next.push(nk);
      }
    }
    frontier = next;
  }
  return { ...map, z };
}

/** Média móvel (caixa de raio `radius` células), repetida duas vezes. O mapa não pode ter vazios. */
export function smooth(map: HeightMap, radius: number): HeightMap {
  let z = map.z;
  for (let pass = 0; pass < 2; pass++) {
    const out = new Float32Array(z.length);
    for (let j = 0; j < map.ny; j++)
      for (let i = 0; i < map.nx; i++) {
        let sum = 0;
        let n = 0;
        for (let dj = -radius; dj <= radius; dj++)
          for (let di = -radius; di <= radius; di++) {
            const ni = Math.min(map.nx - 1, Math.max(0, i + di));
            const nj = Math.min(map.ny - 1, Math.max(0, j + dj));
            sum += z[nj * map.nx + ni]!;
            n++;
          }
        out[j * map.nx + i] = sum / n;
      }
    z = out;
  }
  return { ...map, z };
}

/** Altura em (x, y), interpolada entre os centros das células (fora da grade, usa a borda). */
export function sample(map: HeightMap, x: number, y: number): number {
  const fx = Math.min(map.nx - 1, Math.max(0, (x - map.x0) / map.cell - 0.5));
  const fy = Math.min(map.ny - 1, Math.max(0, (y - map.y0) / map.cell - 0.5));
  const i = Math.min(map.nx - 2, Math.floor(fx));
  const j = Math.min(map.ny - 2, Math.floor(fy));
  const tx = fx - i;
  const ty = fy - j;
  const at = (a: number, b: number) => map.z[b * map.nx + a]!;
  return (at(i, j) * (1 - tx) + at(i + 1, j) * tx) * (1 - ty) + (at(i, j + 1) * (1 - tx) + at(i + 1, j + 1) * tx) * ty;
}

/**
 * Assenta uma peça sobre outra superfície: cada ponto mantém a sua altura acima do fundo da peça (`back`)
 * e passa a medi-la a partir da superfície de destino (`target`). x e y não mudam.
 * `sink` afunda um pouco para a borda não ficar solta; `thickness` multiplica a espessura;
 * `weight` (0 a 1 por célula) afina a peça onde for menor que 1.
 */
export function drape(
  positions: Float32Array,
  back: HeightMap,
  target: HeightMap,
  opts: { sink?: number; thickness?: number; weight?: HeightMap } = {},
): Float32Array {
  const out = Float32Array.from(positions);
  const k = opts.thickness ?? 1;
  for (let i = 0; i < out.length; i += 3) {
    const x = out[i]!;
    const y = out[i + 1]!;
    const w = opts.weight ? sample(opts.weight, x, y) : 1;
    out[i + 2] = sample(target, x, y) - (opts.sink ?? 0) + k * w * (out[i + 2]! - sample(back, x, y));
  }
  return out;
}

/**
 * Preenche as células vazias com uma superfície suave que liga as bordas do buraco
 * (cada célula vazia tende à média das vizinhas); o que já existia não muda.
 */
export function diffuseFill(map: HeightMap, iterations: number): HeightMap {
  const hole: number[] = [];
  for (let k = 0; k < map.z.length; k++) if (Number.isNaN(map.z[k]!)) hole.push(k);
  let z = fillHoles(map).z;
  for (let it = 0; it < iterations; it++) {
    const next = Float32Array.from(z);
    for (const k of hole) {
      const i = k % map.nx;
      const j = (k - i) / map.nx;
      let sum = 0;
      let n = 0;
      if (i > 0) { sum += z[k - 1]!; n++; }
      if (i < map.nx - 1) { sum += z[k + 1]!; n++; }
      if (j > 0) { sum += z[k - map.nx]!; n++; }
      if (j < map.ny - 1) { sum += z[k + map.nx]!; n++; }
      next[k] = sum / n;
    }
    z = next;
  }
  return { ...map, z };
}

/** Malha (virada para +Z) dos quadrados da grade cujos quatro cantos estão marcados; vértices nos centros das células. */
export function gridMesh(map: HeightMap, mask: Uint8Array): TriMesh {
  const id = new Int32Array(map.nx * map.ny).fill(-1);
  const positions: number[] = [];
  const indices: number[] = [];
  const vertex = (i: number, j: number): number => {
    const k = j * map.nx + i;
    if (id[k] === -1) {
      id[k] = positions.length / 3;
      positions.push(map.x0 + (i + 0.5) * map.cell, map.y0 + (j + 0.5) * map.cell, map.z[k]!);
    }
    return id[k]!;
  };
  for (let j = 0; j + 1 < map.ny; j++)
    for (let i = 0; i + 1 < map.nx; i++) {
      const k = j * map.nx + i;
      if (!mask[k] || !mask[k + 1] || !mask[k + map.nx] || !mask[k + map.nx + 1]) continue;
      const a = vertex(i, j), b = vertex(i + 1, j), c = vertex(i + 1, j + 1), d = vertex(i, j + 1);
      indices.push(a, b, c, a, c, d);
    }
  return { positions: new Float32Array(positions), indices: new Uint32Array(indices) };
}

/**
 * Peso por célula para afinar uma peça perto da borda: 0 fora da área coberta (células com valor no mapa),
 * subindo suavemente até 1 a `reach` metros da borda.
 */
export function edgeWeight(covered: HeightMap, reach: number): HeightMap {
  const dist = new Float32Array(covered.z.length).fill(Infinity);
  let frontier: number[] = [];
  for (let k = 0; k < dist.length; k++)
    if (Number.isNaN(covered.z[k]!)) {
      dist[k] = 0;
      frontier.push(k);
    }
  for (let d = 1; frontier.length; d++) {
    const next: number[] = [];
    for (const k of frontier) {
      const i = k % covered.nx;
      const j = (k - i) / covered.nx;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const ni = i + di;
        const nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= covered.nx || nj >= covered.ny) continue;
        const nk = nj * covered.nx + ni;
        if (dist[nk]! <= d) continue;
        dist[nk] = d;
        next.push(nk);
      }
    }
    frontier = next;
  }
  const z = new Float32Array(dist.length);
  for (let k = 0; k < z.length; k++) {
    // sem nenhuma célula vazia na grade, a peça cobre tudo: peso 1
    const t = Number.isFinite(dist[k]!) ? Math.min(1, (dist[k]! * covered.cell) / reach) : 1;
    z[k] = t * t * (3 - 2 * t);
  }
  return { ...covered, z };
}

/** Tubo reto entre dois pontos, fechado nas pontas, com as faces para fora. */
export function tube(from: Vec3, to: Vec3, radius: number, sides = 10): TriMesh {
  const axis: Vec3 = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const len = Math.hypot(...axis);
  const w: Vec3 = [axis[0] / len, axis[1] / len, axis[2] / len];
  // dois vetores perpendiculares ao eixo, com u × v = w
  const ref: Vec3 = Math.abs(w[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  let u: Vec3 = [w[1] * ref[2] - w[2] * ref[1], w[2] * ref[0] - w[0] * ref[2], w[0] * ref[1] - w[1] * ref[0]];
  const ul = Math.hypot(...u);
  u = [u[0] / ul, u[1] / ul, u[2] / ul];
  const v: Vec3 = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
  const positions: number[] = [];
  for (const p of [from, to])
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      const c = Math.cos(a) * radius;
      const d = Math.sin(a) * radius;
      positions.push(p[0] + u[0] * c + v[0] * d, p[1] + u[1] * c + v[1] * d, p[2] + u[2] * c + v[2] * d);
    }
  positions.push(...from, ...to);
  const capA = sides * 2;
  const capB = sides * 2 + 1;
  const indices: number[] = [];
  for (let s = 0; s < sides; s++) {
    const n = (s + 1) % sides;
    indices.push(s, n, sides + n, s, sides + n, sides + s); // lateral
    indices.push(capA, n, s); // tampa do começo
    indices.push(capB, sides + s, sides + n); // tampa do fim
  }
  return { positions: new Float32Array(positions), indices: new Uint32Array(indices) };
}
