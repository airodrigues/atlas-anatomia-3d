// Captura o fluxo da versão curta em tempo real: pré-tela, figura se formando, clarão e entrega.
// Uso: node tools/intro/capturas-fluxo.cjs <saida.png>   (servidor no ar na porta 5173, ou na de ATLAS_PORT)
const { chromium } = require('@playwright/test');
const ORIGEM = `http://localhost:${process.env.ATLAS_PORT ?? 5173}`;
(async () => {
  const out = process.argv[2];
  const browser = await chromium.launch({ channel: 'msedge', args: ['--enable-unsafe-webgpu', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await page.goto(process.env.URL_FLUXO ?? `${ORIGEM}/src/intro/dev/?modo=curta&atlas=1500`);
  const estado = () => page.evaluate(() => (window.__intro ? window.__intro.state() : 'sem-gancho'));
  const quadros = [];
  const foto = async (nome) => quadros.push({ nome, png: (await page.screenshot()).toString('base64') });
  await page.waitForTimeout(700);
  await foto('pré-tela');
  while ((await estado()) === 'pre-tela') await page.waitForTimeout(40);
  await page.waitForTimeout(700);
  await foto('formando');
  await page.waitForTimeout(1300);
  await foto('figura');
  while ((await estado()) !== 'clarao') await page.waitForTimeout(20);
  await page.waitForTimeout(500);
  await foto('clarão 0,5 s');
  await page.waitForTimeout(600);
  await foto('clarão 1,1 s');
  await page.waitForTimeout(700);
  await foto('recuando');
  while ((await estado()) !== 'fim') await page.waitForTimeout(40);
  await page.waitForTimeout(200);
  await foto('entregue');
  const tira = await browser.newPage({ viewport: { width: 4 * 480, height: Math.ceil(quadros.length / 4) * 270 } });
  await tira.setContent(`<body style="margin:0;background:#000;display:grid;grid-template-columns:repeat(4,480px)">${quadros.map((q) => `<div style="position:relative"><img src="data:image/png;base64,${q.png}" style="width:480px;height:270px;display:block"><span style="position:absolute;left:6px;top:4px;font:12px system-ui;color:#f55">${q.nome}</span></div>`).join('')}</body>`);
  await tira.screenshot({ path: out });
  await browser.close();
  console.log('gravou ' + out);
})().catch((e) => { console.error(e); process.exit(1); });
