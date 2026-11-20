import { test, expect } from 'vitest';
import { clampHeight, heightRangeOf, shiftToHeight } from '../../src/engine/camera-math.ts';

test('subir ou descer a câmera mantém o ângulo e a distância: posição e alvo andam juntos', () => {
  const pos = { x: 1, y: 1.0, z: 3 };
  const target = { x: 0, y: 0.87, z: 0 };
  const dy = shiftToHeight(pos, target, 1.6, [0, 1.75]);
  expect(dy).toBeCloseTo(0.73);
  expect(target).toEqual({ x: 0, y: 1.6, z: 0 });
  expect(pos.x).toBe(1);
  expect(pos.z).toBe(3);
  expect(pos.y).toBeCloseTo(1.73);
});

test('a altura pedida é limitada à faixa do corpo, dos pés ao topo da cabeça', () => {
  const pos = { x: 0, y: 1, z: 3 };
  const target = { x: 0, y: 0.87, z: 0 };
  shiftToHeight(pos, target, 9, [0, 1.75]);
  expect(target.y).toBe(1.75);
  shiftToHeight(pos, target, -3, [0, 1.75]);
  expect(target.y).toBe(0);
  expect(pos.y).toBeCloseTo(0.13); // a diferença entre câmera e alvo não mudou
});

test('o marcador do controle nunca sai da faixa, mesmo que a câmera tenha sido levada para fora dela', () => {
  expect(clampHeight(2.4, [0, 1.75])).toBe(1.75);
  expect(clampHeight(-0.5, [0, 1.75])).toBe(0);
  expect(clampHeight(0.9, [0, 1.75])).toBe(0.9);
});

test('a faixa de altura vem das caixas das peças (pele ou esqueleto), ignorando as que não têm caixa', () => {
  expect(heightRangeOf([[[0, 0.02, 0], [1, 1.2, 1]], null, [[0, 0.5, 0], [1, 1.74, 1]]])).toEqual([0.02, 1.74]);
  expect(heightRangeOf([])).toBeNull();
});

import { cutWindowOf, CUT_MAX_RADIUS } from '../../src/engine/camera-math.ts';

test('janela de corte: do tamanho da parte em foco; sem janela para partes grandes ou sem caixa', () => {
  const organ = cutWindowOf([[-0.03, 0.85, -0.06], [0.03, 0.91, 0]]);
  expect(organ.center).toEqual([0, 0.88, -0.03]);
  expect(organ.radius).toBeCloseTo(Math.hypot(0.06, 0.06, 0.06) / 2, 6);
  expect(organ.radius).toBeLessThan(CUT_MAX_RADIUS);
  // um sistema inteiro (ou o corpo) não abre janela: esconderia metade de tudo
  expect(cutWindowOf([[-0.3, 0, -0.2], [0.3, 1.7, 0.2]]).radius).toBe(0);
  expect(cutWindowOf(null).radius).toBe(0);
});
