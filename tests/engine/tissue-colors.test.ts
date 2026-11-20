import { test, expect } from 'vitest';
import { DEFAULT_LAYER_STATE } from '../../src/engine/tissue-colors.ts';
import { ALL_LAYERS } from '../../tools/pipeline/types.ts';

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
