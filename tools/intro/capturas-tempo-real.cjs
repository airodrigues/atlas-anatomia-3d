// Captura a abertura completa TOCANDO (sem seek), nos instantes de relógio pedidos, contados a partir do fim da pré-tela.
// Uso: node tools/intro/capturas-tempo-real.cjs <saida.png> <t1> <t2> ...   (servidor no ar na porta 5173, ou na de ATLAS_PORT)
const { chromium } = require('@playwright/test');
const ORIGEM = `http://localhost:${process.env.ATLAS_PORT ?? 5173}`;
(async () => {
  const [out, ...tempos] = process.argv.slice(2);
  const browser = await chromium.launch({ channel: 'msedge', args: ['--enable-unsafe-webgpu', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await page.goto(process.env.URL_FLUXO ?? `${ORIGEM}/src/intro/dev/?modo=completa&atlas=600`);
  await page.waitForFunction(() => window.__intro && window.__intro.state() !== 'pre-tela', null, { timeout: 60000 });
  const quadros = [];
  for (const alvo of tempos.map(Number).sort((a, b) => a - b)) {
    // espera o relógio da própria abertura chegar ao instante pedido
    await page.waitForFunction((x) => window.__intro.info().t >= x || window.__intro.state() === 'fim', alvo, { timeout: 120000, polling: 16 });
    const i = await page.evaluate(() => ({ t: window.__intro.info().t, e: window.__intro.state() }));
    quadros.push({ nome: `${alvo} s (relógio ${i.t} · ${i.e})`, png: (await page.screenshot()).toString('base64') });
  }
  await page.waitForFunction(() => window.__intro.state() === 'fim', null, { timeout: 60000 });
  quadros.push({ nome: 'fim', png: (await page.screenshot()).toString('base64') });
  const tira = await browser.newPage({ viewport: { width: 4 * 480, height: Math.ceil(quadros.length / 4) * 270 } });
  await tira.setContent(`<body style="margin:0;background:#000;display:grid;grid-template-columns:repeat(4,480px)">${quadros.map((q) => `<div style="position:relative"><img src="data:image/png;base64,${q.png}" style="width:480px;height:270px;display:block"><span style="position:absolute;left:6px;top:4px;font:12px system-ui;color:#f66">${q.nome}</span></div>`).join('')}</body>`);
  await tira.screenshot({ path: out });
  await browser.close();
  console.log('gravou ' + out);
})().catch((e) => { console.error(e); process.exit(1); });
