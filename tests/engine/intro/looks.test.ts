// tests/engine/intro/looks.test.ts
import { expect, test } from 'vitest';
import { lookAt } from '../../../src/intro/looks.ts';
import { frameAt } from '../../../src/intro/timeline.ts';

test('a aparência é contínua: nenhum salto de tamanho, força ou câmera entre quadros vizinhos', () => {
  let antes = lookAt(frameAt(0), 0);
  for (let t = 0.05; t <= 71; t += 0.05) {
    const agora = lookAt(frameAt(t), t);
    expect(Math.abs(agora.size - antes.size)).toBeLessThan(0.004);
    expect(Math.abs(agora.alpha - antes.alpha)).toBeLessThan(0.02);
    for (let i = 0; i < 3; i++) expect(Math.abs(agora.camera.position[i]! - antes.camera.position[i]!)).toBeLessThan(0.12);
    antes = agora;
  }
});

test('gás só no começo; o ato final usa a vista inicial do atlas', () => {
  expect(lookAt(frameAt(3), 3).gas).toBe(1);
  expect(lookAt(frameAt(50), 50).gas).toBe(0);
  const fim = lookAt(frameAt(67), 67);
  expect(fim.camera.position).toEqual([0, 1.0, 3.2]);
  expect(fim.camera.target).toEqual([0, 0.87, 0]);
});
