import type { Page } from '@playwright/test';

export const ready = (page: Page) =>
  page.waitForFunction(
    () => {
      const a = (window as any).__atlas;
      // carregou tudo e os materiais com a janela de corte já foram preparados (senão a primeira entrada numa parte trava a imagem)
      return a && a.totalChunks > 0 && a.loadedChunks === a.totalChunks && a.warm;
    },
    null,
    { timeout: 120_000 },
  );

/** Avalia uma expressão com `a = window.__atlas` (aceita await). */
export const atlas = <T = any>(page: Page, expr: string): Promise<T> =>
  page.evaluate(`(async () => { const a = window.__atlas; return ${expr}; })()`) as Promise<T>;

type Clip = { x: number; y: number; width: number; height: number };

/**
 * Estatísticas de cor de um recorte da tela: luminância média e máxima (0–255), cor média, nº de pixels ciano
 * e nº de pixels perto de `near` (±tol por canal).
 */
export async function pixelStats(
  page: Page,
  clip: Clip,
  near?: [number, number, number],
  tol = 60,
): Promise<{ luma: number; maxLuma: number; cyan: number; near: number; mean: [number, number, number]; maxNearDelta: number; meanNearDelta: number; warm: number }> {
  const png = (await page.screenshot({ clip })).toString('base64');
  return page.evaluate(async ([b64, near, tol]) => {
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
    let maxLuma = 0;
    let cyan = 0;
    let nearCount = 0;
    let warm = 0;
    let maxNearDelta = 0;
    let meanNearDelta = 0;
    const mean: [number, number, number] = [0, 0, 0];
    const n = d.length / 4;
    for (let i = 0; i < d.length; i += 4) {
      const l = 0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]!;
      luma += l;
      maxLuma = Math.max(maxLuma, l);
      mean[0] += d[i]! / n;
      mean[1] += d[i + 1]! / n;
      mean[2] += d[i + 2]! / n;
      if (d[i + 2]! > 180 && d[i + 1]! > 150 && d[i]! < 130) cyan++;
      if (d[i]! > 170 && d[i]! > d[i + 2]! + 40 && d[i + 1]! > 90) warm++; // laranja/quente (não o vermelho puro das artérias)
      if (near) {
        const delta = Math.abs(d[i]! - near[0]) + Math.abs(d[i + 1]! - near[1]) + Math.abs(d[i + 2]! - near[2]);
        maxNearDelta = Math.max(maxNearDelta, delta);
        meanNearDelta += delta / n;
        if (Math.abs(d[i]! - near[0]) <= tol && Math.abs(d[i + 1]! - near[1]) <= tol && Math.abs(d[i + 2]! - near[2]) <= tol) nearCount++;
      }
    }
    return { luma: luma / n, maxLuma, cyan, near: nearCount, mean, maxNearDelta, meanNearDelta, warm };
  }, [png, near ?? null, tol] as const);
}

/** Passa o mouse de verdade sobre a estrutura e espera ela ser a peça sob o cursor. */
export async function hoverOn(page: Page, id: string, fy = 0.5): Promise<[number, number]> {
  const [x, y] = await atlas<[number, number]>(page, `a.screenOf('${id}', ${fy})`);
  await page.mouse.move(x - 3, y);
  await page.mouse.move(x, y);
  await page.waitForFunction((want) => (window as any).__atlas.picked === want, id, { timeout: 5000 });
  return [x, y];
}

/** Erros e avisos do console (ignora 404 e o aviso do powerPreference do Windows). */
export function watchConsole(page: Page): string[] {
  const out: string[] = [];
  page.on('console', (m) => {
    if ((m.type() === 'error' || m.type() === 'warning') && !/404|powerPreference/.test(m.text())) out.push(m.text().slice(0, 300));
  });
  page.on('pageerror', (e) => out.push('PAGEERROR ' + e.message.slice(0, 300)));
  return out;
}

export const hexRgb = (hex: number): [number, number, number] => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];

/** Soma das diferenças absolutas da cor média (0–765) entre duas medições. */
export const colorDelta = (a: { mean: [number, number, number] }, b: { mean: [number, number, number] }): number =>
  Math.abs(a.mean[0] - b.mean[0]) + Math.abs(a.mean[1] - b.mean[1]) + Math.abs(a.mean[2] - b.mean[2]);
