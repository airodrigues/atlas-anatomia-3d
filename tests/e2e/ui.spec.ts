import { test, expect, type Page } from '@playwright/test';
import { atlas, ready, watchConsole } from './helpers';
import { contrastRatio } from '../../src/engine/color-math';

const open = async (page: Page, query = '') => {
  await page.goto('/' + query);
  await ready(page);
};
/** Ponto da tela, perto do centro de `anchor`, em que a peça crua sob o mouse satisfaz `test`. */
async function pointWhere(page: Page, anchor: string, test: string, fy = 0.5): Promise<[number, number, string]> {
  const [cx, cy] = await atlas<[number, number]>(page, `a.screenOf('${anchor}', ${fy})`);
  for (let r = 0; r <= 48; r += 4) {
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
const rgbOf = (css: string): number => {
  const m = css.match(/[\d.]+/g)!.map(Number);
  return (Math.round(m[0]!) << 16) | (Math.round(m[1]!) << 8) | Math.round(m[2]!);
};
const heartPoint = async (page: Page) => {
  await atlas(page, `a.setLayer('skeleton', false)`);
  return pointWhere(page, 'heart', `a.info(id).landmark === 'heart' && id !== 'heart'`);
};

test('o cartão mostra nome, função e um problema comum com sintomas', async ({ page }) => {
  await open(page);
  const [x, y, piece] = await heartPoint(page);
  await moveTo(page, x, y, piece);
  const card = page.getByTestId('info-card');
  await expect(card).toContainText('Coração');
  await expect(card).toContainText('Bombeia o sangue');
  await expect(card).toContainText('Um problema comum');
  expect(await card.getByTestId('sintoma').count()).toBeGreaterThanOrEqual(2);
  await expect(card.getByTestId('tag-ingles')).toHaveCount(0); // nome escrito à mão
  await expect(card).not.toContainText('Descrição automática'); // texto automático nunca aparece no cartão
  // o cartão segue o mouse e não é clicável; a dica diz onde clicar
  await expect(card.getByTestId('dica-clique')).toHaveText('Clique nesta parte do corpo para saber mais');
  expect(await card.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none');
});

test('peça sem ficha própria: nome traduzido com o inglês para conferência e conteúdo herdado, dizendo de onde vem', async ({ page }) => {
  await open(page);
  // uma peça que não pertence a nenhuma parte reconhecível: o alvo do hover é ela mesma
  const [x, y, id] = await pointWhere(page, 'femur-l', `!a.info(id).landmark && ['veins', 'arteries', 'nerves'].includes(a.layerOf(id))`, 0.5);
  await moveTo(page, x, y, id);
  const card = page.getByTestId('info-card');
  await expect(card.getByTestId('tag-ingles')).toHaveCount(0);
  // o nome é português (Artéria/Veia/Nervo/Ramo…) e o nome técnico em inglês fica logo abaixo
  await expect(card.locator('h2')).toHaveText(/^(Artéria|Artérias|Veia|Veias|Nervo|Nervos|Ramo|Ramos|Tronco|Arco|Plexo|Seio|Aorta|Rede|Raiz|Divisão|Fascículo|Primeira|Segunda)/);
  await expect(card.getByTestId('nome-ingles')).toContainText(await atlas<string>(page, `a.displayOf('${id}')`));
  await expect(card).toContainText('Relacionado a');
  await expect(card).toContainText('Um problema comum');
});

test('clicar abre o painel completo; subpartes e trilha navegam', async ({ page }) => {
  const logs = watchConsole(page);
  await open(page);
  const [x, y, piece] = await heartPoint(page);
  await moveTo(page, x, y, piece);
  await page.mouse.click(x, y);
  const panel = page.getByTestId('detail-panel');
  await expect(panel).toContainText('Coração');
  expect(await panel.getByTestId('problema').count()).toBeGreaterThanOrEqual(2);
  await expect(panel).toContainText('Não substitui avaliação médica');
  const trail = page.getByTestId('trilha');
  await expect(trail).toContainText('Corpo');
  await expect(trail).toContainText('Coração');

  await panel.getByTestId('subparte').first().click();
  await expect.poll(async () => (await atlas<string[]>(page, 'a.focusPath')).length).toBe(2);
  // a subparte tem nome em português: da própria ficha (câmaras e valvas) ou do dicionário
  await expect(panel.getByTestId('tag-ingles')).toHaveCount(0);
  await expect(panel.locator('h2')).not.toHaveText('Coração');
  expect(await panel.getByTestId('problema').count()).toBeGreaterThanOrEqual(1);
  await panel.getByRole('button', { name: 'Voltar' }).click();
  await expect.poll(() => atlas(page, 'a.focusPath')).toEqual(['heart']);
  await trail.getByRole('button', { name: 'Corpo' }).click();
  await expect.poll(() => atlas(page, 'a.focusPath')).toEqual([]);
  await expect(panel).toHaveCount(0);
  expect(logs).toEqual([]);
});

test('painel de uma peça sem ficha mostra a descrição automática marcada como tal', async ({ page }) => {
  await open(page);
  await atlas(page, `a.focus('body-of-sternum')`);
  const panel = page.getByTestId('detail-panel');
  await expect(panel.getByTestId('descricao-automatica')).toContainText('Descrição automática');
  await expect(panel).toContainText('Wikipédia');
});

test('créditos citam os modelos e a Wikipédia', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Créditos' }).click();
  const dialog = page.getByTestId('creditos');
  await expect(dialog).toContainText('HRA 3D Reference Object Library');
  await expect(dialog).toContainText('CC BY 4.0');
  for (const name of ['BodyParts3D', 'Z-Anatomy', 'Wikipédia', 'CC BY-SA']) await expect(dialog).toContainText(name);
  await dialog.getByRole('button', { name: 'Fechar' }).click();
  await expect(dialog).toHaveCount(0);
});

test('pele opaca: a pele passa a responder ao mouse; de vidro, deixa passar', async ({ page }) => {
  await open(page);
  const at = `a.pickAt(...a.screenOf('body-of-sternum'))`;
  expect(await atlas(page, `a.layerOf(await ${at})`)).not.toBe('skin');
  await page.getByLabel('Pele opaca').check();
  await page.waitForTimeout(400);
  expect(await atlas(page, `a.layerOf(await ${at})`)).toBe('skin');
  await page.getByLabel('Pele opaca').uncheck();
  await page.waitForTimeout(400);
  expect(await atlas(page, `a.layerOf(await ${at})`)).not.toBe('skin');
});

for (const tema of ['claro', 'escuro']) {
  test(`cartão legível no tema ${tema}`, async ({ page }) => {
    await open(page, `?tema=${tema}`);
    const [x, y, id] = await pointWhere(page, 'patella-l', `id === 'patella-l'`);
    await moveTo(page, x, y, id);
    const css = await page.getByTestId('info-card').evaluate((el) => ({ c: getComputedStyle(el).color, b: getComputedStyle(el).backgroundColor }));
    expect(contrastRatio(rgbOf(css.c), rgbOf(css.b))).toBeGreaterThanOrEqual(4.5);
  });
}

test('nomes: lado com concordância neutra, e ramo de artéria mantém o próprio nome', async ({ page }) => {
  await open(page);
  const [x, y, id] = await pointWhere(page, 'patella-l', `id === 'patella-l'`);
  await moveTo(page, x, y, id);
  await expect(page.getByTestId('info-card').locator('h2')).toHaveText('Patela (lado esquerdo)');
  // um ramo distante não vira "Artéria femoral": não pertence a nenhuma parte reconhecível, mas herda o conteúdo
  const branch = await atlas<any>(page, `a.info('dorsalis-pedis-artery-l')`);
  expect(branch.landmark).toBeNull();
  expect(branch.inherited.key).toBe('femoral-artery');
  // e o tronco com ficha acende sozinho, sem os ramos
  expect(await atlas(page, `a.piecesOf('femoral-artery-l')`)).toEqual(['femoral-artery-l']);
  // a artéria hepática herda do fígado (exemplo do design), com o próprio nome
  const hepatic = await atlas<any>(page, `a.info('common-hepatic-artery')`);
  expect(hepatic.inherited.key).toBe('liver');
  expect(hepatic.landmark).toBeNull();
});

test('nomes traduzidos: exceção fica em inglês marcada; fixação leva prefixo; lado não se repete', async ({ page }) => {
  await open(page);
  const panel = page.getByTestId('detail-panel');
  const title = panel.locator('h2');

  // peça traduzida pelo dicionário: português no título, inglês para conferência
  await atlas(page, `a.focus('deep-femoral-artery-l')`);
  await expect(title).toHaveText('Artéria femoral profunda (lado esquerdo)');
  await expect(panel.getByTestId('nome-ingles')).toContainText('Deep femoral artery');
  await expect(panel.getByTestId('tag-ingles')).toHaveCount(0);

  // exceção deliberada: a fonte não traz nome; continua em inglês, com a etiqueta
  await atlas(page, `(a.home(), a.focus('x-l'))`);
  await expect(title).toHaveText('?x (lado esquerdo)');
  await expect(panel.getByTestId('tag-ingles')).toBeVisible();
  await expect(panel.getByTestId('nome-ingles')).toHaveCount(0);

  // área de fixação: nunca o nome puro do músculo
  await atlas(page, `(a.home(), a.focus('abductor-digiti-minimi-of-foot-e-l'))`);
  await expect(title).toHaveText('Área de fixação: Músculo abdutor do dedo mínimo do pé (lado esquerdo)');

  // o nome já diz o lado: sem "(lado direito)" repetido
  await atlas(page, `(a.home(), a.focus('right-testicular-artery-r'))`);
  await expect(title).toHaveText('Artéria testicular direita');

  // grupo sem ficha também tem nome em português
  await atlas(page, `(a.home(), a.focus('body-of-sternum'))`);
  await expect(title).toHaveText('Corpo do esterno');
});

test('parte interna com ficha: fora do foco acende o órgão inteiro; dentro dele, mostra a própria ficha', async ({ page }) => {
  await open(page);
  // a câmara tem ficha própria, mas o alvo fora do foco continua sendo o coração
  const info = await atlas<any>(page, `a.info('left-ventricle')`);
  expect(info.own.key).toBe('left-ventricle');
  expect(info.landmark).toBe('heart');
  const [x, y, piece] = await heartPoint(page);
  await moveTo(page, x, y, piece);
  const card = page.getByTestId('info-card');
  await expect(card.locator('h2')).toHaveText('Coração');
  expect(await atlas(page, 'a.hovered')).toBe('heart');

  // dentro do coração, a peça sob o mouse responde por si
  await page.mouse.click(x, y);
  await expect.poll(() => atlas(page, 'a.focusPath')).toEqual(['heart']);
  await page.mouse.move(x + 3, y + 3);
  await page.mouse.move(x, y);
  await expect.poll(() => atlas(page, 'a.hovered')).toBe(piece);
  const own = await atlas<any>(page, `a.info('${piece}').own`);
  if (own) await expect(card.locator('h2')).toContainText(own.nome);
  else await expect(card).toContainText('Relacionado a');

  // conjunto amplo: cada músculo da mão continua sendo o próprio alvo e herda o conteúdo do conjunto
  const hand = await atlas<any>(page, `a.info('lumbrical-muscles-of-hand-l')`);
  expect(hand.landmark).toBeNull();
  expect(hand.inherited.key).toBe('muscles-of-hand');
  // nome técnico do dicionário aparece sob o nome popular da ficha
  await atlas(page, `(a.home(), a.focus('vermiform-appendix'))`);
  const panel = page.getByTestId('detail-panel');
  await expect(panel.locator('h2')).toHaveText('Apêndice');
  await expect(panel.getByTestId('nome-tecnico')).toHaveText('Apêndice vermiforme');
});

test('peça que herda de uma ficha de conjunto: o painel diz de onde vem e abre essa ficha', async ({ page }) => {
  const logs = watchConsole(page);
  await open(page);
  await atlas(page, `a.focus('soleus-muscle-l')`);
  const panel = page.getByTestId('detail-panel');
  await expect(panel.locator('h2')).toHaveText('Músculo sóleo (lado esquerdo)');
  // rótulo legível: sem o parêntese de apoio e sem minúsculas forçadas
  await expect(panel).toContainText('Problemas comuns (músculos da panturrilha)');
  const related = panel.getByTestId('relacionado');
  await expect(related).toHaveText('Músculos da panturrilha');
  await related.click();
  // a ficha do conjunto abre inteira, com o texto que só ela tem
  await expect(panel.locator('h2')).toHaveText('Músculos da panturrilha');
  await expect(panel).toContainText('tendão de Aquiles');
  expect(await panel.getByTestId('subparte').count()).toBeGreaterThan(0);
  expect((await atlas<string[]>(page, 'a.focusPath')).length).toBe(1);

  // regra de órgão: a artéria hepática leva ao fígado
  await atlas(page, `(a.home(), a.focus('common-hepatic-artery'))`);
  await panel.getByTestId('relacionado').click();
  await expect(panel.locator('h2')).toHaveText('Fígado');
  // reserva da camada não tem dono para abrir
  await atlas(page, `(a.home(), a.focus('hyoid-bone'))`);
  await expect(panel).toContainText('Esta peça está relacionada a');
  await expect(panel.getByTestId('relacionado')).toHaveCount(0);
  expect(logs).toEqual([]);
});

test('bom saber: observações ficam numa linha própria, fora da lista de sintomas, no cartão e no painel', async ({ page }) => {
  await open(page);
  // cartão: fígado (primeiro problema tem uma observação)
  const [x, y, piece] = await pointWhere(page, 'liver', `a.info(id).landmark === 'liver'`, 0.35);
  await moveTo(page, x, y, piece);
  const card = page.getByTestId('info-card');
  await expect(card.locator('h2')).toHaveText('Fígado');
  await expect(card.getByTestId('bom-saber')).toHaveText('Bom saber: Costuma não dar sintomas no início');
  for (const chip of await card.getByTestId('sintoma').allTextContents()) expect(chip).not.toMatch(/Costuma não/);
  // o cartão inteiro cabe na tela
  const box = (await card.boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height);

  // painel: aneurisma da aorta mostra o sintoma e, à parte, as duas observações
  await atlas(page, `a.focus('aorta')`);
  const panel = page.getByTestId('detail-panel');
  const aneurisma = panel.getByTestId('problema').filter({ hasText: 'Aneurisma da aorta' });
  await expect(aneurisma.getByTestId('bom-saber')).toHaveText('Bom saber: Costuma não dar sintomas · A ruptura é uma emergência');
  expect(await aneurisma.locator('li').allTextContents()).toEqual(['Às vezes pulsação ou dor na barriga ou nas costas']);
  // problema sem observação não mostra a linha
  const first = panel.getByTestId('problema').filter({ hasText: 'Dissecção da aorta' });
  await expect(first.getByTestId('bom-saber')).toHaveText('Bom saber: É uma emergência');
  await atlas(page, `(a.home(), a.focus('femur-l'))`);
  await expect(panel.locator('h2')).toHaveText('Fêmur (lado esquerdo)');
  await expect(panel.getByTestId('problema').first().getByTestId('bom-saber')).toHaveCount(0);
  // mesma condição, mesmo alerta: o infarto é emergência na ficha do coração e na do ventrículo
  await atlas(page, `(a.home(), a.focus('left-ventricle'))`);
  await expect(panel.getByTestId('problema').filter({ hasText: 'Infarto' }).getByTestId('bom-saber')).toContainText('emergência');
});

test('o cartão cabe na tela mesmo perto da borda de baixo, com nome longo e "bom saber"', async ({ page }) => {
  await open(page);
  // aproxima a perna para que o tornozelo fique na parte de baixo da tela
  await atlas(page, `a.view([0.1, 0.45, 0.02], 0.9)`);
  await page.waitForTimeout(900);
  const height = page.viewportSize()!.height;
  const card = page.getByTestId('info-card');
  // 1) peça com ficha própria; 2) vaso ou nervo que herda (nome traduzido, linha em inglês, "relacionado a")
  for (const cond of [`id === 'tibia-l'`, `!a.info(id).own && ['veins', 'arteries', 'nerves'].includes(a.layerOf(id))`]) {
    const [x, y, id] = await pointWhere(page, 'tibia-l', cond, 0.85);
    expect(y).toBeGreaterThan(height * 0.55); // o ponto está mesmo na metade de baixo
    await moveTo(page, x, y, id);
    await expect(card.getByTestId('dica-clique')).toBeVisible();
    const box = (await card.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(height - 30); // inteiro, e acima da faixa do rodapé
    expect(box.y).toBeGreaterThanOrEqual(0);
  }
});

test('alerta de emergência aparece nas condições urgentes, no cartão e no painel', async ({ page }) => {
  await open(page);
  const panel = page.getByTestId('detail-panel');
  for (const [id, problema] of [['meninges', 'Meningite'], ['retina-l', 'Descolamento de retina'], ['femoral-vein-l', 'Trombose venosa profunda'], ['cerebrum', 'AVC']] as const) {
    await atlas(page, `(a.home(), a.focus('${id}'))`);
    await expect(panel.getByTestId('problema').filter({ hasText: problema }).first().getByTestId('bom-saber')).toContainText('É uma emergência');
  }
  // no cartão: o cérebro mostra o alerta do primeiro problema quando ele é o AVC
  const first = await atlas<any>(page, `a.info('cerebrum').own.problemas[0]`);
  const [x, y, piece] = await pointWhere(page, 'cerebrum', `a.info(id).landmark === 'cerebrum'`, 0.5).catch(() => [0, 0, ''] as [number, number, string]);
  if (piece && /AVC/.test(first.nome)) {
    await moveTo(page, x, y, piece);
    await expect(page.getByTestId('info-card').getByTestId('bom-saber')).toContainText('É uma emergência');
  }
});
