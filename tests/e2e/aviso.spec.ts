import { test, expect } from '@playwright/test';
import { atlas, ready } from './helpers';

// Estes testes simulam a primeira visita: sem o registro de que o aviso já foi lido (os demais testes começam com ele lido).
// A abertura fica desligada aqui; a ordem abertura → aviso é conferida em intro-atlas.spec.ts.
const origem = `http://localhost:${process.env.ATLAS_PORT ?? '5173'}`;
test.use({ storageState: { cookies: [], origins: [{ origin: origem, localStorage: [{ name: 'atlas.abertura', value: 'desligada' }, { name: 'atlas.tema', value: 'claro' }] }] } });

test('primeira visita (com a abertura desligada): o aviso aparece, diz o essencial e some depois de "Entendi"', async ({ page }) => {
  await page.goto('/');
  const aviso = page.getByTestId('aviso-geral');
  await expect(aviso).toBeVisible();
  await expect(aviso.getByRole('heading')).toHaveText('Antes de explorar');
  // o essencial, em palavras simples
  await expect(aviso).toContainText('gerais e resumidas');
  await expect(aviso).toContainText('médico ou outro profissional de saúde');
  await expect(aviso).toContainText('isso não quer dizer que não seja urgente');
  await expect(aviso).toContainText('ainda não foram revisados');
  await expect(aviso).toContainText('192');
  // cabe na tela e o botão já está com o foco (Enter fecha)
  const box = (await aviso.boundingBox())!;
  const { width, height } = page.viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(width);
  expect(box.y + box.height).toBeLessThanOrEqual(height);
  const ok = aviso.getByRole('button', { name: 'Entendi' });
  await expect(ok).toBeFocused();

  // clicar fora não fecha na primeira visita: é preciso dizer que entendeu
  await page.mouse.click(20, height - 60);
  await expect(aviso).toBeVisible();
  // e o que está atrás não reage enquanto o aviso está aberto
  await ready(page);
  expect(await atlas(page, 'a.focusPath')).toEqual([]);

  await ok.click();
  await expect(aviso).toHaveCount(0);
  await page.reload();
  await ready(page);
  await expect(page.getByTestId('aviso-geral')).toHaveCount(0); // não volta a aparecer sozinho
});

test('o aviso continua acessível pelo rodapé, e ali pode ser fechado clicando fora', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('aviso-geral').getByRole('button', { name: 'Entendi' }).click();
  await ready(page);
  await page.getByRole('button', { name: 'Ler o aviso' }).click();
  const aviso = page.getByTestId('aviso-geral');
  await expect(aviso).toBeVisible();
  await page.mouse.click(20, page.viewportSize()!.height - 60);
  await expect(aviso).toHaveCount(0);
});

test('o aviso cabe numa janela pequena', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 600 });
  await page.goto('/');
  const aviso = page.getByTestId('aviso-geral');
  await expect(aviso).toBeVisible();
  const box = (await aviso.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(600);
  await expect(aviso.getByRole('button', { name: 'Entendi' })).toBeInViewport();
});
