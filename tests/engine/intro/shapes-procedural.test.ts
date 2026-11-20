// tests/engine/intro/shapes-procedural.test.ts
import { expect, test } from 'vitest';
import { disco, estrela, nuvem, poeira, remanescente, remanescenteAntigo, terra } from '../../../src/intro/shapes-procedural.ts';

const raio = (p: Float32Array, i: number) => Math.hypot(p[i]!, p[i + 1]!, p[i + 2]!);

test('todas as formas têm o tamanho pedido, valores finitos e são reproduzíveis', () => {
  for (const f of [nuvem, estrela, remanescente, remanescenteAntigo, disco, terra]) {
    const p = f(3000, 5);
    expect(p.length).toBe(12000);
    expect(Array.from(p).every((v) => Number.isFinite(v))).toBe(true);
    expect(f(3000, 5)).toEqual(p);
  }
  expect(poeira(0, 0.87, 1.5, 0.7, 3000, 6).length).toBe(12000);
});

test('estrela: a maior parte dos pontos fica perto da casca de raio 0,72', () => {
  const p = estrela(6000, 5);
  let casca = 0;
  for (let i = 0; i < p.length; i += 4) if (raio(p, i) > 0.66 && raio(p, i) < 0.76) casca++;
  expect(casca / 6000).toBeGreaterThan(0.4);
});

test('remanescente é bem maior que a estrela; disco é achatado; terra separa continente e oceano', () => {
  const r = remanescente(6000, 5);
  let soma = 0;
  for (let i = 0; i < r.length; i += 4) soma += raio(r, i);
  expect(soma / 6000).toBeGreaterThan(1.5);
  const d = disco(6000, 5);
  let alturaMedia = 0, larguraMedia = 0;
  for (let i = 0; i < d.length; i += 4) { alturaMedia += Math.abs(d[i + 1]!); larguraMedia += Math.hypot(d[i]!, d[i + 2]!); }
  expect(alturaMedia / larguraMedia).toBeLessThan(0.15);
  const t = terra(6000, 5);
  let continente = 0;
  for (let i = 0; i < t.length; i += 4) if (t[i + 3]! > 0.5) continente++;
  expect(continente / 6000).toBeGreaterThan(0.2);
  expect(continente / 6000).toBeLessThan(0.45);
});
