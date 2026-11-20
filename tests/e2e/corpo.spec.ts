import { test, expect, type Page } from '@playwright/test';
import { atlas, ready, watchConsole } from './helpers';

const MALE = ['prostate', 'testis-l', 'glans-penis', 'urethra', 'urogenital-region-l', 'left-testicular-artery', 'deep-dorsal-vein-of-penis'];
const FEMALE = ['body-of-uterus', 'ovary-l', 'ampulla-of-uterine-tube-r', 'breast-l', 'nipple-r', 'lobes-of-mammary-gland-l', 'female-urethra', 'female-urogenital-region-l'];
const onScreen = (page: Page, ids: string[]) => atlas<string[]>(page, `${JSON.stringify(ids)}.filter((id) => a.piecesOf(id).length > 0)`);
const femaleRequests = (page: Page): string[] => {
  const urls: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('-female.')) urls.push(r.url());
  });
  return urls;
};

test('corpo masculino é o padrão e não baixa nada do feminino', async ({ page }) => {
  const logs = watchConsole(page);
  const requested = femaleRequests(page);
  await page.goto('/');
  await ready(page);
  expect(await atlas(page, 'a.body')).toBe('m');
  await expect(page.getByTestId('corpo-m')).toBeChecked();
  await expect(page.getByTestId('nota-feminino')).toHaveCount(0);
  expect(await onScreen(page, MALE)).toEqual(MALE);
  expect(await onScreen(page, FEMALE)).toEqual([]);
  expect(requested).toEqual([]);
  expect(logs).toEqual([]);
});

test('escolher Feminino: entram os órgãos femininos, somem os masculinos e a nota explica os limites', async ({ page }) => {
  const logs = watchConsole(page);
  const requested = femaleRequests(page);
  await page.goto('/');
  await ready(page);
  await page.getByTestId('corpo-f').check();
  await expect.poll(() => atlas(page, 'a.body')).toBe('f');
  await ready(page);
  expect(requested.map((u) => u.split('/').pop()).sort()).toEqual(['organs-female.lod0.glb', 'skin-female.lod0.glb']);
  expect(await onScreen(page, FEMALE)).toEqual(FEMALE);
  expect(await onScreen(page, MALE)).toEqual([]);
  const nota = page.getByTestId('nota-feminino');
  await expect(nota).toBeVisible();
  await expect(nota).toContainText('aproximad');
  await expect(nota).toContainText('vulva');

  // onde ficava a próstata e o pênis, o mouse não pega mais peça masculina
  await atlas(page, `a.setLayer('skin', false)`);
  for (const id of ['prostate', 'glans-penis', 'testis-l']) {
    const [x, y] = await atlas<[number, number]>(page, `a.screenOf('${id}', 0.5)`);
    const picked = await atlas<string | null>(page, `a.pickAt(${x}, ${y})`);
    expect(MALE, `em ${id} pegou ${picked}`).not.toContain(picked);
  }
  // as subpartes dos sistemas seguem o corpo: sai o masculino, entra o feminino
  await atlas(page, `a.focus('genital-systems')`);
  await expect(page.getByTestId('detail-panel')).toContainText('Sistema genital feminino');
  await expect(page.getByTestId('detail-panel')).not.toContainText('Sistema genital masculino');
  await atlas(page, `a.focus('urinary-system')`);
  // a uretra da lista é a feminina (a masculina não existe neste corpo)
  await page.getByTestId('detail-panel').getByRole('button', { name: 'Uretra', exact: true }).click();
  expect(await atlas(page, 'a.focusPath')).toEqual(['urinary-system', 'female-urethra']);
  expect(logs).toEqual([]);
});

