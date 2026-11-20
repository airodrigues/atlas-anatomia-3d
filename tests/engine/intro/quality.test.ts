// tests/engine/intro/quality.test.ts
import { expect, test } from 'vitest';
import { initialCount, nextCount } from '../../../src/intro/quality.ts';

test('desce um nível quando a média passa de 14 ms, e nunca abaixo do último', () => {
  expect(initialCount('webgpu')).toBe(600_000);
  expect(initialCount('webgl2')).toBe(300_000);
  expect(nextCount(600_000, 13.9)).toBe(600_000);
  expect(nextCount(600_000, 14.1)).toBe(300_000);
  expect(nextCount(300_000, 30)).toBe(150_000);
  expect(nextCount(150_000, 30)).toBe(150_000);
});
