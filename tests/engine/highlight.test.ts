import { test, expect, beforeEach } from 'vitest';
import { HighlightController } from '../../src/engine/highlight.ts';
import type { BBox, Vec3 } from '../../tools/pipeline/types.ts';
import { apply, IDENTITY } from './helpers.ts';

const boxes: Record<number, BBox> = { 1: [[0, 0, 0], [1, 1, 1]], 2: [[2, 0, 0], [3, 1, 1]] };
const cam: Vec3 = [1.5, 0.5, 10];
let state: Uint8Array;
let matrices: Record<number, Float32Array>;
let dim: number;
let dirty: number;
let h: HighlightController;

beforeEach(() => {
  state = new Uint8Array(8);
  matrices = {};
  dim = 0;
  dirty = 0;
  h = new HighlightController({
    bboxOf: (gids) => {
      const bs = gids.map((g) => boxes[g]!).filter(Boolean);
      if (!bs.length) return null;
      return [[0, 1, 2].map((i) => Math.min(...bs.map((b) => b[0][i]!))) as Vec3, [0, 1, 2].map((i) => Math.max(...bs.map((b) => b[1][i]!))) as Vec3];
    },
    state,
    markStateDirty: () => dirty++,
    setMatrix: (gid, m) => (matrices[gid] = new Float32Array(m)),
    baseMatrix: () => IDENTITY,
    isLoaded: (gid) => gid in boxes,
    setDim: (v) => (dim = v),
  });
});

test('conjunto de várias malhas cresce em torno de um centro comum e avança para a câmera', () => {
  h.setTarget([1, 2]);
  h.update(180, cam);
  expect(h.active).toBe(true);
  expect(state[1]).toBe(255);
  expect(state[2]).toBe(255);
  expect(dim).toBeCloseTo(1);
  expect(dirty).toBeGreaterThan(0);
  // centro da união = (1.5, 0.5, 0.5): os dois se afastam dele em x
  expect(apply(matrices[1]!, [0.5, 0.5, 0.5])[0]).toBeLessThan(0.5);
  expect(apply(matrices[2]!, [2.5, 0.5, 0.5])[0]).toBeGreaterThan(2.5);
  // e o centro avança em direção à câmera (+z), no máximo 2 cm
  const z = apply(matrices[1]!, [1.5, 0.5, 0.5])[2];
  expect(z).toBeGreaterThan(0.5);
  expect(z).toBeLessThanOrEqual(0.52 + 1e-6);
});

test('meio da animação: intensidade parcial', () => {
  h.setTarget([1]);
  h.update(90, cam);
  expect(state[1]).toBeGreaterThan(0);
  expect(state[1]).toBeLessThan(255);
});

test('troca de alvo: o anterior desce enquanto o novo sobe, e a matriz base volta', () => {
  h.setTarget([1]);
  h.update(180, cam);
  h.setTarget([2]);
  h.update(90, cam);
  expect(state[1]).toBeGreaterThan(0);
  expect(state[1]).toBeLessThan(255);
  expect(state[2]).toBeGreaterThan(0);
  h.update(180, cam);
  expect(state[1]).toBe(0);
  expect([...matrices[1]!]).toEqual([...IDENTITY]);
  expect(state[2]).toBe(255);
  expect(dim).toBeCloseTo(1);
  h.setTarget([]);
  h.update(180, cam);
  expect(h.active).toBe(false);
  expect(dim).toBe(0);
  expect(state[2]).toBe(0);
});

test('voltar ao alvo anterior no meio da descida retoma de onde estava', () => {
  h.setTarget([1]);
  h.update(180, cam);
  h.setTarget([]);
  h.update(60, cam);
  const mid = state[1]!;
  h.setTarget([1]);
  h.update(1, cam);
  expect(state[1]).toBeGreaterThanOrEqual(mid - 2); // não recomeça do zero
});

test('gid não carregado é ignorado sem erro', () => {
  h.setTarget([99]);
  h.update(16, cam);
  expect(h.active).toBe(false);
});

test('mesmo alvo repetido não reinicia a animação', () => {
  h.setTarget([1]);
  h.update(180, cam);
  h.setTarget([1]);
  h.update(1, cam);
  expect(state[1]).toBe(255);
});