test('dentro de uma parte funda, o que está na frente dela some: dá para ver e apontar o útero', async ({ page }) => {
  await page.goto('/?corpo=feminino');
  await ready(page);
  const UTERUS = ['fundus-of-uterus', 'body-of-uterus', 'isthmus-of-uterus', 'cervix-of-uterus'];
  const at = async (id: string) => {
    const [x, y] = await atlas<[number, number]>(page, `a.screenOf('${id}', 0.5)`);
    return { x, y, picked: await atlas<string | null>(page, `a.pickAt(${x}, ${y})`) };
  };
  // de frente, sem foco, o útero está atrás do intestino e da bexiga
  expect(UTERUS).not.toContain((await at('body-of-uterus')).picked);
  await atlas(page, `a.focus('uterus')`);
  await page.waitForTimeout(900);
  const inFocus = await at('body-of-uterus');
  expect(UTERUS).toContain(inFocus.picked);
  // e a ficha do útero está aberta, com o que é próprio dele
  const panel = page.getByTestId('detail-panel');
  await expect(panel).toContainText('Útero');
  await expect(panel).toContainText('Endometriose');
  await expect(panel).toContainText('Colo do útero');
  // passar o mouse numa parte mostra o cartão dela
  await page.mouse.move(inFocus.x - 3, inFocus.y);
  await page.mouse.move(inFocus.x, inFocus.y);
  await expect(page.getByTestId('info-card')).toBeVisible();
  // ao sair, tudo volta a aparecer
  await atlas(page, 'a.home()');
  await page.waitForTimeout(900);
  expect(UTERUS).not.toContain((await at('body-of-uterus')).picked);
});

test('fichas do corpo feminino: mama pelo mouse, emergências marcadas', async ({ page }) => {
  await page.goto('/?corpo=feminino');
  await ready(page);
  await page.getByText('Pele opaca').click();
  const [x, y] = await atlas<[number, number]>(page, `a.screenOf('nipple-l', 0.5)`);
  await page.mouse.move(x - 3, y);
  await page.mouse.move(x, y);
  await expect.poll(() => atlas(page, 'a.hovered')).toBe('breast-l'); // a parte reconhecível é a mama inteira
  await expect(page.getByTestId('info-card')).toContainText('Mama');
  await page.mouse.click(x, y);
  const panel = page.getByTestId('detail-panel');
  await expect(panel).toContainText('Câncer de mama');
  await expect(panel).toContainText('Homens também podem ter');
  await atlas(page, `a.focus('uterine-tube-l')`);
  await expect(panel).toContainText('Gravidez ectópica');
  await expect(panel).toContainText('É uma emergência');
  await atlas(page, `a.focus('ovary-r')`);
  await expect(panel).toContainText('Torção do ovário');
});

test('entrar numa parte e voltar não traz de volta as peças do outro corpo', async ({ page }) => {
  await page.goto('/?corpo=feminino');
  await ready(page);
  expect(await atlas(page, 'a.body')).toBe('f');
  await atlas(page, `a.setLayer('skin', false)`);
  await atlas(page, `a.focus('liver')`); // o fígado some enquanto os segmentos aparecem: o foco esconde e reexibe peças
  await atlas(page, `a.focus('urinary-system')`);
  await atlas(page, 'a.home()');
  await page.waitForTimeout(900);
  expect(await onScreen(page, MALE)).toEqual([]);
  const [x, y] = await atlas<[number, number]>(page, `a.screenOf('glans-penis', 0.5)`);
  expect(MALE).not.toContain(await atlas<string | null>(page, `a.pickAt(${x}, ${y})`));

  // de volta ao masculino: as femininas somem (mesmo já carregadas) e as masculinas voltam
  await page.getByTestId('corpo-m').check();
  await expect.poll(() => atlas(page, 'a.body')).toBe('m');
  expect(await onScreen(page, FEMALE)).toEqual([]);
  expect(await onScreen(page, MALE.filter((id) => id !== 'urogenital-region-l'))).toEqual(MALE.filter((id) => id !== 'urogenital-region-l')); // a pele está desligada
  const [ux, uy] = await atlas<[number, number]>(page, `a.screenOf('body-of-uterus', 0.5)`);
  expect(FEMALE).not.toContain(await atlas<string | null>(page, `a.pickAt(${ux}, ${uy})`));
});

