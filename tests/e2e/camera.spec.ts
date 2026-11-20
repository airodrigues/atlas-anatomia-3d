import { test, expect, type Page } from '@playwright/test';
import { atlas, ready, watchConsole } from './helpers';

type Cam = { target: [number, number, number]; position: [number, number, number]; distance: number };
const cam = (page: Page) => atlas<Cam>(page, 'a.camera()');
const open = async (page: Page) => {
  await page.goto('/');
  await ready(page);
};
/** Espera a câmera parar (amortecimento e voo). */
const settle = async (page: Page) => {
  // o voo e o amortecimento só começam no quadro seguinte: sem esta espera, duas leituras iguais
  // logo depois do comando passariam por "câmera parada"
  await page.waitForTimeout(300);
  let last = '';
  await expect
    .poll(async () => {
      const now = JSON.stringify((await cam(page)).position.map((v) => v.toFixed(3)));
      const same = now === last;
      last = now;
      return same;
    }, { timeout: 8000 })
    .toBe(true);
};
const HOME_Y = 0.87;

test('a roda do mouse aproxima o ponto sob o cursor: dá para chegar ao crânio e aos pés', async ({ page }) => {
  const logs = watchConsole(page);
  await open(page);
  const before = await cam(page);
  const [hx, hy] = await atlas<[number, number]>(page, `a.screenOf('cranium', 0.6)`);
  await page.mouse.move(hx, hy);
  for (let i = 0; i < 8; i++) await page.mouse.wheel(0, -240);
  await settle(page);
  const head = await cam(page);
  expect(head.distance).toBeLessThan(before.distance * 0.6);
  expect(head.target[1]).toBeGreaterThan(HOME_Y + 0.35); // a vista subiu para a cabeça
  // o controle lateral acompanha
  expect(Number(await page.getByTestId('altura').inputValue())).toBeGreaterThan(HOME_Y + 0.35);

  await page.getByTestId('recentrar').click();
  await settle(page);
  const home = await cam(page);
  expect(home.target[1]).toBeCloseTo(HOME_Y, 1);
  expect(home.distance).toBeCloseTo(before.distance, 1);

  const [fx, fy] = await atlas<[number, number]>(page, `a.screenOf('calcaneus-l', 0.5)`);
  await page.mouse.move(fx, fy);
  for (let i = 0; i < 8; i++) await page.mouse.wheel(0, -240);
  await settle(page);
  expect((await cam(page)).target[1]).toBeLessThan(0.4); // desceu para os pés
  expect(logs).toEqual([]);
});

test('controle lateral: sobe e desce pelo corpo sem mudar o ângulo nem o zoom', async ({ page }) => {
  await open(page);
  const [min, max] = await atlas<[number, number]>(page, 'a.heightRange');
  expect(min).toBeLessThan(0.1); // pés
  expect(max).toBeGreaterThan(1.5); // topo da cabeça
  expect(max).toBeLessThan(2.2); // os planos de referência não entram na faixa
  const before = await cam(page);
  const offset = (c: Cam) => c.position.map((v, i) => v - c.target[i]!);

  const slider = page.getByTestId('altura');
  await slider.fill(String(max));
  await settle(page);
  const top = await cam(page);
  expect(top.target[1]).toBeCloseTo(max, 2);
  expect(top.distance).toBeCloseTo(before.distance, 3);
  offset(top).forEach((v, i) => expect(v).toBeCloseTo(offset(before)[i]!, 3));

  await slider.fill(String(min));
  await settle(page);
  expect((await cam(page)).target[1]).toBeCloseTo(min, 2);

  await page.getByTestId('subir').click();
  await page.getByTestId('subir').click();
  await settle(page);
  expect((await cam(page)).target[1]).toBeCloseTo(min + 0.2, 2);
  await page.getByTestId('descer').click();
  await settle(page);
  expect((await cam(page)).target[1]).toBeCloseTo(min + 0.1, 2);
  // as setas não passam da ponta
  for (let i = 0; i < 4; i++) await page.getByTestId('descer').click();
  await settle(page);
  expect((await cam(page)).target[1]).toBeCloseTo(min, 2);
});

