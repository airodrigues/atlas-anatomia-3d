import { test, expect } from '@playwright/test';

test('carrega todas as estruturas', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(
    () => {
      const a = (window as any).__atlas;
      return a && a.totalChunks > 0 && a.loadedChunks === a.totalChunks;
    },
    null,
    { timeout: 120_000 },
  );
  const n = await page.evaluate(() => (window as any).__atlas.structureCount);
  const all = await (await page.request.get('/data/structures.json')).json();
  expect(n).toBe(all.filter((s: any) => !s.isGroup).length);
  await expect(page.getByText('Conteúdo educativo. Não substitui avaliação médica.')).toBeVisible();
});
