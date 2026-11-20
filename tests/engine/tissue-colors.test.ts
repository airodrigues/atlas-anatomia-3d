import { test, expect } from 'vitest';
import { ALL_TISSUES } from '../../tools/pipeline/types.ts';
import { tissueColor, DEFAULT_LAYER_STATE } from '../../src/engine/tissue-colors.ts';
import { ALL_LAYERS } from '../../tools/pipeline/types.ts';

test('toda Tissue tem cor', () => {
  for (const t of ALL_TISSUES) expect(typeof tissueColor(t)).toBe('number');
});

test('cores da spec §6.1 para os tecidos principais', () => {
  expect(tissueColor('bone')).toBe(0xe8dcc4);
  expect(tissueColor('muscle')).toBe(0x8e1b1b);
  expect(tissueColor('artery')).toBe(0xd0182a);
  expect(tissueColor('vein')).toBe(0x3b3fa8);
  expect(tissueColor('nerve')).toBe(0xf2d27a);
});

test('estado inicial das camadas segue o design (músculos, articulações, linfático, inserções e referências desligados)', () => {
  for (const l of ALL_LAYERS) expect(DEFAULT_LAYER_STATE).toHaveProperty(l);
  expect(DEFAULT_LAYER_STATE.skin).toBe(true);
  expect(DEFAULT_LAYER_STATE.muscles).toBe(false);
  expect(DEFAULT_LAYER_STATE.fasciae).toBe(false);
  expect(DEFAULT_LAYER_STATE.hair).toBe(false);
  expect(DEFAULT_LAYER_STATE.membranes).toBe(false);
  expect(DEFAULT_LAYER_STATE.joints).toBe(false);
  expect(DEFAULT_LAYER_STATE.lymph).toBe(false);
  expect(DEFAULT_LAYER_STATE.attachments).toBe(false);
  expect(DEFAULT_LAYER_STATE.references).toBe(false);
  expect(DEFAULT_LAYER_STATE.organs).toBe(true);
});
