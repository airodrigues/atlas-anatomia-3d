import { describe, expect, it } from 'vitest';
import {
  boxOf,
  diffuseFill,
  drape,
  edgeWeight,
  fillHoles,
  gridMesh,
  heightMap,
  sample,
  smooth,
  tube,
  vertexNormals,
  weld,
  type Grid,
  type TriMesh,
} from '../../tools/pipeline/female/geometry.ts';

const mesh = (p: number[], i: number[]): TriMesh => ({ positions: new Float32Array(p), indices: new Uint32Array(i) });
/** Quadrado [x0,x1]×[y0,y1] com z = f(x, y), em n×n células. */
function sheet(x0: number, y0: number, x1: number, y1: number, n: number, f: (x: number, y: number) => number): TriMesh {
  const p: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      const y = y0 + ((y1 - y0) * j) / n;
      p.push(x, y, f(x, y));
    }
  const at = (i: number, j: number) => j * (n + 1) + i;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) idx.push(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i, j + 1));
  return mesh(p, idx);
}
const GRID: Grid = { x0: 0, y0: 0, cell: 0.1, nx: 10, ny: 10 };

describe('solda, caixa e normais', () => {
  it('solda vértices na mesma posição e descarta triângulos degenerados', () => {
    const m = weld(mesh([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0], [0, 1, 2, 3, 4, 5, 6, 7, 8]));
    expect(m.positions.length / 3).toBe(4);
    expect(m.indices.length / 3).toBe(2);
  });

  it('caixa e normais de um quadrado no plano XY', () => {
    const m = sheet(0, 0, 2, 1, 2, () => 3);
    expect(boxOf(m.positions)).toEqual([[0, 0, 3], [2, 1, 3]]);
    const n = vertexNormals(m);
    for (let i = 0; i < n.length; i += 3) expect([n[i], n[i + 1], n[i + 2]]).toEqual([0, 0, 1]);
  });
});

describe('mapa de alturas', () => {
  it('guarda a maior (ou a menor) altura de cada célula e deixa vazio o que não é coberto', () => {
    const low = sheet(0, 0, 0.5, 1, 4, () => 1);
    const high = sheet(0, 0, 0.5, 1, 4, () => 2);
    const top = heightMap([low, high], GRID, 'max');
    const bottom = heightMap([low, high], GRID, 'min');
    expect(sample(top, 0.25, 0.5)).toBeCloseTo(2, 5);
    expect(sample(bottom, 0.25, 0.5)).toBeCloseTo(1, 5);
    expect(Number.isNaN(top.z[5 * GRID.nx + 8]!)).toBe(true); // x = 0,85: fora do quadrado
  });

  it('interpola um plano inclinado', () => {
    const m = heightMap([sheet(0, 0, 1, 1, 5, (x, y) => x + 2 * y)], GRID, 'max');
    expect(sample(m, 0.42, 0.37)).toBeCloseTo(0.42 + 0.74, 1);
  });

  it('preenche os vazios com o vizinho mais próximo e suaviza sem mexer num plano', () => {
    const m = fillHoles(heightMap([sheet(0, 0, 0.5, 1, 4, () => 7)], GRID, 'max'));
    expect(m.z.every((v) => v === 7)).toBe(true);
    const tilted = smooth(fillHoles(heightMap([sheet(0, 0, 1, 1, 10, (x) => x)], GRID, 'max')), 2);
    expect(sample(tilted, 0.5, 0.5)).toBeCloseTo(0.5, 1);
  });
});

describe('assentar uma peça sobre outra superfície', () => {
  it('o fundo da peça encosta na superfície de destino e a espessura é preservada', () => {
    // "mama": fundo plano em z = 0 e frente abaulada; destino: pele inclinada z = 5 + x
    const back = fillHoles(heightMap([sheet(0, 0, 1, 1, 10, () => 0)], GRID, 'min'));
    const skin = fillHoles(heightMap([sheet(0, 0, 1, 1, 10, (x) => 5 + x)], GRID, 'max'));
    const pts = new Float32Array([0.5, 0.5, 0, 0.5, 0.5, 0.3, 0.2, 0.5, 0]);
    const out = drape(pts, back, skin, { sink: 0.01 });
    expect(out[2]).toBeCloseTo(5.5 - 0.01, 2); // fundo, no meio
    expect(out[5]).toBeCloseTo(5.5 - 0.01 + 0.3, 2); // frente: mesma espessura
    expect(out[8]).toBeCloseTo(5.2 - 0.01, 2); // fundo, mais à esquerda
    expect([out[0], out[1], out[3], out[4]]).toEqual([0.5, 0.5, 0.5, 0.5]); // x e y não mudam
  });

  it('aceita um fator de espessura', () => {
    const flat = fillHoles(heightMap([sheet(0, 0, 1, 1, 10, () => 0)], GRID, 'min'));
    const out = drape(new Float32Array([0.5, 0.5, 0.4]), flat, flat, { sink: 0, thickness: 0.5 });
    expect(out[2]).toBeCloseTo(0.2, 3);
  });
});

