// tests/e2e/intro-atlas.spec.ts — a abertura dentro do atlas (fase 2)
import { expect, test } from '@playwright/test';
import { atlas, pixelStats, ready } from './helpers';

const corpo = { x: 650, y: 200, width: 300, height: 400 };

test('motor: pausa o desenho, retoma e continua mostrando o corpo', async ({ page }) => {
  await page.goto('/?semabertura');
  await ready(page);
  expect(await atlas(page, 'a.rendering')).toBe(true);
  await atlas(page, 'await a.warmUp()'); // com tudo carregado e preparado, resolve logo
  await atlas(page, 'a.setRendering(false)');
  await page.waitForTimeout(100);
  const parado = await atlas<number>(page, 'a.frames');
  await page.waitForTimeout(400);
  expect(await atlas(page, 'a.frames')).toBe(parado); // nenhum quadro desenhado enquanto está pausado
  expect(await atlas(page, 'a.rendering')).toBe(false);
  await atlas(page, 'a.setRendering(true)');
  await page.waitForTimeout(400);
  expect(await atlas<number>(page, 'a.frames')).toBeGreaterThan(parado);
  const { maxLuma, luma } = await pixelStats(page, corpo);
  expect(maxLuma - luma).toBeGreaterThan(20); // há um corpo desenhado, não um fundo liso
});

test('snapHome sai do foco e volta à vista inicial, sem animação', async ({ page }) => {
  await page.goto('/?semabertura');
  await ready(page);
  await atlas(page, `a.focus('liver')`);
  await atlas(page, 'a.orbitTo(90)');
  await atlas(page, 'a.setCameraHeight(1.5)');
  await atlas(page, 'a.snapHome()');
  expect(await atlas(page, 'a.focusPath')).toEqual([]);
  // no mesmo instante, sem esperar voo de câmera: alvo e posição são os da vista inicial
  const cam = await atlas<{ target: number[]; position: number[] }>(page, 'a.camera()');
  expect(cam.target[0]).toBeCloseTo(0, 3);
  expect(cam.target[1]).toBeCloseTo(0.87, 3);
  expect(cam.position[0]).toBeCloseTo(0, 3);
  expect(cam.position[1]).toBeCloseTo(1.0, 3);
  expect(cam.position[2]).toBeCloseTo(3.2, 3);
  await page.waitForTimeout(900); // e continua lá depois do tempo de um voo
  const [x] = await atlas<[number, number]>(page, `a.screenOf('body-of-sternum')`);
  expect(x).toBeGreaterThan(770); // o esterno fica no centro da tela de 1600 px
  expect(x).toBeLessThan(830);
});
