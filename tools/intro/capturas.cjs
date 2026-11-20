// Gera uma tira de capturas da abertura (Edge, WebGPU) para conferir o visual de cada ato.
// Uso: node tools/intro/capturas.cjs <saida.png> <t1> <t2> ...   (servidor no ar na porta 5173, ou na de ATLAS_PORT)
//   variáveis: URL_BASE (padrão: /src/intro/dev/ no servidor do atlas) · CONSULTA (ex.: "webgl")
const { chromium } = require('@playwright/test');
const ORIGEM = `http://localhost:${process.env.ATLAS_PORT ?? 5173}`;

(async () => {
  const [out, ...tempos] = process.argv.slice(2);
  const base = process.env.URL_BASE ?? `${ORIGEM}/src/intro/dev/`;
  const browser = await chromium.launch({ channel: 'msedge', args: ['--enable-unsafe-webgpu', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  const erros = [];
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
  page.on('pageerror', (e) => erros.push(e.message));
  await page.goto(`${base}?pausa${process.env.CONSULTA ? '&' + process.env.CONSULTA : ''}`);
  await page.waitForFunction(() => window.__intro && window.__intro.ready, null, { timeout: 60000 });
  const quadros = [];
  for (const t of tempos.map(Number)) {
    await page.evaluate((x) => window.__intro.seek(x), t);
    await page.waitForTimeout(150);
    quadros.push({ t, png: (await page.screenshot()).toString('base64') });
  }
  // monta a tira: 4 por linha, cada quadro com o instante escrito no canto
  const cols = Math.min(4, quadros.length);
  const rows = Math.ceil(quadros.length / cols);
  const tira = await browser.newPage({ viewport: { width: cols * 480, height: rows * 270 } });
  const html = quadros
    .map((q) => `<div style="position:relative"><img src="data:image/png;base64,${q.png}" style="width:480px;height:270px;display:block"><span style="position:absolute;left:6px;top:4px;font:12px system-ui;color:#fff;opacity:.8">${q.t} s</span></div>`)
    .join('');
  await tira.setContent(`<body style="margin:0;background:#000;display:grid;grid-template-columns:repeat(${cols},480px)">${html}</body>`);
  await tira.screenshot({ path: out });
  await browser.close();
  if (erros.length) console.log('erros no console:\n' + erros.slice(0, 8).join('\n'));
  console.log('gravou ' + out);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