describe('afinar a espessura perto da borda', () => {
  it('peso 0 fora da área coberta, subindo até 1 na distância pedida', () => {
    const covered = heightMap([sheet(0.2, 0.2, 0.8, 0.8, 6, () => 1)], GRID, 'min');
    const w = edgeWeight(covered, 0.2);
    expect(sample(w, 0.5, 0.5)).toBeCloseTo(1, 5);
    expect(sample(w, 0.25, 0.5)).toBeCloseTo(0.5, 5); // primeira célula coberta: a meio caminho (uma célula de 0,1 m em 0,2 m)
    expect(sample(w, 0.05, 0.05)).toBe(0); // fora da peça
    // usado no assentamento: perto da borda a peça fica mais fina
    const flat = fillHoles(heightMap([sheet(0, 0, 1, 1, 10, () => 0)], GRID, 'min'));
    const out = drape(new Float32Array([0.5, 0.5, 0.4, 0.05, 0.05, 0.4]), flat, flat, { weight: w });
    expect(out[2]).toBeCloseTo(0.4, 3);
    expect(out[5]).toBeCloseTo(0, 3);
  });
});

describe('preencher um buraco com uma superfície suave', () => {
  it('liga as bordas do buraco por uma rampa, sem degrau', () => {
    // faixa de 10 células: altura 0 à esquerda, 1 à direita, buraco no meio
    const z = new Float32Array(100).fill(NaN);
    for (let j = 0; j < 10; j++) {
      z[j * 10] = 0;
      z[j * 10 + 9] = 1;
    }
    const filled = diffuseFill({ ...GRID, z }, 3000);
    expect(filled.z.some((v) => Number.isNaN(v))).toBe(false);
    for (let i = 0; i < 10; i++) expect(filled.z[5 * 10 + i]!).toBeCloseTo(i / 9, 2);
    expect(filled.z[0]).toBe(0); // o que já existia não muda
    expect(filled.z[9]).toBe(1);
  });
});

describe('malha de uma parte da grade', () => {
  it('faz dois triângulos por quadrado entre células marcadas, virados para a frente', () => {
    const map = fillHoles(heightMap([sheet(0, 0, 1, 1, 10, (x) => x)], GRID, 'max'));
    const mask = new Uint8Array(100);
    for (const [i, j] of [[2, 2], [3, 2], [2, 3], [3, 3], [4, 2], [4, 3], [7, 7]] as const) mask[j * 10 + i] = 1;
    const m = gridMesh(map, mask);
    expect(m.indices.length / 3).toBe(4); // dois quadrados completos; a célula solta não gera nada
    const n = vertexNormals(m);
    for (let i = 2; i < n.length; i += 3) expect(n[i]!).toBeGreaterThan(0); // +Z = frente
    const box = boxOf(m.positions);
    expect(box[0][0]).toBeCloseTo(0.25, 5); // centro da célula 2
    expect(box[1][0]).toBeCloseTo(0.45, 5); // centro da célula 4
    expect(box[0][2]).toBeCloseTo(0.25, 2);
  });
});

describe('tubo reto', () => {
  it('liga dois pontos com o raio pedido, fechado nas pontas e com as faces para fora', () => {
    const m = tube([0, 1, 0], [0, 0.6, 0.2], 0.01, 8);
    const box = boxOf(m.positions);
    expect(box[1][1]).toBeGreaterThan(0.99);
    expect(box[0][1]).toBeLessThan(0.61);
    expect(box[1][0]).toBeCloseTo(0.01, 3);
    expect(box[0][0]).toBeCloseTo(-0.01, 3);
    // malha fechada: cada aresta é usada por exatamente dois triângulos
    const edges = new Map<string, number>();
    for (let i = 0; i < m.indices.length; i += 3)
      for (let e = 0; e < 3; e++) {
        const a = m.indices[i + e]!;
        const b = m.indices[i + ((e + 1) % 3)]!;
        const k = a < b ? `${a}_${b}` : `${b}_${a}`;
        edges.set(k, (edges.get(k) ?? 0) + 1);
      }
    expect([...edges.values()].every((n) => n === 2)).toBe(true);
    // volume positivo = faces para fora
    let volume = 0;
    const p = m.positions;
    for (let t = 0; t < m.indices.length; t += 3) {
      const [a, b, c] = [m.indices[t]! * 3, m.indices[t + 1]! * 3, m.indices[t + 2]! * 3];
      volume += p[a]! * (p[b + 1]! * p[c + 2]! - p[b + 2]! * p[c + 1]!) - p[a + 1]! * (p[b]! * p[c + 2]! - p[b + 2]! * p[c]!) + p[a + 2]! * (p[b]! * p[c + 1]! - p[b + 1]! * p[c]!);
    }
    expect(volume).toBeGreaterThan(0);
  });
});
