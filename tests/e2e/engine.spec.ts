import { test, expect } from '@playwright/test';
import { atlas, pixelStats, ready } from './helpers';

const ON = ['skin', 'skeleton', 'organs', 'arteries', 'veins', 'heart', 'brain', 'nerves'];

test('renderiza em WebGPU real as camadas iniciais', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  const a = await atlas(page, '({ backend: a.backend, errors: a.errors, structureCount: a.structureCount })');
  expect(a.backend).toBe('webgpu'); // reserva silenciosa reprova
  expect(a.errors).toEqual([]);
  const all = await (await page.request.get('/data/structures.json')).json();
  expect(a.structureCount).toBe(all.filter((s: any) => !s.isGroup && ON.includes(s.layer)).length);
  // não é uma tela preta: o tórax tem pixels claros
  await page.waitForTimeout(500);
  expect((await pixelStats(page, { x: 760, y: 200, width: 80, height: 80 })).luma).toBeGreaterThan(40);
  await expect(page.getByText('Conteúdo educativo. Não substitui avaliação médica.')).toBeVisible();
});

test('ligar "Músculos" carrega a camada sob demanda', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  const all = await (await page.request.get('/data/structures.json')).json();
  const muscles = all.filter((s: any) => !s.isGroup && s.layer === 'muscles').length;
  const before = await atlas<number>(page, 'a.structureCount');
  await page.getByLabel('Músculos').check();
  await atlas(page, 'a.whenIdle()');
  expect((await atlas<number>(page, 'a.structureCount')) - before).toBe(muscles);
  expect(await atlas(page, 'a.loadedChunks === a.totalChunks')).toBe(true);
  // desligar esconde, sem descarregar
  await page.getByLabel('Músculos').uncheck();
  expect(await atlas<number>(page, 'a.structureCount')).toBe(before + muscles);
});
