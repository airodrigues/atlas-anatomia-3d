// Mede a fluidez da abertura tocando do começo ao fim (Edge, 2560 × 1440) e resume por ato.
// Uso: node tools/intro/medir.cjs   (servidor no ar na porta 5173, ou na de ATLAS_PORT)
//   variáveis: URL_MEDIR (endereço completo, sem "pausa") · CONSULTA (ex.: "webgl")
const { chromium } = require('@playwright/test');
const ORIGEM = `http://localhost:${process.env.ATLAS_PORT ?? 5173}`;

(async () => {
  const url = process.env.URL_MEDIR ?? `${ORIGEM}/src/intro/dev/${process.env.CONSULTA ? '?' + process.env.CONSULTA : ''}`;
  const browser = await chromium.launch({ channel: 'msedge', args: ['--enable-unsafe-webgpu', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] });
  const page = await browser.newPage({ viewport: { width: 2560, height: 1440 } });
  await page.goto(url);
  const alvo = () => page.frames().find((f) => f.url().includes('/src/intro/dev/')) ?? page.mainFrame();
  await alvo().waitForFunction(() => window.__intro && window.__intro.ready, null, { timeout: 90000 });
  // a cada meio segundo guarda o pior quadro e a média da janela; a amostra pertence ao ato que estava na tela
  const porAto = new Map();
  let anterior = -1;
  const inicio = Date.now();
  while (Date.now() - inicio < 80000) {
    await page.waitForTimeout(500);
    const i = await alvo().evaluate(() => window.__intro.info());
    if (i.t < anterior) break; // deu a volta: a sequência terminou
    anterior = i.t;
    if (i.t < 1.5) continue; // a janela ainda guarda quadros da partida
    const a = porAto.get(i.act) ?? { medias: [], piores: [], count: i.count };
    a.medias.push(i.avgMs);
    a.piores.push(i.worstMs);
    a.count = i.count;
    porAto.set(i.act, a);
  }
  await browser.close();
  for (const [ato, a] of porAto) console.log(`${ato.padEnd(10)} média ${Math.min(...a.medias).toFixed(1)}–${Math.max(...a.medias).toFixed(1)} ms · pior quadro ${Math.max(...a.piores)} ms · ${a.count / 1000} mil partículas`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
