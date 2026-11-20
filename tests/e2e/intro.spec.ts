// tests/e2e/intro.spec.ts
import { expect, test, type Page } from '@playwright/test';

const abrir = async (page: Page, consulta = '') => {
  await page.goto('/src/intro/dev/' + consulta); // baseURL de playwright.intro.config.ts: porta 5175
  await page.waitForFunction(() => (window as any).__intro?.ready, null, { timeout: 60_000 });
};
/** Fração de pixels claros (luminância > 40) num recorte central da tela. */
const claros = async (page: Page) => {
  const png = (await page.screenshot({ clip: { x: 400, y: 150, width: 800, height: 600 } })).toString('base64');
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b64;
    await img.decode();
    const c = new OffscreenCanvas(img.width, img.height).getContext('2d')!;
    c.drawImage(img, 0, 0);
    const d = c.getImageData(0, 0, img.width, img.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (0.299 * d[i]! + 0.587 * d[i + 1]! + 0.114 * d[i + 2]! > 40) n++;
    return n / (d.length / 4);
  }, png);
};

for (const [nome, consulta] of [['WebGPU', '?pausa'], ['WebGL2', '?pausa&webgl']] as const) {
  test(`${nome}: cada ato desenha alguma coisa`, async ({ page }) => {
    await abrir(page, consulta);
    const info = await page.evaluate(() => (window as any).__intro.info());
    expect(info.backend).toBe(nome === 'WebGPU' ? 'webgpu' : 'webgl2');
    for (const t of [5, 15, 26, 40, 50, 67]) {
      await page.evaluate((x) => (window as any).__intro.seek(x), t);
      expect(await claros(page), `t=${t}`).toBeGreaterThan(0.01);
    }
  });
}

test('o mesmo instante dá sempre a mesma imagem (avançando ou voltando)', async ({ page }) => {
  await abrir(page, '?pausa');
  await page.evaluate(() => (window as any).__intro.seek(50));
  const a = await claros(page);
  await page.evaluate(() => (window as any).__intro.seek(5));
  await page.evaluate(() => (window as any).__intro.seek(50));
  expect(await claros(page)).toBeCloseTo(a, 2);
});

test('a tela acompanha a mudança de tamanho da janela', async ({ page }) => {
  await abrir(page, '?pausa&t=50');
  await page.setViewportSize({ width: 1000, height: 700 });
  await page.evaluate(() => (window as any).__intro.seek(50));
  const { w, h, cw, ch } = await page.evaluate(() => {
    const c = document.querySelector('canvas')!;
    return { w: c.width, h: c.height, cw: c.clientWidth, ch: c.clientHeight };
  });
  expect([cw, ch]).toEqual([1000, 700]);
  expect(w / h).toBeCloseTo(1000 / 700, 1);
});

/** Cor média (r, g, b) dos pixels claros do recorte central. */
const corMedia = async (page: Page) => {
  const png = (await page.screenshot({ clip: { x: 400, y: 150, width: 800, height: 600 } })).toString('base64');
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b64;
    await img.decode();
    const c = new OffscreenCanvas(img.width, img.height).getContext('2d')!;
    c.drawImage(img, 0, 0);
    const d = c.getImageData(0, 0, img.width, img.height).data;
    const s = [0, 0, 0];
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i]! + d[i + 1]! + d[i + 2]! > 120) { s[0] += d[i]!; s[1] += d[i + 1]!; s[2] += d[i + 2]!; n++; }
    return n ? s.map((v) => v / n) : [0, 0, 0];
  }, png);
};

test('a explosão espalha a luz; a Terra nasce quente e termina azul', async ({ page }) => {
  await abrir(page, '?pausa');
  await page.evaluate(() => (window as any).__intro.seek(15)); // a estrela na meia-idade, antes de inchar
  const estrela = await claros(page);
  await page.evaluate(() => (window as any).__intro.seek(27));
  expect(await claros(page)).toBeGreaterThan(estrela * 1.5); // a luz ocupa mais tela depois da explosão
  await page.evaluate(() => (window as any).__intro.seek(39));
  const quente = await corMedia(page);
  expect(quente[0]!).toBeGreaterThan(quente[2]!);            // incandescente: mais vermelho que azul
  await page.evaluate(() => (window as any).__intro.seek(43.5));
  const fria = await corMedia(page);
  expect(fria[2]!).toBeGreaterThan(fria[0]!);                // azul
});
