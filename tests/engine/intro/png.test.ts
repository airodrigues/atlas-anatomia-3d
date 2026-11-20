// tests/engine/intro/png.test.ts
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { readPngLuma, writePngGray } from '../../../tools/intro/png.ts';

test('grava e lê um PNG cinza sem perder os valores', () => {
  const lum = new Float32Array(12 * 7);
  for (let i = 0; i < lum.length; i++) lum[i] = (i % 256) / 255;
  const arquivo = join(mkdtempSync(join(tmpdir(), 'png-')), 'a.png');
  writePngGray(arquivo, 12, 7, lum);
  const lido = readPngLuma(arquivo);
  expect([lido.w, lido.h]).toEqual([12, 7]);
  for (let i = 0; i < lum.length; i++) expect(lido.lum[i]!).toBeCloseTo(lum[i]!, 2);
});

test('lê as imagens originais das figuras', () => {
  const p = readPngLuma('arte/abertura/2-peixe.png');
  expect([p.w, p.h]).toEqual([1536, 1024]);
  expect(Math.max(...p.lum.subarray(0, 2000))).toBeLessThan(0.05); // canto: fundo preto
});
