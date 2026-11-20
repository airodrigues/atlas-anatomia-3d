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

test('o mouse atravessa a pele de vidro e acerta as estruturas', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  const pickId = (id: string) => atlas<string | null>(page, `a.pickAt(...a.screenOf('${id}'))`);
  expect(await pickId('body-of-sternum')).toBe('body-of-sternum'); // através da pele do tórax
  expect(await atlas(page, `a.pickAt(...a.screenOf('hairs-of-head', 0.93))`)).toBe('hairs-of-head'); // cabelo é opaco (topo da cabeça)
  expect(await atlas(page, 'a.pickAt(40, 450)')).toBeNull(); // fundo
  expect(await pickId('patella-l')).toBe('patella-l');
  // com a pele opaca, quem responde é a pele
  await atlas(page, `a.setLayerOpacity('skin', 1)`);
  await page.waitForTimeout(300);
  const skin = await pickId('body-of-sternum');
  expect(await atlas(page, `a.layerOf('${skin}')`)).toBe('skin');
});

test('passar o mouse aumenta e acende a peça, e mostra o nome', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  const [x, y] = await atlas<[number, number]>(page, `a.screenOf('liver', 0.3)`);
  const id = await atlas<string>(page, `a.pickAt(${x}, ${y})`);
  expect(id).toBeTruthy();
  const clip = { x: x - 10, y: y - 10, width: 20, height: 20 };
  const before = (await pixelStats(page, clip)).luma;
  await page.mouse.move(x - 3, y);
  await page.mouse.move(x, y);
  await page.waitForFunction((want) => (window as any).__atlas.hovered === want, id, { timeout: 5000 });
  await page.waitForTimeout(400);
  expect((await pixelStats(page, clip)).luma).toBeGreaterThan(before + 8); // acendeu
  const display = await atlas<string>(page, `a.displayOf('${id}')`);
  await expect(page.getByTestId('hover-label')).toContainText(display);
  // a peça cresceu: a matriz da instância não é mais a base
  expect(await atlas<number>(page, `a.scaleOf('${id}')`)).toBeGreaterThan(1.04);
});
