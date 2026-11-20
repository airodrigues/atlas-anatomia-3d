import { test, expect } from 'vitest';
import { decodeGid, encodeGid } from '../../src/engine/ids.ts';
import { StructureRegistry } from '../../src/engine/registry.ts';
import { easeOutCubic, hoverMatrix, scaleFor } from '../../src/engine/hover-math.ts';
import { apply, group, IDENTITY, mesh } from './helpers.ts';

test('gid ida e volta em 2 bytes', () => {
  for (const g of [0, 1, 255, 256, 3921, 65535]) expect(decodeGid(...encodeGid(g))).toBe(g);
  expect(encodeGid(256)).toEqual([0, 1]);
});

test('registro: gids a partir de 1, grupos sem gid, descendentes', () => {
  const r = new StructureRegistry([
    group('heart', ['lv', 'valves']),
    mesh('lv', 'heart', [[-1, 0, -1], [0, 1, 1]]),
    group('valves', ['av'], 'heart'),
    mesh('av', 'valves', [[1, 0, 0], [2, 1, 1]]),
    mesh('femur-l', null, [[5, 5, 5], [6, 6, 6]], 'skeleton'),
  ]);
  expect(r.count).toBe(3);
  expect(r.gidOf('lv')).toBe(1);
  expect(r.gidOf('heart')).toBe(0);
  expect(r.gidOf('nao-existe')).toBe(0);
  expect(r.get(0)).toBeUndefined();
  expect(r.get(3)?.id).toBe('femur-l');
  expect(r.meshGidsOf('heart').sort()).toEqual([1, 2]);
  expect(r.meshGidsOf('femur-l')).toEqual([3]);
  expect(r.gidsOfLayer('skeleton')).toEqual([3]);
  expect(r.bboxOf([1, 2])).toEqual([[-1, 0, -1], [2, 1, 1]]);
  expect(r.bboxOf([])).toBeNull();
});

test('registro: malha-pai inclui a si mesma e as malhas filhas', () => {
  const r = new StructureRegistry([mesh('liver'), mesh('seg-1', 'liver')].map((s, i) => (i === 0 ? { ...s, children: ['seg-1'] } : s)));
  expect(r.meshGidsOf('liver').sort()).toEqual([1, 2]);
});

test('aumento: 14% nas pequenas, 5% nas grandes, monotônico', () => {
  expect(scaleFor(0.01)).toBeCloseTo(1.14);
  expect(scaleFor(0.03)).toBeCloseTo(1.14);
  expect(scaleFor(0.3)).toBeCloseTo(1.05);
  expect(scaleFor(2)).toBeCloseTo(1.05);
  expect(scaleFor(0.1)).toBeGreaterThan(1.05);
  expect(scaleFor(0.1)).toBeLessThan(1.14);
  expect(scaleFor(0.05)).toBeGreaterThan(scaleFor(0.2));
});

test('easeOutCubic', () => {
  expect(easeOutCubic(0)).toBe(0);
  expect(easeOutCubic(1)).toBe(1);
  expect(easeOutCubic(0.5)).toBeCloseTo(0.875);
  expect(easeOutCubic(2)).toBe(1);
  expect(easeOutCubic(-1)).toBe(0);
});

test('hoverMatrix escala em torno do centro e avança', () => {
  const m = hoverMatrix(new Float32Array(16), IDENTITY, [1, 2, 3], 2, [0, 0, 0.5]);
  expect(apply(m, [1, 2, 3])).toEqual([1, 2, 3.5]); // o centro só avança
  expect(apply(m, [2, 2, 3])).toEqual([3, 2, 3.5]); // 1 unidade do centro vira 2
});

test('hoverMatrix compõe com a matriz base (desquantização)', () => {
  const base = new Float32Array([0.5, 0, 0, 0, 0, 0.5, 0, 0, 0, 0, 0.5, 0, 10, 0, 0, 1]); // escala 0,5 + translação x=10
  const m = hoverMatrix(new Float32Array(16), base, [10, 0, 0], 2, [0, 0, 0]);
  expect(apply(m, [2, 0, 0])).toEqual([12, 0, 0]); // base leva a x=11; dobra a distância ao centro 10
});

test('gids do mesmo chunk + tecido são contíguos (um lote = uma faixa)', () => {
  const a = { ...mesh('a'), chunk: 'organs', tissue: 'liver' as const };
  const b = { ...mesh('b'), chunk: 'skin', tissue: 'skin' as const };
  const c = { ...mesh('c'), chunk: 'organs', tissue: 'liver' as const };
  const d = { ...mesh('d'), chunk: 'organs', tissue: 'gut' as const };
  const r = new StructureRegistry([a, b, c, d]);
  expect(Math.abs(r.gidOf('a') - r.gidOf('c'))).toBe(1);
  expect(r.gidOf('a')).toBeLessThan(r.gidOf('c')); // ordem original preservada dentro da faixa
  expect(new Set(['a', 'b', 'c', 'd'].map((id) => r.gidOf(id))).size).toBe(4);
});

test('registro: malhas de uma estrutura sem descer abaixo de outra malha (tronco sem os ramos)', () => {
  const trunk = { ...mesh('trunk'), children: ['branch'] };
  const r = new StructureRegistry([group('tree', ['trunk', 'arch']), { ...trunk, parent: 'tree' }, mesh('branch', 'trunk'), mesh('arch', 'tree')]);
  expect(r.meshGidsOf('trunk').length).toBe(2); // padrão: com os ramos
  expect(r.meshGidsOf('trunk', { stopAtMesh: true })).toEqual([r.gidOf('trunk')]);
  expect(r.meshGidsOf('tree', { stopAtMesh: true }).sort()).toEqual([r.gidOf('trunk'), r.gidOf('arch')].sort());
});
