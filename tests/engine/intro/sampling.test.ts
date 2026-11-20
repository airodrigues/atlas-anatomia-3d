// tests/engine/intro/sampling.test.ts
import { expect, test } from 'vitest';
import { expandPoints, sampleImage } from '../../../src/intro/sampling.ts';

// imagem 40×20: retângulo claro (0,8) de x=10..29, y=5..14, com uma faixa mais clara (1,0) em y=9..10
const W = 40, H = 20;
const lum = new Float32Array(W * H);
for (let y = 5; y < 15; y++) for (let x = 10; x < 30; x++) lum[y * W + x] = y === 9 || y === 10 ? 1 : 0.8;
const opts = { threshold: 0.1, gamma: 1.6, edgeBoost: 0.5, depth: 0.5, size: 2 };

test('mesma semente → mesmos pontos; semente diferente → pontos diferentes', () => {
  const a = sampleImage(lum, W, H, 2000, opts, 7);
  expect(a.length).toBe(8000);
  expect(sampleImage(lum, W, H, 2000, opts, 7)).toEqual(a);
  expect(sampleImage(lum, W, H, 2000, opts, 8)).not.toEqual(a);
});

test('nenhum ponto fora da figura, e a figura fica centrada com o tamanho pedido', () => {
  const p = sampleImage(lum, W, H, 5000, opts, 7);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < p.length; i += 4) {
    minX = Math.min(minX, p[i]!); maxX = Math.max(maxX, p[i]!);
    minY = Math.min(minY, p[i + 1]!); maxY = Math.max(maxY, p[i + 1]!);
    expect(p[i + 3]!).toBeGreaterThanOrEqual(0);
    expect(p[i + 3]!).toBeLessThanOrEqual(1);
  }
  expect(maxX - minX).toBeCloseTo(2, 0);          // maior dimensão = size
  expect(maxX - minX).toBeLessThanOrEqual(2.2);
  expect(Math.abs(minX + maxX)).toBeLessThan(0.2); // centrada
  expect(maxY - minY).toBeLessThan(1.3);           // proporção 2:1 preservada
});

test('regiões mais claras recebem mais pontos', () => {
  const p = sampleImage(lum, W, H, 20000, { ...opts, edgeBoost: 0 }, 7);
  let faixa = 0;
  for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i + 1]!) < 0.1) faixa++; // a faixa clara fica em y≈0
  expect(faixa / 20000).toBeGreaterThan(0.28); // área da faixa = 20% da figura
});

test('imagem toda preta devolve pontos na origem em vez de quebrar', () => {
  const p = sampleImage(new Float32Array(W * H), W, H, 100, opts, 1);
  expect(p.length).toBe(400);
  expect(Array.from(p).every((v) => Number.isFinite(v))).toBe(true);
});

test('expandPoints repete com desvio pequeno e mantém os originais', () => {
  const base = new Float32Array([0, 0, 0, 1, 1, 1, 1, 0.5]);
  const e = expandPoints(base, 6, 0.01, 3);
  expect(e.length).toBe(24);
  expect(Array.from(e.slice(0, 8))).toEqual(Array.from(base));
  expect(Math.abs(e[8]! - 0)).toBeLessThan(0.1);
  expect(e[8]).not.toBe(0);
});
