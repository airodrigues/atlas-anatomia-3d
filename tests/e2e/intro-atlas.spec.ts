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

// ── A abertura na página do atlas ─────────────────────────────────────
// Os testes do projeto começam com a abertura desligada (playwright.config.ts); aqui cada teste diz o que há guardado.
type Page = import('@playwright/test').Page;
const guardado = (page: Page, itens: Record<string, string>) =>
  page.addInitScript((kv) => {
    localStorage.removeItem('atlas.abertura');
    for (const [k, v] of Object.entries(kv)) localStorage.setItem(k, v);
  }, itens);
const introEstado = (page: Page) => page.evaluate(() => (window as any).__intro?.state() ?? 'sem-abertura');
const titulo = (page: Page) => page.getByRole('heading', { name: 'Atlas Anatomia 3D', level: 1 });

test('primeira visita: abertura completa, interface escondida, e no fim o atlas responde', async ({ page }) => {
  await guardado(page, {});
  await page.goto('/');
  await expect(page.getByText('No início, havia apenas nuvens de gás.')).toBeVisible({ timeout: 60_000 });
  await expect(titulo(page)).toHaveCount(0);
  expect(await atlas(page, 'a.rendering')).toBe(false); // o atlas espera parado enquanto a animação toca
  await page.getByRole('button', { name: 'Pular' }).click();
  await expect.poll(() => introEstado(page), { timeout: 60_000 }).toBe('sem-abertura');
  await expect(titulo(page)).toBeVisible();
  await ready(page);
  expect(await atlas(page, 'a.rendering')).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem('atlas.abertura'))).toBe('vista');
  const { maxLuma, luma } = await pixelStats(page, corpo);
  expect(maxLuma - luma).toBeGreaterThan(20);
});

test('segunda visita: só o trecho final', async ({ page }) => {
  await guardado(page, { 'atlas.abertura': 'vista' });
  await page.goto('/');
  await expect(page.getByText('Hoje')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText('No início, havia apenas nuvens de gás.')).toHaveCount(0);
  await expect.poll(() => introEstado(page), { timeout: 60_000 }).toBe('sem-abertura');
  await expect(titulo(page)).toBeVisible();
  expect(await atlas(page, 'a.rendering')).toBe(true);
});

test('quem pede menos movimento recebe a versão curta, mesmo na primeira visita', async ({ page }) => {
  await guardado(page, {});
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.getByText('Hoje')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText('No início, havia apenas nuvens de gás.')).toHaveCount(0);
});

test('abertura desligada: nada dela é carregado', async ({ page }) => {
  const pedidos: string[] = [];
  page.on('request', (r) => pedidos.push(r.url()));
  await page.goto('/');
  await ready(page);
  // os módulos leves que decidem o modo e guardam as cores podem ser carregados; o componente, o desenhista e os arquivos das figuras não
  const pesado = /[/]intro[/]Intro[.]svelte|particles|shapes|soundtrack|[/]intro[/][^/?]+[.](png|bin|json|mp3)/;
  expect(pedidos.filter((u) => pesado.test(u))).toEqual([]);
  await expect(titulo(page)).toBeVisible();
});

test('primeira visita de todas: a abertura vem antes, e o aviso geral aparece quando o atlas é entregue', async ({ page }) => {
  await guardado(page, {});
  await page.addInitScript(() => localStorage.removeItem('atlas.aviso'));
  await page.goto('/');
  await expect(page.getByText('No início, havia apenas nuvens de gás.')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId('aviso-geral')).toHaveCount(0);
  await page.getByRole('button', { name: 'Pular' }).click();
  await expect.poll(() => introEstado(page), { timeout: 60_000 }).toBe('sem-abertura');
  const aviso = page.getByTestId('aviso-geral');
  await expect(aviso).toBeVisible();
  await expect(aviso.getByRole('button', { name: 'Entendi' })).toBeFocused();
  await aviso.getByRole('button', { name: 'Entendi' }).click();
  await expect(aviso).toHaveCount(0);
});

test('"Rever a abertura" com o atlas focado numa parte: a entrega volta à vista inicial', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  await atlas(page, `a.focus('liver')`);
  await atlas(page, 'a.orbitTo(120)');
  await page.getByRole('button', { name: 'Rever a abertura' }).click();
  await expect(page.getByText('No início, havia apenas nuvens de gás.')).toBeVisible({ timeout: 60_000 });
  await expect(titulo(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Pular' }).click();
  await expect.poll(() => introEstado(page), { timeout: 60_000 }).toBe('sem-abertura');
  expect(await atlas(page, 'a.focusPath')).toEqual([]);
  expect(await atlas(page, 'a.rendering')).toBe(true);
  const [x] = await atlas<[number, number]>(page, `a.screenOf('body-of-sternum')`);
  expect(x).toBeGreaterThan(770);
  expect(x).toBeLessThan(830);
  // os testes rodam com a abertura desligada de propósito: rever não troca esse registro
  expect(await page.evaluate(() => localStorage.getItem('atlas.abertura'))).toBe('desligada');
});

test('janela redimensionada durante a abertura: a figura continua sobre o corpo do atlas', async ({ page }) => {
  await guardado(page, { 'atlas.abertura': 'vista' });
  await page.goto('/?atlaslento'); // parâmetro de teste: atrasa o aviso de pronto em 4 s, para dar tempo de redimensionar
  await expect(page.getByText('Hoje')).toBeVisible({ timeout: 60_000 });
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.waitForTimeout(800);
  const figura = await pixelStats(page, { x: 450, y: 100, width: 200, height: 600 }); // centro da janela nova
  expect(figura.maxLuma).toBeGreaterThan(120);
  await expect.poll(() => introEstado(page), { timeout: 60_000 }).toBe('sem-abertura');
  const corpoNovo = await pixelStats(page, { x: 450, y: 100, width: 200, height: 600 });
  expect(corpoNovo.maxLuma - corpoNovo.luma).toBeGreaterThan(20);
});

test('a figura humana do final é a do corpo escolhido no atlas', async ({ page }) => {
  for (const [consulta, quer, naoQuer] of [['', 'humano.bin', 'humano-f.bin'], ['&corpo=feminino', 'humano-f.bin', 'humano.bin']] as const) {
    const pedidos: string[] = [];
    const ouvir = (r: import('@playwright/test').Request) => pedidos.push(r.url());
    page.on('request', ouvir);
    await guardado(page, { 'atlas.abertura': 'vista' });
    await page.goto('/?' + consulta);
    await expect.poll(() => introEstado(page), { timeout: 60_000 }).not.toBe('sem-abertura');
    await expect.poll(() => introEstado(page), { timeout: 60_000 }).toBe('sem-abertura');
    page.off('request', ouvir);
    expect(pedidos.some((u) => u.endsWith('/intro/' + quer)), quer).toBe(true);
    expect(pedidos.some((u) => u.endsWith('/intro/' + naoQuer)), naoQuer).toBe(false);
  }
});
