// tests/engine/intro/soundtrack.test.ts
import { expect, test } from 'vitest';
import { trackGain } from '../../../src/intro/soundtrack.ts';

test('volume da trilha: entra do silêncio, fica contido até a estrela envelhecer e chega cheio na explosão', () => {
  expect(trackGain(0)).toBe(0);
  expect(trackGain(10)).toBeCloseTo(0.5, 5);
  expect(trackGain(20)).toBe(1);
  expect(trackGain(68)).toBe(1); // o acorde final soa cheio no clarão
  for (let t = 0; t < 71; t += 0.25) expect(trackGain(t + 0.25)).toBeGreaterThanOrEqual(trackGain(t)); // nunca diminui
});
