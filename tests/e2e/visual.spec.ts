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

test('o tema padrão é o escuro; ?tema=claro abre o claro', async ({ page }) => {
  // os testes começam com o tema claro guardado (playwright.config.ts); aqui é a primeira visita, sem nada guardado
  await page.addInitScript(() => localStorage.removeItem('atlas.tema'));
  await open(page);
  expect(await atlas(page, 'a.theme')).toBe('escuro');
  expect((await pixelStats(page, CORNER)).luma).toBeLessThan(45);
  await open(page, '?tema=claro');
  expect(await atlas(page, 'a.theme')).toBe('claro');
  expect((await pixelStats(page, CORNER)).luma).toBeGreaterThan(150);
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
        const h = await atlas<string | null>(page, 'a.picked'); // a peça crua (o alvo do destaque pode ser a parte inteira)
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

const ALL_LAYERS_ON = ['hair', 'muscles', 'fasciae', 'membranes', 'joints', 'lymph', 'attachments', 'references'];

for (const id of ['claro', 'escuro'] as ThemeId[]) {
  test(`materiais: todas as camadas carregam sem erro de shader (tema ${id})`, async ({ page }) => {
    const logs = watchConsole(page);
    await open(page, `?tema=${id}`);
    for (const l of ALL_LAYERS_ON) await atlas(page, `a.setLayer('${l}', true)`);
    await atlas(page, 'a.whenIdle()');
    await page.waitForTimeout(1500);
    expect(logs).toEqual([]);
    await atlas(page, `a.setLayer('muscles', false)`);
    await atlas(page, `a.setLayer('fasciae', false)`);
    expect(await atlas(page, `a.pickAt(...a.screenOf('patella-l'))`)).not.toBeNull();
  });
}

test('materiais: cada peça tem um tom levemente diferente', async ({ page }) => {
  await open(page);
  const [x, y] = await atlas<[number, number]>(page, `a.screenOf('body-of-sternum')`);
  const ribs = { x: x - 90, y: y - 60, width: 180, height: 160 };
  await page.waitForTimeout(300);
  const withVariation = await pixelStats(page, ribs);
  await atlas(page, 'a.setVariation(false)');
  await page.waitForTimeout(300);
  const flat = await pixelStats(page, ribs);
  const delta = colorDelta(withVariation, flat);
  expect(delta).toBeGreaterThan(0.3); // existe
  expect(delta).toBeLessThan(25); // e é sutil
});

test('materiais: o intestino tem brilho úmido (realce especular)', async ({ page }) => {
  await open(page, '?tema=escuro');
  const [x, y] = await atlas<[number, number]>(page, `a.screenOf('jejunum')`);
  await page.waitForTimeout(300);
  const gut = await pixelStats(page, { x: x - 60, y: y - 50, width: 120, height: 100 });
  expect(gut.maxLuma - gut.luma).toBeGreaterThan(50); // há realces bem acima do tom médio
  expect(gut.maxLuma).toBeGreaterThan(190);
});

test('materiais: a pele de vidro é mais visível na borda do que de frente', async ({ page }) => {
  await open(page);
  for (const l of ['skeleton', 'organs', 'arteries', 'veins', 'heart', 'brain', 'nerves']) await atlas(page, `a.setLayer('${l}', false)`);
  await page.waitForTimeout(500);
  const [x, y] = await atlas<[number, number]>(page, `a.screenOf('body-of-sternum')`);
  const background = (await pixelStats(page, { x: x + 420, y: y - 5, width: 20, height: 10 })).mean.map(Math.round) as [number, number, number];
  const front = await pixelStats(page, { x: x - 5, y: y - 5, width: 10, height: 10 }, background);
  const band = await pixelStats(page, { x: x - 220, y: y - 5, width: 440, height: 10 }, background);
  expect(front.meanNearDelta).toBeGreaterThan(1); // a pele existe de frente
  expect(band.maxNearDelta).toBeGreaterThan(front.meanNearDelta * 2); // e é bem mais marcada em alguma borda
});

test('resolução de renderização: 1,5× em 1600×900 e teto de 9 MP em telas enormes', async ({ page }) => {
  await open(page);
  expect(await atlas(page, 'a.stats().renderSize')).toEqual([2400, 1350]);
  await page.setViewportSize({ width: 3840, height: 2160 });
  await page.waitForTimeout(500);
  const [w, h] = await atlas<[number, number]>(page, 'a.stats().renderSize');
  expect(w * h).toBeLessThanOrEqual(9_100_000);
  expect(w).toBeGreaterThanOrEqual(3840); // nunca abaixo da resolução da tela
  expect(await atlas(page, `a.pickAt(...a.screenOf('patella-l'))`)).toBe('patella-l');
  await page.keyboard.press('F2');
  await expect(page.getByTestId('debug-overlay')).toContainText('Resolução');
});

test('a oclusão de ambiente escurece os encaixes e pode ser desligada', async ({ page }) => {
  await open(page);
  const [x, y] = await atlas<[number, number]>(page, `a.screenOf('body-of-sternum')`);
  const chest = { x: x - 110, y: y - 80, width: 220, height: 260 };
  await page.waitForTimeout(400);
  const on = (await pixelStats(page, chest)).luma;
  await atlas(page, 'a.setAO(false)');
  await page.waitForTimeout(400);
  const off = (await pixelStats(page, chest)).luma;
  expect(off - on).toBeGreaterThan(0.8);
});

test('numa peça fina, o contorno não cobre o brilho do destaque', async ({ page }) => {
  await open(page, '?tema=escuro');
  // procura um ponto que acerte um vaso ou nervo fino na coxa
  const [cx, cy] = await atlas<[number, number]>(page, `a.screenOf('femur-l', 0.5)`);
  const y = cy;
  // percorre a linha e fica com o vaso/nervo mais largo (peças de 1–2 px são engolidas pelo contorno, e tudo bem)
  const runs: { id: string; xs: number[] }[] = [];
  for (let dx = -80; dx <= 30; dx += 1) {
    const hit = await atlas<string | null>(page, `a.pickAt(${cx + dx}, ${cy})`);
    const last = runs.at(-1);
    if (hit && last?.id === hit && last.xs.at(-1) === cx + dx - 1) last.xs.push(cx + dx);
    else if (hit && ['veins', 'arteries'].includes(await atlas(page, `a.layerOf('${hit}')`))) runs.push({ id: hit, xs: [cx + dx] });
  }
  const widest = runs.sort((p, q) => q.xs.length - p.xs.length)[0]!;
  expect(widest.xs.length).toBeGreaterThanOrEqual(4);
  const id = widest.id;
  const x = widest.xs[Math.floor(widest.xs.length / 2)]!;
  const clip = { x: x - 30, y: y - 40, width: 60, height: 80 };
  const core = { x: x - 1, y: y - 1, width: 3, height: 3 }; // miolo do vaso
  const outline = hexRgb(THEMES.escuro.outline);
  const before = await pixelStats(page, clip, outline);
  const coreBefore = await pixelStats(page, core);
  await page.mouse.move(x - 3, y);
  await page.mouse.move(x, y);
  await page.waitForFunction((want) => (window as any).__atlas.picked === want, id, { timeout: 5000 });
  await page.waitForTimeout(400);
  const after = await pixelStats(page, clip, outline);
  // a peça cresceu e pode ter se deslocado alguns pixels: relocaliza o miolo dela nesta linha
  const now: number[] = [];
  for (let dx = -10; dx <= 10; dx += 1) {
    if ((await atlas<string | null>(page, `a.pickAt(${x + dx}, ${y})`)) === id) now.push(x + dx);
  }
  expect(now.length).toBeGreaterThanOrEqual(4);
  const mid = now[Math.floor(now.length / 2)]!;
  const coreAfter = await pixelStats(page, { x: mid - 1, y: y - 1, width: 3, height: 3 }, outline);
  expect(after.near - before.near).toBeGreaterThan(20); // há contorno em volta
  expect(coreAfter.near).toBe(0); // mas o miolo não foi coberto pela cor do contorno
  expect(colorDelta(coreAfter, coreBefore)).toBeGreaterThan(6); // e acendeu
});

/** Percorre uma linha horizontal e devolve, por estrutura, os x em que ela está sob o ponteiro. */
async function runsOnLine(page: Page, cx: number, cy: number, from: number, to: number) {
  const runs: { id: string; layer: string; xs: number[] }[] = [];
  for (let dx = from; dx <= to; dx += 1) {
    const hit = await atlas<string | null>(page, `a.pickAt(${cx + dx}, ${cy})`);
    const last = runs.at(-1);
    if (hit && last?.id === hit && last.xs.at(-1) === cx + dx - 1) last.xs.push(cx + dx);
    else if (hit) runs.push({ id: hit, layer: await atlas<string>(page, `a.layerOf('${hit}')`), xs: [cx + dx] });
  }
  return runs;
}
const widestOf = (runs: { layer: string; xs: number[] }[], layer: string) =>
  runs.filter((r) => r.layer === layer).sort((p, q) => q.xs.length - p.xs.length)[0];

for (const mode of ['realista', 'holografico', 'atlas']) {
  test(`modo ${mode}: detecção e destaque funcionam, sem erro`, async ({ page }) => {
    const logs = watchConsole(page);
    await open(page);
    await page.getByTestId('modo').selectOption(mode);
    await expect.poll(() => atlas(page, 'a.mode')).toBe(mode);
    await page.waitForTimeout(800);
    expect(await atlas(page, `a.pickAt(...a.screenOf('body-of-sternum'))`)).toBe('body-of-sternum');
    await hoverOn(page, 'patella-l');
    await page.waitForTimeout(300);
    expect(await atlas<number>(page, `a.scaleOf('patella-l')`)).toBeGreaterThan(1.04);
    // camada ligada depois nasce no modo atual
    await atlas(page, `a.setLayer('joints', true)`);
    await atlas(page, 'a.whenIdle()');
    await page.waitForTimeout(500);
    expect(logs).toEqual([]);
  });
}

test('modo Atlas: artérias vermelhas, veias azuis e ossos todos da mesma cor', async ({ page }) => {
  await open(page);
  await atlas(page, `a.setMode('atlas')`);
  await atlas(page, `a.setLayer('skin', false)`); // mede a cor da peça, sem o vidro da pele por cima
  await page.waitForTimeout(800);
  const [cx, cy] = await atlas<[number, number]>(page, `a.screenOf('femur-l', 0.5)`);
  const runs = await runsOnLine(page, cx, cy, -80, 30);
  const artery = widestOf(runs, 'arteries')!;
  const vein = widestOf(runs, 'veins')!;
  const core = (r: { xs: number[] }) => ({ x: r.xs[Math.floor(r.xs.length / 2)]! - 1, y: cy - 1, width: 2, height: 2 });
  const a = (await pixelStats(page, core(artery))).mean;
  const v = (await pixelStats(page, core(vein))).mean;
  expect(a[0] - a[2]).toBeGreaterThan(60); // vermelho
  expect(v[2] - v[0]).toBeGreaterThan(60); // azul
  const bone = async (id: string) => {
    const [x, y] = await atlas<[number, number]>(page, `a.screenOf('${id}')`);
    return pixelStats(page, { x: x - 3, y: y - 3, width: 6, height: 6 });
  };
  expect(colorDelta(await bone('patella-l'), await bone('patella-r'))).toBeLessThan(45);
});

test('modo Holográfico: as peças são escuras por dentro e luminosas na borda', async ({ page }) => {
  await open(page, '?tema=escuro');
  await atlas(page, `a.setMode('holografico')`);
  await page.waitForTimeout(800);
  // só o esqueleto e de perto, para a silhueta da patela não ter nada na frente nem ao lado
  for (const l of ['skin', 'organs', 'arteries', 'veins', 'heart', 'brain', 'nerves']) await atlas(page, `a.setLayer('${l}', false)`);
  await atlas(page, `a.view([0.08, 0.44, 0.05], 0.45)`);
  await page.waitForTimeout(800);
  const [cx, cy] = await atlas<[number, number]>(page, `a.screenOf('patella-l')`);
  const patella = (await runsOnLine(page, cx, cy, -120, 120)).find((r) => r.id === 'patella-l')!;
  expect(patella.xs.length).toBeGreaterThan(30);
  const mid = patella.xs[Math.floor(patella.xs.length / 2)]!;
  const inner = (await pixelStats(page, { x: mid - 3, y: cy - 3, width: 6, height: 6 })).luma;
  const left = (await pixelStats(page, { x: patella.xs[0]!, y: cy - 3, width: 4, height: 6 })).luma;
  const right = (await pixelStats(page, { x: patella.xs.at(-1)! - 3, y: cy - 3, width: 4, height: 6 })).luma;
  expect(Math.max(left, right) - inner).toBeGreaterThan(15);
});

test('a sombra sob demanda acompanha as mudanças (forçar o recálculo não altera a imagem)', async ({ page }) => {
  await open(page);
  const body = { x: 560, y: 80, width: 480, height: 760 };
  const stable = async (what: string) => {
    await page.waitForTimeout(500);
    const before = await pixelStats(page, body);
    await atlas(page, 'a.refreshShadows()');
    await page.waitForTimeout(300);
    expect(colorDelta(await pixelStats(page, body), before), what).toBeLessThan(0.6);
  };
  await atlas(page, `a.setLayer('muscles', true)`);
  await atlas(page, 'a.whenIdle()');
  await stable('após ligar músculos');
  await atlas(page, `a.setLayer('muscles', false)`);
  await stable('após desligar músculos');
  await atlas(page, `a.setMode('atlas')`);
  await stable('após trocar de modo');
  await atlas(page, `a.setMode('realista')`);
  await atlas(page, `a.setTheme('escuro')`);
  await stable('após trocar de tema');
  await atlas(page, `a.setLayerOpacity('skin', 1)`);
  await stable('após deixar a pele opaca');
  await atlas(page, `a.setLayerOpacity('skin', 0.2)`);
  await hoverOn(page, 'patella-l');
  await page.mouse.move(100, 40);
  await stable('após o fim do destaque');
});

test('trocar de modo com o mouse sobre uma peça mantém o destaque', async ({ page }) => {
  const logs = watchConsole(page);
  await open(page);
  await hoverOn(page, 'patella-l');
  for (const mode of ['atlas', 'holografico', 'realista']) {
    await atlas(page, `a.setMode('${mode}')`);
    await page.waitForTimeout(500);
    expect(await atlas(page, 'a.hovered'), mode).toBe('patella-l');
    expect(await atlas<number>(page, `a.scaleOf('patella-l')`), mode).toBeGreaterThan(1.04);
  }
  expect(logs).toEqual([]);
});
