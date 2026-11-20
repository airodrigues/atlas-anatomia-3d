import { test, expect } from 'vitest';
import { LayerState } from '../../src/engine/layers.ts';
import { manifestOf } from './helpers.ts';

test('pendentes: só camadas ligadas, na ordem de prioridade, sem os já carregados', () => {
  const ls = new LayerState(manifestOf({ muscles: ['muscles-trunk'], skeleton: ['skeleton-head', 'skeleton-trunk'], organs: ['organs'], skin: ['skin'] }));
  expect(ls.pendingChunks(new Set())).toEqual(['skin', 'organs', 'skeleton-head', 'skeleton-trunk']);
  expect(ls.pendingChunks(new Set(['skin', 'organs']))).toEqual(['skeleton-head', 'skeleton-trunk']);
  ls.set('muscles', true);
  expect(ls.pendingChunks(new Set(['skin', 'organs', 'skeleton-head', 'skeleton-trunk']))).toEqual(['muscles-trunk']);
  expect(ls.chunksOf('skeleton')).toEqual(['skeleton-head', 'skeleton-trunk']);
  expect(ls.isOn('muscles')).toBe(true);
});

test('onChange avisa uma vez por mudança real e pode ser cancelado', () => {
  const ls = new LayerState(manifestOf({ skin: ['skin'] }));
  const seen: string[] = [];
  const off = ls.onChange((l, on) => seen.push(`${l}:${on}`));
  ls.set('skin', false);
  ls.set('skin', false);
  off();
  ls.set('skin', true);
  expect(seen).toEqual(['skin:false']);
});

test('estado inicial pode ser sobrescrito', () => {
  const ls = new LayerState(manifestOf({ muscles: ['m'] }), { muscles: true });
  expect(ls.pendingChunks(new Set())).toEqual(['m']);
});
