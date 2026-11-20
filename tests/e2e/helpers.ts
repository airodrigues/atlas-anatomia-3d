import type { Page } from '@playwright/test';

export const ready = (page: Page) =>
  page.waitForFunction(
    () => {
      const a = (window as any).__atlas;
      return a && a.totalChunks > 0 && a.loadedChunks === a.totalChunks;
    },
    null,
    { timeout: 120_000 },
  );

/** Avalia uma expressão com `a = window.__atlas` (aceita await). */
export const atlas = <T = any>(page: Page, expr: string): Promise<T> =>
  page.evaluate(`(async () => { const a = window.__atlas; return ${expr}; })()`) as Promise<T>;

type Clip = { x: number; y: number; width: number; height: number };

/** Estatísticas de cor de um recorte da tela: luminância média (0–255) e nº de pixels ciano. */
export async function pixelStats(page: Page, clip: Clip): Promise<{ luma: number; cyan: number }> {
  const png = (await page.screenshot({ clip })).toString('base64');
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b64;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d')!;
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let luma = 0;
    let cyan = 0;
    for (let i = 0; i < d.length; i += 4) {
      luma += 0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]!;
      if (d[i + 2]! > 180 && d[i + 1]! > 150 && d[i]! < 130) cyan++;
    }
    return { luma: luma / (d.length / 4), cyan };
  }, png);
}
