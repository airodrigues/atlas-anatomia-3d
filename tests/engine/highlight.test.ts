import { test, expect, beforeEach } from 'vitest';
import { HighlightController } from '../../src/engine/highlight.ts';
import type { BBox } from '../../tools/pipeline/types.ts';
import { apply, IDENTITY } from './helpers.ts';

const boxes: Record<number, BBox> = { 1: [[0, 0, 0], [1, 1, 1]], 2: [[2, 0, 0], [3, 1, 1]] };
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
    boxOf: (gid) => boxes[gid] ?? null,
    state,
    markStateDirty: () => dirty++,
    setMatrix: (gid, m) => (matrices[gid] = new Float32Array(m)),
    baseMatrix: () => IDENTITY,
    isLoaded: (gid) => gid in boxes,
    setDim: (v) => (dim = v),
  });
});

test('num conjunto, cada peça cresce em torno do PRÓPRIO centro (nenhuma sai do lugar)', () => {
  h.setTarget([1, 2]);
  h.update(180);
  expect(h.active).toBe(true);
  expect(state[1]).toBe(255);
  expect(state[2]).toBe(255);
  expect(dim).toBeCloseTo(1);
  expect(dirty).toBeGreaterThan(0);
  // o centro de cada peça não se move (com centro comum, as peças das pontas andariam e tapariam vizinhos)
  expect(apply(matrices[1]!, [0.5, 0.5, 0.5])).toEqual([0.5, 0.5, 0.5]);
  expect(apply(matrices[2]!, [2.5, 0.5, 0.5])).toEqual([2.5, 0.5, 0.5]);
  // e cada uma cresce: um canto se afasta do centro da própria peça
  expect(apply(matrices[1]!, [1, 1, 1])[0]).toBeGreaterThan(1);
  expect(apply(matrices[2]!, [2, 0, 0])[0]).toBeLessThan(2);
});

test('meio da animação: intensidade parcial', () => {
  h.setTarget([1]);
  h.update(90);
  expect(state[1]).toBeGreaterThan(0);
  expect(state[1]).toBeLessThan(255);
});

test('troca de alvo: o anterior desce enquanto o novo sobe, e a matriz base volta', () => {
  h.setTarget([1]);
  h.update(180);
  h.setTarget([2]);
  h.update(90);
  expect(state[1]).toBeGreaterThan(0);
  expect(state[1]).toBeLessThan(255);
  expect(state[2]).toBeGreaterThan(0);
  h.update(180);
  expect(state[1]).toBe(0);
  expect([...matrices[1]!]).toEqual([...IDENTITY]);
  expect(state[2]).toBe(255);
  expect(dim).toBeCloseTo(1);
  h.setTarget([]);
  h.update(180);
  expect(h.active).toBe(false);
  expect(dim).toBe(0);
  expect(state[2]).toBe(0);
});

test('voltar ao alvo anterior no meio da descida retoma de onde estava', () => {
  h.setTarget([1]);
  h.update(180);
  h.setTarget([]);
  h.update(60);
  const mid = state[1]!;
  h.setTarget([1]);
  h.update(1);
  expect(state[1]).toBeGreaterThanOrEqual(mid - 2);
});

test('gid não carregado é ignorado sem erro', () => {
  h.setTarget([99]);
  h.update(16);
  expect(h.active).toBe(false);
});

test('conjunto que ganha peças (camada carregou) continua aceso, sem reiniciar', () => {
  h.setTarget([1]);
  h.update(180);
  h.setTarget([1, 2]);
  h.update(1);
  expect(state[1]).toBe(255); // a que já estava acesa não pisca
  expect(h.active).toBe(true);
});
