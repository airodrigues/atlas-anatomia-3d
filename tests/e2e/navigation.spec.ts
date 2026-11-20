import { test, expect, type Page } from '@playwright/test';
import { atlas, ready, watchConsole } from './helpers';

const open = async (page: Page, query = '') => {
  await page.goto('/' + query);
  await ready(page);
};
/** Acha, perto do centro da estrutura, um ponto da tela em que a peça crua sob o mouse satisfaz `test`. */
async function pointWhere(page: Page, anchor: string, test: string, fy = 0.5): Promise<[number, number, string]> {
  const [cx, cy] = await atlas<[number, number]>(page, `a.screenOf('${anchor}', ${fy})`);
  for (let r = 0; r <= 40; r += 4) {
    for (const [dx, dy] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, -r], [r, -r], [-r, r]]) {
      const id = await atlas<string | null>(page, `a.pickAt(${cx + dx!}, ${cy + dy!})`);
      if (id && (await atlas<boolean>(page, `((id) => ${test})('${id}')`))) return [cx + dx!, cy + dy!, id];
    }
  }
  throw new Error(`nenhum ponto perto de ${anchor} satisfaz ${test}`);
}
const moveTo = async (page: Page, x: number, y: number, picked: string) => {
  await page.mouse.move(x - 3, y);
  await page.mouse.move(x, y);
  await page.waitForFunction((want) => (window as any).__atlas.picked === want, picked, { timeout: 5000 });
};

test('fora do foco o mouse destaca a parte reconhecível inteira; o clique entra e libera as peças', async ({ page }) => {
  const logs = watchConsole(page);
  await open(page);
  // um ponto sobre uma peça do coração (ventrículo, átrio, válvula…)
  await atlas(page, `a.setLayer('skeleton', false)`); // tira as costelas da frente
  const [x, y, piece] = await pointWhere(page, 'heart', `a.info(id).landmark === 'heart' && id !== 'heart'`);
  await moveTo(page, x, y, piece);
  expect(await atlas(page, 'a.hovered')).toBe('heart'); // o alvo é o coração, não a peça
  await page.waitForTimeout(350);
  // todas as peças visíveis do coração cresceram, não só a que está sob o mouse
  const grown = await atlas<number>(page, `a.piecesOf('heart').filter((id) => a.scaleOf(id) > 1.03).length`);
  expect(grown).toBeGreaterThan(5);

  await page.mouse.click(x, y);
  await expect.poll(() => atlas(page, 'a.focusPath')).toEqual(['heart']);
  await page.waitForTimeout(900); // voo da câmera
  // dentro do foco, o mesmo coração agora responde peça por peça
  const [x2, y2, piece2] = await pointWhere(page, 'heart', `a.info(id).landmark === 'heart' && id !== 'heart'`);
  await moveTo(page, x2, y2, piece2);
  expect(await atlas(page, 'a.hovered')).toBe(piece2);

  await page.keyboard.press('Escape');
  await expect.poll(() => atlas(page, 'a.focusPath')).toEqual([]);
  await page.keyboard.press('Escape'); // na raiz: não quebra
  expect(logs).toEqual([]);
});

test('arrastar a câmera não entra em foco; clicar sim', async ({ page }) => {
  await open(page);
  const [x, y, id] = await pointWhere(page, 'patella-l', `id === 'patella-l'`);
  await moveTo(page, x, y, id);
  await page.mouse.down();
  await page.mouse.move(x + 60, y + 10, { steps: 5 });
  await page.mouse.up();
  expect(await atlas(page, 'a.focusPath')).toEqual([]);
});

test('entrar no fígado mostra os segmentos, que passam a responder ao mouse; sair devolve o fígado', async ({ page }) => {
  await open(page);
  await atlas(page, `a.setLayer('skeleton', false)`);
  const liverPoint = await pointWhere(page, 'liver', `id === 'liver'`, 0.4);
  expect(liverPoint[2]).toBe('liver');
  await atlas(page, `a.focus('liver')`);
  await page.waitForTimeout(900);
  const [, , segment] = await pointWhere(page, 'liver', `id !== 'liver' && a.info(id).landmark === 'liver'`, 0.4);
  expect(segment).toMatch(/segment-of-liver/);
  await atlas(page, 'a.back()');
  await page.waitForTimeout(900);
  expect((await pointWhere(page, 'liver', `id === 'liver'`, 0.4))[2]).toBe('liver');
});

test('peça sem parte reconhecível é o próprio alvo, e o conteúdo vem da reserva da camada', async ({ page }) => {
  await open(page);
  const info = await atlas<any>(page, `a.info('great-saphenous-vein-l')`);
  // (até a ficha da safena existir, ela herda da reserva das veias)
  expect(info.own ?? info.inherited).toBeTruthy();
  expect((info.own ?? info.inherited).problemas[0].sintomas.length).toBeGreaterThanOrEqual(2);
  expect(await atlas(page, `a.info('median-plane').via`)).toBe('isenta');
});
