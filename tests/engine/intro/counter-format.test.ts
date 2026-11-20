// tests/engine/intro/counter-format.test.ts
import { expect, test } from 'vitest';
import { formatYearsAgo } from '../../../src/intro/counter-format.ts';

test('formata bilhões, milhões, milhares e hoje', () => {
  expect(formatYearsAgo(13.8e9)).toBe('há 13,8 bilhões de anos');
  expect(formatYearsAgo(13.5e9)).toBe('há 13,5 bilhões de anos');
  expect(formatYearsAgo(1.04e9)).toBe('há 1,0 bilhão de anos');
  expect(formatYearsAgo(520e6)).toBe('há 520 milhões de anos');
  expect(formatYearsAgo(523e6)).toBe('há 525 milhões de anos'); // acima de 100 milhões: múltiplos de 5
  expect(formatYearsAgo(7e6)).toBe('há 7 milhões de anos');
  expect(formatYearsAgo(1.2e6)).toBe('há 1 milhão de anos');
  expect(formatYearsAgo(300e3)).toBe('há 300 mil anos');
  expect(formatYearsAgo(304e3)).toBe('há 300 mil anos'); // acima de 100 mil: múltiplos de 10
  expect(formatYearsAgo(12e3)).toBe('há 12 mil anos');
  expect(formatYearsAgo(999_600)).toBe('há 1 milhão de anos');      // nunca "1000 mil"
  expect(formatYearsAgo(999.96e6)).toBe('há 1,0 bilhão de anos');   // nunca "1000 milhões"
  expect(formatYearsAgo(999)).toBe('Hoje');
  expect(formatYearsAgo(0)).toBe('Hoje');
});