test('arrastar continua girando (horizontal) e inclinando (vertical), em qualquer altura', async ({ page }) => {
  await open(page);
  await atlas(page, 'a.setCameraHeight(1.5)');
  await settle(page);
  const a = await cam(page);
  const { width, height } = page.viewportSize()!;
  const [x, y] = [width * 0.8, height * 0.5]; // área vazia, fora do corpo e dos painéis
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 160, y, { steps: 8 });
  await page.mouse.up();
  await settle(page);
  const b = await cam(page);
  expect(Math.abs(b.position[0] - a.position[0])).toBeGreaterThan(0.3); // girou em volta do corpo
  expect(b.target[1]).toBeCloseTo(1.5, 2); // sem perder a altura escolhida
  expect(b.distance).toBeCloseTo(a.distance, 2);

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 120, { steps: 8 });
  await page.mouse.up();
  await settle(page);
  const c = await cam(page);
  expect(Math.abs(c.position[1] - b.position[1])).toBeGreaterThan(0.2); // inclinou
  expect(c.target[1]).toBeCloseTo(1.5, 2);
  expect(await atlas(page, 'a.focusPath')).toEqual([]); // arrastar não entra em foco
});

test('entrar numa parte e voltar devolve a vista que a pessoa tinha escolhido', async ({ page }) => {
  await open(page);
  await atlas(page, 'a.setCameraHeight(1.55)');
  await settle(page);
  const chosen = await cam(page);
  await atlas(page, `a.focus('heart')`);
  await settle(page);
  expect((await cam(page)).distance).toBeLessThan(chosen.distance * 0.7); // voou até o coração
  await atlas(page, 'a.back()');
  await settle(page);
  const back = await cam(page);
  expect(back.target[1]).toBeCloseTo(1.55, 2);
  expect(back.distance).toBeCloseTo(chosen.distance, 2);
  // Esc na raiz e "Recentrar" voltam à vista inicial
  await page.keyboard.press('Escape');
  await settle(page);
  expect((await cam(page)).target[1]).toBeCloseTo(HOME_Y, 1);
});

test('botão direito não entra em foco; o controle não cobre os painéis', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await open(page);
  await atlas(page, `a.setLayer('skeleton', false)`);
  const [cx, cy] = await atlas<[number, number]>(page, `a.screenOf('heart', 0.5)`);
  await page.mouse.move(cx - 3, cy);
  await page.mouse.move(cx, cy);
  await expect.poll(() => atlas(page, 'a.hovered')).not.toBeNull();
  await page.mouse.click(cx, cy, { button: 'right' });
  await page.waitForTimeout(400);
  expect(await atlas(page, 'a.focusPath')).toEqual([]);

  await atlas(page, `a.focus('heart')`);
  const control = (await page.getByTestId('controle-altura').boundingBox())!;
  const layers = (await page.locator('aside.panel').boundingBox())!;
  const detail = (await page.getByTestId('detail-panel').boundingBox())!;
  expect(control.x).toBeGreaterThanOrEqual(layers.x + layers.width); // à direita do painel de camadas
  expect(control.x + control.width).toBeLessThanOrEqual(detail.x); // à esquerda do painel de detalhes
  expect(control.y).toBeGreaterThanOrEqual(0);
  expect(control.y + control.height).toBeLessThanOrEqual(768 - 28); // acima do rodapé
});

/** Tempo (ms) entre um comando e a câmera começar a se mexer, medido dentro da página. */
const lagOf = (page: Page, command: string) =>
  page.evaluate(`(async () => {
    const a = window.__atlas;
    const before = JSON.stringify(a.camera().position);
    const t0 = performance.now();
    ${command};
    return await new Promise((done) => {
      const tick = () => {
        if (JSON.stringify(a.camera().position) !== before) done(Math.round(performance.now() - t0));
        else if (performance.now() - t0 > 4000) done(4000);
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  })()`) as Promise<number>;

test('entrar numa parte não trava a imagem, nem depois de trocar de modo ou de deixar a pele opaca', async ({ page }) => {
  await open(page);
  expect(await lagOf(page, `a.focus('heart')`)).toBeLessThan(400);
  await atlas(page, 'a.home()');
  await settle(page);

  await atlas(page, `a.setMode('atlas')`);
  await ready(page);
  expect(await lagOf(page, `a.focus('liver')`)).toBeLessThan(400);
  await atlas(page, 'a.home()');
  await settle(page);
  await atlas(page, `a.setMode('realista')`);
  await ready(page);
  expect(await lagOf(page, `a.focus('heart')`)).toBeLessThan(400);
  await atlas(page, 'a.home()');
  await settle(page);

  await page.getByText('Pele opaca').click();
  await ready(page);
  expect(await lagOf(page, `a.focus('stomach')`)).toBeLessThan(400);
});
