// Captura a entrega da abertura para o atlas de verdade: a figura humana, o clarão e o atlas aparecendo.
// Uso: node tools/intro/capturas-entrega.cjs <saida.png> [consulta]   (servidor do atlas no ar na porta 5173, ou na de ATLAS_PORT)
//   consulta: parâmetros do endereço, ex.: "tema=escuro" ou "corpo=feminino"
const { chromium } = require('@playwright/test');
const ORIGEM = `http://localhost:${process.env.ATLAS_PORT ?? 5173}`;
(async () => {
  const [out, consulta = ''] = process.argv.slice(2);
  const browser = await chromium.launch({ channel: 'msedge', args: ['--enable-unsafe-webgpu', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] });
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  const page = await ctx.newPage();
  await page.addInitScript(() => localStorage.setItem('atlas.aviso', '1'));
  const erros = [];
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
  page.on('pageerror', (e) => erros.push(e.message));
  const t0 = Date.now();
  await page.goto(`${ORIGEM}/?abertura${consulta ? '&' + consulta : ''}`);
  await page.waitForFunction(() => window.__intro && window.__intro.state() === 'tocando', null, { timeout: 120000 });
  const preTela = Date.now() - t0;
  // salta para pouco antes do fim e deixa tocar
  await page.evaluate(() => window.__intro.seek(66.6).then(() => window.__intro.play()));
  const quadros = [];
  const ini = Date.now();
  for (let i = 0; i < 16; i++) {
    const estado = await page.evaluate(() => (window.__intro ? `${window.__intro.info().t} s · ${window.__intro.state()}` : 'atlas'));
    quadros.push({ nome: `+${((Date.now() - ini) / 1000).toFixed(1)} s · ${estado}`, png: (await page.screenshot()).toString('base64') });
    await page.waitForTimeout(280);
  }
  const tira = await browser.newPage({ viewport: { width: 4 * 480, height: 4 * 270 } });
  await tira.setContent(`<body style="margin:0;background:#000;display:grid;grid-template-columns:repeat(4,480px)">${quadros.map((q) => `<div style="position:relative"><img src="data:image/png;base64,${q.png}" style="width:480px;height:270px;display:block"><span style="position:absolute;left:6px;top:4px;font:12px system-ui;color:#f44;background:#0008">${q.nome}</span></div>`).join('')}</body>`);
  await tira.screenshot({ path: out });
  await browser.close();
  console.log(`pré-tela: ${preTela} ms`);
  if (erros.length) console.log('erros no console:\n' + erros.slice(0, 8).join('\n'));
  console.log('gravou ' + out);
})().catch((e) => { console.error(e); process.exit(1); });