test('quem está dentro de uma parte que não existe no outro corpo volta ao corpo inteiro', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  await atlas(page, `a.focus('prostate')`);
  expect(await atlas(page, 'a.focusPath')).toEqual(['prostate']);
  await page.getByTestId('corpo-f').check();
  await expect.poll(() => atlas(page, 'a.focusPath')).toEqual([]);
  // uma parte que existe nos dois continua em foco
  await ready(page);
  await atlas(page, `a.focus('heart')`);
  await page.getByTestId('corpo-m').check();
  await expect.poll(() => atlas(page, 'a.body')).toBe('m');
  expect(await atlas(page, 'a.focusPath')).toEqual(['heart']);
});

test('a escolha é lembrada, o endereço ganha da lembrança, e o seletor cabe no painel', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/');
  await ready(page);
  await page.getByTestId('corpo-f').check();
  await expect.poll(() => atlas(page, 'a.body')).toBe('f');
  await page.reload();
  await ready(page);
  expect(await atlas(page, 'a.body')).toBe('f');
  await expect(page.getByTestId('corpo-f')).toBeChecked();
  const panel = (await page.locator('aside.panel').boundingBox())!;
  expect(panel.y + panel.height).toBeLessThanOrEqual(768 - 28); // acima do rodapé, com a nota aberta
  expect(panel.width).toBeLessThanOrEqual(320);

  await page.goto('/?corpo=masculino');
  await ready(page);
  expect(await atlas(page, 'a.body')).toBe('m');
  await expect(page.getByTestId('corpo-m')).toBeChecked();
});

test('de uma parte dá para subir ao sistema a que ela pertence', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  await atlas(page, `a.focus('urinary-bladder')`);
  const up = page.getByTestId('nivel-acima');
  await expect(up).toContainText('Faz parte de');
  await up.getByRole('button', { name: 'Sistema urinário' }).click();
  expect(await atlas(page, 'a.focusPath')).toEqual(['urinary-system']);
  await expect(page.getByTestId('detail-panel').getByRole('button', { name: 'Uretra', exact: true })).toBeVisible();
  // quem não tem nada acima não mostra a linha
  await expect(page.getByTestId('nivel-acima')).toHaveCount(0);
  // num vaso, o que está acima é o tronco de onde ele sai, não um "todo" de que faz parte
  await atlas(page, `a.focus('left-testicular-artery')`);
  await expect(page.getByTestId('nivel-acima')).toContainText('Ligado a');
  // no corpo feminino, o caminho não passa por grupos que só existem no masculino
  await page.getByTestId('corpo-f').check();
  await ready(page);
  await atlas(page, `a.focus('body-of-uterus')`);
  await page.getByTestId('nivel-acima').getByRole('button').click();
  expect(await atlas(page, 'a.focusPath')).toEqual(['uterus']);
  await page.getByTestId('nivel-acima').getByRole('button', { name: 'Sistema genital feminino' }).click();
  expect(await atlas(page, 'a.focusPath')).toEqual(['female-genital-system']);
});

test('no corpo feminino, um botão leva direto aos órgãos que ficam escondidos atrás do intestino', async ({ page }) => {
  await page.goto('/?corpo=feminino');
  await ready(page);
  await page.getByTestId('ver-orgaos-femininos').click();
  expect(await atlas(page, 'a.focusPath')).toEqual(['female-genital-system']);
  const panel = page.getByTestId('detail-panel');
  await expect(panel.getByRole('button', { name: 'Útero', exact: true })).toBeVisible();
  // com a janela de corte aberta, o mouse alcança o útero
  await page.waitForTimeout(900);
  const [x, y] = await atlas<[number, number]>(page, `a.screenOf('body-of-uterus', 0.5)`);
  expect(['fundus-of-uterus', 'body-of-uterus', 'isthmus-of-uterus', 'cervix-of-uterus']).toContain(await atlas<string | null>(page, `a.pickAt(${x}, ${y})`));
  // no masculino o botão não existe
  await page.getByTestId('corpo-m').check();
  await expect(page.getByTestId('ver-orgaos-femininos')).toHaveCount(0);
});
