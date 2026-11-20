// Grava um vídeo da abertura completa, do começo ao fim (1280 × 720).
// Uso: node tools/intro/gravar.cjs <saida.webm>   (servidor no ar na porta 5173, ou na de ATLAS_PORT)
const { chromium } = require('@playwright/test');
const ORIGEM = `http://localhost:${process.env.ATLAS_PORT ?? 5173}`;
const fs = require('fs');
(async () => {
  const out = process.argv[2];
  const dir = out + '.tmp';
  fs.rmSync(dir, { recursive: true, force: true });
  const browser = await chromium.launch({ channel: 'msedge', args: ['--enable-unsafe-webgpu', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir, size: { width: 1280, height: 720 } } });
  const page = await ctx.newPage();
  await page.goto(process.env.URL_GRAVAR ?? `${ORIGEM}/src/intro/dev/?modo=completa&atlas=1200`);
  await page.waitForFunction(() => window.__intro && window.__intro.state() === 'fim', null, { timeout: 120000 });
  await page.waitForTimeout(1500);
  await ctx.close();
  await browser.close();
  fs.renameSync(`${dir}/${fs.readdirSync(dir)[0]}`, out);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('gravou', out, (fs.statSync(out).size / 1e6).toFixed(1), 'MB');
})().catch((e) => { console.error(e); process.exit(1); });
