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
  await atlas(page, `a.setLayer('hair', true)`);
  await atlas(page, 'a.whenIdle()');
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

async function hoverOn(page: import('@playwright/test').Page, id: string, fy = 0.5): Promise<[number, number]> {
  const [x, y] = await atlas<[number, number]>(page, `a.screenOf('${id}', ${fy})`);
  await page.mouse.move(x - 3, y);
  await page.mouse.move(x, y);
  await page.waitForFunction((want) => (window as any).__atlas.hovered === want, id, { timeout: 5000 });
  return [x, y];
}

test('contorno ciano aparece em volta da peça apontada', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  const [x, y] = await atlas<[number, number]>(page, `a.screenOf('patella-l')`);
  const clip = { x: x - 40, y: y - 40, width: 80, height: 80 };
  const before = (await pixelStats(page, clip)).cyan;
  await hoverOn(page, 'patella-l');
  await page.waitForTimeout(400);
  expect((await pixelStats(page, clip)).cyan - before).toBeGreaterThan(50);
});

test('sair do canvas limpa o destaque', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  await hoverOn(page, 'patella-l');
  await page.mouse.move(100, 40); // sobre o painel
  await page.waitForFunction(() => (window as any).__atlas.hovered === null, null, { timeout: 1000 });
  await page.waitForTimeout(400);
  expect(await atlas<number>(page, `a.scaleOf('patella-l')`)).toBeCloseTo(1, 3); // voltou ao tamanho original
});

test('desligar a camada da peça em destaque limpa o hover e ela deixa de ser detectável', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  const [x, y] = await hoverOn(page, 'patella-l');
  await atlas(page, `a.setLayer('skeleton', false)`);
  await page.waitForFunction(() => (window as any).__atlas.hovered !== 'patella-l', null, { timeout: 1000 });
  const now = await atlas<string | null>(page, `a.pickAt(${x}, ${y})`);
  expect(now === null || (await atlas(page, `a.layerOf('${now}')`)) !== 'skeleton').toBe(true);
});

test('após redimensionar, a detecção continua certa', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.waitForTimeout(300);
  expect(await atlas(page, `a.pickAt(...a.screenOf('body-of-sternum'))`)).toBe('body-of-sternum');
  expect(await atlas(page, `a.pickAt(...a.screenOf('patella-l'))`)).toBe('patella-l');
});

test('F2 mostra o medidor com o backend e o FPS', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  await expect(page.getByTestId('debug-overlay')).toHaveCount(0);
  await page.keyboard.press('F2');
  await expect(page.getByTestId('debug-overlay')).toContainText('webgpu');
  await expect(page.getByTestId('debug-overlay')).toContainText('FPS');
  const st = await atlas(page, 'a.stats()');
  expect(st.structures).toBeGreaterThan(1500); // camadas iniciais: 1.898
  expect(st.triangles).toBeGreaterThan(1_000_000);
  await page.keyboard.press('F2');
  await expect(page.getByTestId('debug-overlay')).toHaveCount(0);
});

test('reserva WebGL2 (?webgl) renderiza e detecta', async ({ page }) => {
  await page.goto('/?webgl');
  await ready(page);
  expect(await atlas(page, 'a.backend')).toBe('webgl2');
  await atlas(page, `a.setLayer('hair', true)`);
  await atlas(page, 'a.whenIdle()');
  expect(await atlas(page, `a.pickAt(...a.screenOf('hairs-of-head', 0.93))`)).toBe('hairs-of-head');
  expect(await atlas(page, `a.pickAt(...a.screenOf('body-of-sternum'))`)).toBe('body-of-sternum');
  expect(await atlas(page, 'a.errors')).toEqual([]);
});

test('falha ao baixar um bloco aparece na camada e não derruba as outras', async ({ page }) => {
  await page.route('**/models/organs.lod0.glb', (r) => r.abort());
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__atlas?.whenIdle);
  await atlas(page, 'a.whenIdle()');
  expect((await atlas<string[]>(page, 'a.errors')).join(' ')).toContain('organs');
  await expect(page.getByText('erro ao carregar')).toBeVisible();
  expect(await atlas(page, `a.pickAt(...a.screenOf('patella-l'))`)).toBe('patella-l'); // o resto funciona
});

test('a peça em destaque não tapa os vizinhos: tudo que está sob o mouse parado é alcançável varrendo', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  // varredura horizontal na coxa (vasos e nervos passam por cima dos fêmures), passos de 4 px
  const points: [number, number][] = [];
  for (let x = 730; x <= 870; x += 4) points.push([x, 520]);
  const swept = new Set<string>();
  for (const [x, y] of points) {
    await page.mouse.move(x, y);
    await page.waitForTimeout(260);
    const h = await atlas<string | null>(page, 'a.hovered');
    if (h) swept.add(h);
  }
  await page.mouse.move(100, 40); // fora do canvas
  await page.waitForTimeout(500);
  const still = new Set<string>();
  for (const [x, y] of points) {
    const id = await atlas<string | null>(page, `a.pickAt(${x}, ${y})`);
    if (id) still.add(id);
  }
  expect(still.size).toBeGreaterThan(5);
  expect([...still].filter((id) => !swept.has(id))).toEqual([]);
});

test('com o mouse parado, o destaque se atualiza quando uma camada termina de carregar ou a câmera muda', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  await hoverOn(page, 'femur-l', 0.4);
  // músculos carregam por cima do fêmur: sem mexer o mouse, o destaque passa para um músculo
  await atlas(page, `a.setLayer('muscles', true)`);
  await atlas(page, 'a.whenIdle()');
  await page.waitForFunction(() => { const a = (window as any).__atlas; return a.hovered && a.layerOf(a.hovered) === 'muscles'; }, null, { timeout: 2000 });
  // girar a câmera pelo teclado (sem mexer o mouse) tira a peça de baixo do cursor
  const before = await atlas<string>(page, 'a.hovered');
  await atlas(page, 'a.orbitTo(90)');
  await page.waitForFunction((b) => (window as any).__atlas.hovered !== b, before, { timeout: 2000 });
});
