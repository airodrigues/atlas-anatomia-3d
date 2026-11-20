// tests/engine/intro/build-budget.test.ts — roda depois de `tools/intro/build.ts`
import { existsSync, readFileSync, statSync } from 'node:fs';
import { expect, test } from 'vitest';

const FIGURAS = ['celula', 'peixe', 'tetrapode', 'mamifero', 'ancestral'];
const gerado = existsSync('public/intro/manifest.json');

test.skipIf(!gerado)('os arquivos da abertura cabem no orçamento de download', () => {
  const total = FIGURAS.reduce((n, f) => n + statSync(`public/intro/${f}.png`).size, 0);
  expect(total).toBeLessThanOrEqual(1.5 * 1024 * 1024);
  expect(statSync('public/intro/humano.bin').size).toBeLessThanOrEqual(2 * 1024 * 1024);
  const m = JSON.parse(readFileSync('public/intro/manifest.json', 'utf8'));
  expect(m.humano.count).toBe(250_000);
  expect(statSync('public/intro/humano.bin').size).toBe(250_000 * 6);
  expect(m.humano.max[1] - m.humano.min[1]).toBeGreaterThan(1.6); // altura do corpo, em metros
  expect(m.humano.max[1] - m.humano.min[1]).toBeLessThan(1.8);
});
