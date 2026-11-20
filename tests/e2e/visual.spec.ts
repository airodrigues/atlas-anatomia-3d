import { test, expect, type Page } from '@playwright/test';
import { atlas, colorDelta, hexRgb, hoverOn, pixelStats, ready, watchConsole } from './helpers';
import { contrastRatio } from '../../src/engine/color-math';
import { THEMES, type ThemeId } from '../../src/engine/themes';

const CORNER = { x: 1480, y: 300, width: 60, height: 60 }; // fundo, longe do corpo e dos painéis
const open = async (page: Page, query = '') => {
  await page.goto('/' + query);
  await ready(page);
};
const rgbOf = (css: string): number => {
  const m = css.match(/[\d.]+/g)!.map(Number);
  return (Math.round(m[0]!) << 16) | (Math.round(m[1]!) << 8) | Math.round(m[2]!);
};

test('o tema padrão é o claro; ?tema=escuro abre o escuro', async ({ page }) => {
  await open(page);
  expect(await atlas(page, 'a.theme')).toBe('claro');
  expect((await pixelStats(page, CORNER)).luma).toBeGreaterThan(150);
  await open(page, '?tema=escuro');
  expect(await atlas(page, 'a.theme')).toBe('escuro');
  expect((await pixelStats(page, CORNER)).luma).toBeLessThan(45);
});

test('o botão de tema alterna, persiste ao recarregar e não gera erro', async ({ page }) => {
  const logs = watchConsole(page);
  await open(page);
  await page.getByTestId('tema').click();
  await expect.poll(() => atlas(page, 'a.theme')).toBe('escuro');
  await page.waitForTimeout(400);
  expect((await pixelStats(page, CORNER)).luma).toBeLessThan(45);
  await page.reload();
  await ready(page);
  expect(await atlas(page, 'a.theme')).toBe('escuro');
  expect(logs).toEqual([]);
});

for (const id of ['claro', 'escuro'] as ThemeId[]) {
  test.describe(`tema ${id}`, () => {
    test('detecção, destaque e contorno funcionam', async ({ page }) => {
      await open(page, `?tema=${id}`);
      expect(await atlas(page, `a.pickAt(...a.screenOf('body-of-sternum'))`)).toBe('body-of-sternum');
      const [x, y] = await atlas<[number, number]>(page, `a.screenOf('patella-l')`);
      const clip = { x: x - 40, y: y - 40, width: 80, height: 80 };
      const outline = hexRgb(THEMES[id].outline);
      const inside = { x: x - 6, y: y - 6, width: 12, height: 12 };
      const before = await pixelStats(page, clip, outline);
      const insideBefore = await pixelStats(page, inside);
      await hoverOn(page, 'patella-l');
      await page.waitForTimeout(400);
      const after = await pixelStats(page, clip, outline);
      expect(after.near - before.near).toBeGreaterThan(50); // contorno na cor do tema
      expect(colorDelta(await pixelStats(page, inside), insideBefore)).toBeGreaterThan(6); // a peça acendeu
      expect(await atlas<number>(page, `a.scaleOf('patella-l')`)).toBeGreaterThan(1.04);
    });

    test('a peça em destaque não tapa os vizinhos (varredura na coxa)', async ({ page }) => {
      await open(page, `?tema=${id}`);
      const [cx, cy] = await atlas<[number, number]>(page, `a.screenOf('femur-l', 0.55)`);
      const points: [number, number][] = [];
      for (let x = cx - 110; x <= cx + 30; x += 4) points.push([x, cy]);
      const swept = new Set<string>();
      for (const [x, y] of points) {
        await page.mouse.move(x, y);
        await page.waitForTimeout(260);
        const h = await atlas<string | null>(page, 'a.hovered');
        if (h) swept.add(h);
      }
      await page.mouse.move(100, 40);
      await page.waitForTimeout(500);
      const still = new Set<string>();
      for (const [x, y] of points) {
        const s = await atlas<string | null>(page, `a.pickAt(${x}, ${y})`);
        if (s) still.add(s);
      }
      expect(still.size).toBeGreaterThan(4);
      expect([...still].filter((s) => !swept.has(s))).toEqual([]);
    });

    test('rodapé e painel são legíveis', async ({ page }) => {
      await open(page, `?tema=${id}`);
      const css = await page.evaluate(() => {
        const f = document.querySelector('footer')!;
        const p = document.querySelector('aside')!;
        return { ft: getComputedStyle(f).color, fb: getComputedStyle(f).backgroundColor, pt: getComputedStyle(p).color, pb: getComputedStyle(p).backgroundColor };
      });
      expect(contrastRatio(rgbOf(css.ft), rgbOf(css.fb))).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(rgbOf(css.pt), rgbOf(css.pb))).toBeGreaterThanOrEqual(4.5);
      await expect(page.getByText('Conteúdo educativo. Não substitui avaliação médica.')).toBeVisible();
    });
  });
}

test('as sombras escurecem o corpo e podem ser desligadas', async ({ page }) => {
  await open(page);
  const body = { x: 700, y: 120, width: 200, height: 600 };
  await page.waitForTimeout(300);
  const on = (await pixelStats(page, body)).luma;
  await atlas(page, 'a.setShadows(false)');
  await page.waitForTimeout(300);
  const off = (await pixelStats(page, body)).luma;
  expect(off - on).toBeGreaterThan(0.5);
});

test('trocar o tema com o mouse sobre uma peça mantém o destaque e a detecção', async ({ page }) => {
  const logs = watchConsole(page);
  await open(page);
  await hoverOn(page, 'patella-l');
  await atlas(page, `a.setTheme('escuro')`);
  await page.waitForTimeout(500);
  expect(await atlas(page, 'a.hovered')).toBe('patella-l');
  expect(await atlas(page, `a.pickAt(...a.screenOf('body-of-sternum'))`)).toBe('body-of-sternum');
  // camada ligada depois da troca nasce no tema atual, sem erro
  await atlas(page, `a.setLayer('muscles', true)`);
  await atlas(page, 'a.whenIdle()');
  await page.waitForTimeout(300);
  expect(logs).toEqual([]);
});
