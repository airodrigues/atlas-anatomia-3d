import { test, expect } from '@playwright/test';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { atlas, ready } from '../tests/e2e/helpers';

const LAYERS = ['skin', 'muscles', 'fasciae', 'membranes', 'skeleton', 'joints', 'organs', 'arteries', 'veins', 'heart', 'brain', 'nerves', 'lymph', 'attachments', 'references'];
const MIN_FPS = 60;
const MAX_REGRESSION = 0.1;

test('benchmark: tudo ligado, giro de 360° e 50 passagens do mouse', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  for (const l of LAYERS) await atlas(page, `a.setLayer('${l}', true)`);
  await atlas(page, 'a.whenIdle()');
  expect(await atlas(page, 'a.backend')).toBe('webgpu');
  expect(await atlas(page, 'a.errors')).toEqual([]);

  const orbit = await atlas<{ avgMs: number; p95Ms: number; fps: number; frames: number }>(page, 'a.bench(240)');

  // 50 passagens do mouse sobre o corpo (músculos desligados para alcançar estruturas internas)
  await atlas(page, `a.setLayer('muscles', false)`);
  const vp = page.viewportSize()!;
  let hits = 0;
  for (let i = 0; i < 50; i++) {
    const x = vp.width * (0.42 + 0.16 * ((i * 0.618) % 1));
    const y = vp.height * (0.08 + 0.84 * ((i * 0.381) % 1));
    await page.mouse.move(x, y);
    await page.waitForTimeout(40);
    if (await atlas(page, 'a.hovered')) hits++;
  }
  const st = await atlas<any>(page, 'a.stats()');

  const result = {
    date: new Date().toISOString(),
    viewport: `${vp.width}×${vp.height}`,
    structures: st.structures,
    triangles: st.triangles,
    drawCalls: st.drawCalls,
    orbitAvgMs: +orbit.avgMs.toFixed(2),
    orbitP95Ms: +orbit.p95Ms.toFixed(2),
    orbitFps: +orbit.fps.toFixed(0),
    pickMs: +st.pickMs.toFixed(2),
    hoverHits: hits,
  };
  writeFileSync('perf/last.json', JSON.stringify(result, null, 1));
  const baseline = existsSync('perf/baseline.json') ? JSON.parse(readFileSync('perf/baseline.json', 'utf8')) : null;
  if (!baseline) writeFileSync('perf/baseline.json', JSON.stringify(result, null, 1));
  writeFileSync(
    'perf/REPORT.md',
    [
      '# Relatório de desempenho',
      '',
      `Gerado por \`npm run bench\` em ${result.date} — Edge, WebGPU, ${result.viewport}, todas as camadas ligadas.`,
      '',
      '| Métrica | Valor | Referência |',
      '|---|---|---|',
      `| Estruturas na tela | ${result.structures} | — |`,
      `| Triângulos por quadro | ${result.triangles.toLocaleString('pt-BR')} | — |`,
      `| Comandos de desenho | ${result.drawCalls} | (orçamento trocado por tempo de quadro) |`,
      `| Quadro médio (giro de 360°, GPU sincronizada) | ${result.orbitAvgMs} ms | ≤ 16,7 ms |`,
      `| Quadro p95 | ${result.orbitP95Ms} ms | ${baseline ? `base ${baseline.orbitP95Ms} ms` : 'primeira execução'} |`,
      `| FPS equivalente | ${result.orbitFps} | ≥ ${MIN_FPS} (meta 120) |`,
      `| Leitura de detecção (média) | ${result.pickMs} ms | < 16 ms |`,
      `| Passagens do mouse que acertaram uma estrutura | ${result.hoverHits}/50 | — |`,
      '',
    ].join('\n'),
  );

  expect(result.orbitFps).toBeGreaterThanOrEqual(MIN_FPS);
  expect(result.pickMs).toBeLessThan(16);
  expect(hits).toBeGreaterThan(20);
  // p95 abaixo de 5 ms oscila demais para comparar em porcentagem: só compara acima disso
  if (baseline && Math.max(result.orbitP95Ms, baseline.orbitP95Ms) > 5) {
    expect(result.orbitP95Ms).toBeLessThanOrEqual(baseline.orbitP95Ms * (1 + MAX_REGRESSION));
  }
});
