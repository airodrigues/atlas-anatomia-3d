// Mede a abertura dentro do atlas de verdade: tempo de pré-tela, fluidez por ato e travadas na entrega.
// Uso: node tools/intro/medir-atlas.cjs [largura] [altura] [modo]   (servidor do atlas no ar na porta 5173, ou na de ATLAS_PORT)
//   modo: completa (padrão) ou curta. O cache do navegador começa vazio (perfil novo a cada execução).
const { chromium } = require('@playwright/test');
const ORIGEM = `http://localhost:${process.env.ATLAS_PORT ?? 5173}`;

(async () => {
  const [w = '2560', h = '1440', modo = 'completa'] = process.argv.slice(2);
  const browser = await chromium.launch({ channel: 'msedge', args: ['--enable-unsafe-webgpu', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] });
  const page = await browser.newPage({ viewport: { width: +w, height: +h } });
  await page.addInitScript((m) => {
    localStorage.setItem('atlas.aviso', '1');
    if (m === 'curta') localStorage.setItem('atlas.abertura', 'vista');
    else localStorage.removeItem('atlas.abertura');
    // registra todo intervalo entre quadros da página (inclui a entrega, quando a abertura já saiu)
    window.__quadros = [];
    let ant = performance.now();
    let viu = false; // a abertura já apareceu? antes disso a página ainda está subindo
    const passo = (agora) => {
      if (window.__intro) viu = true;
      const gap = agora - ant;
      window.__quadros.push([gap > 30 && window.__intro ? window.__intro.info().t : -1, gap, window.__intro ? window.__intro.state() : viu ? 'atlas' : 'inicio']);
      ant = agora;
      requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  }, modo);
  const t0 = Date.now();
  await page.goto(`${ORIGEM}/`);
  await page.waitForFunction(() => window.__intro && window.__intro.state() !== 'pre-tela', null, { timeout: 120000 });
  const preTela = Date.now() - t0;
  const porAto = new Map();
  for (;;) {
    await page.waitForTimeout(500);
    const i = await page.evaluate(() => (window.__intro ? { ...window.__intro.info(), e: window.__intro.state() } : null));
    if (!i || i.e === 'fim') break;
    if (i.t < 1.5 && modo !== 'curta') continue; // a janela ainda guarda quadros da partida
    const a = porAto.get(i.act) ?? { medias: [], piores: [], count: i.count };
    a.medias.push(i.avgMs);
    a.piores.push(i.worstMs);
    a.count = i.count;
    porAto.set(i.act, a);
  }
  await page.waitForTimeout(2500); // o atlas já sozinho na tela
  const q = await page.evaluate(() => window.__quadros);
  const fim = await page.evaluate(() => ({ rendering: window.__atlas.rendering, stats: window.__atlas.stats() }));
  await browser.close();

  console.log(`${w} × ${h} · ${modo} · pré-tela ${(preTela / 1000).toFixed(1)} s`);
  for (const [ato, a] of porAto) console.log(`  ${ato.padEnd(10)} média ${Math.min(...a.medias).toFixed(1)}–${Math.max(...a.medias).toFixed(1)} ms · pior quadro ${Math.max(...a.piores)} ms · ${a.count / 1000} mil partículas`);
  // fluidez depois da pré-tela: fração de quadros até 16,7 ms e o pior, por fase
  const fases = {};
  for (const [, gap, estado] of q) {
    if (estado === 'pre-tela' || estado === 'inicio') continue;
    const f = (fases[estado] ??= { n: 0, ok: 0, pior: 0 });
    f.n++;
    if (gap <= 16.7) f.ok++;
    if (gap > f.pior) f.pior = gap;
  }
  for (const [estado, f] of Object.entries(fases)) console.log(`  quadros da página em "${estado}": ${f.n} · até 16,7 ms: ${((f.ok / f.n) * 100).toFixed(1)}% · pior ${f.pior.toFixed(0)} ms`);
  const longos = q.filter(([, gap, estado]) => estado !== 'pre-tela' && estado !== 'inicio' && gap > 50).map(([t, gap, estado]) => `${estado} ${gap.toFixed(0)} ms${t >= 0 ? ' (aos ' + t + ' s)' : ''}`);
  console.log(`  quadros acima de 50 ms depois da pré-tela: ${longos.length ? longos.join(' · ') : 'nenhum'}`);
  console.log(`  atlas no fim: desenhando=${fim.rendering} · ${fim.stats.avgMs.toFixed(1)} ms por quadro`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
