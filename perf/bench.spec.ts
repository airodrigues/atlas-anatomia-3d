import { test, expect } from '@playwright/test';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { atlas, ready } from '../tests/e2e/helpers';

const LAYERS = ['skin', 'hair', 'muscles', 'fasciae', 'membranes', 'skeleton', 'joints', 'organs', 'arteries', 'veins', 'heart', 'brain', 'nerves', 'lymph', 'attachments', 'references'];
const MIN_FPS = 60;
const MAX_REGRESSION = 0.1;

const CONFIGS = [
  { key: '1440p', label: '2560×1440, escala 1', viewport: { width: 2560, height: 1440 }, scale: 1 },
  { key: '4k', label: '3840×2160 (1920×1080 em escala 2)', viewport: { width: 1920, height: 1080 }, scale: 2 },
] as const;

interface Result {
  date: string;
  label: string;
  renderSize: [number, number];
  structures: number;
  triangles: number;
  drawCalls: number;
  orbitAvgMs: number;
  orbitP95Ms: number;
  orbitFps: number;
  pickMs: number;
  hoverHits: number;
}

const read = (file: string): Result | null => (existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Result) : null);

function writeReport(): void {
  const lines = ['# Relatório de desempenho', '', 'Gerado por `npm run bench` — Edge, WebGPU, todas as camadas ligadas, com contorno + bloom + FXAA.', ''];
  for (const c of CONFIGS) {
    const r = read(`perf/last-${c.key}.json`);
    const base = read(`perf/baseline-${c.key}.json`);
    if (!r || !r.renderSize) continue; // resultado ausente ou de um formato antigo
    lines.push(
      `## ${r.label}`,
      '',
      `Medido em ${r.date}.`,
      '',
      '| Métrica | Valor | Referência |',
      '|---|---|---|',
      `| Resolução real de renderização | ${r.renderSize[0]}×${r.renderSize[1]} (${((r.renderSize[0] * r.renderSize[1]) / 1e6).toFixed(1)} MP) | teto de 9 MP |`,
      `| Estruturas na tela | ${r.structures} | — |`,
      `| Triângulos por quadro | ${r.triangles.toLocaleString('pt-BR')} | — |`,
      `| Comandos de desenho | ${r.drawCalls} | (orçamento trocado por tempo de quadro) |`,
      `| Quadro médio (giro de 360°, GPU sincronizada) | ${r.orbitAvgMs} ms | ≤ 16,7 ms |`,
      `| Quadro p95 | ${r.orbitP95Ms} ms | ${base ? `base ${base.orbitP95Ms} ms` : 'primeira execução'} |`,
      `| FPS equivalente | ${r.orbitFps} | ≥ ${MIN_FPS} (meta 120) |`,
      `| Leitura de detecção (média) | ${r.pickMs} ms | < 16 ms |`,
      `| Passagens do mouse que acertaram uma estrutura | ${r.hoverHits}/50 | — |`,
      '',
    );
  }
  writeFileSync('perf/REPORT.md', lines.join('\n'));
}

for (const cfg of CONFIGS) {
  test.describe(cfg.key, () => {
    test.use({ viewport: cfg.viewport, deviceScaleFactor: cfg.scale });

    test(`benchmark ${cfg.key}: tudo ligado, giro de 360° e 50 passagens do mouse`, async ({ page }) => {
      await page.goto('/');
      await ready(page);
      for (const l of LAYERS) await atlas(page, `a.setLayer('${l}', true)`);
      await atlas(page, 'a.whenIdle()');
      expect(await atlas(page, 'a.backend')).toBe('webgpu');
      expect(await atlas(page, 'a.errors')).toEqual([]);
      expect(await page.evaluate(() => window.devicePixelRatio)).toBe(cfg.scale);

      const orbit = await atlas<{ avgMs: number; p95Ms: number; fps: number }>(page, 'a.bench(240)');
      await page.waitForTimeout(300);
      const full = await atlas<any>(page, 'a.stats()'); // com tudo ligado, antes de desligar os músculos

      // 50 passagens do mouse sobre o corpo (músculos desligados para alcançar estruturas internas)
      await atlas(page, `a.setLayer('muscles', false)`);
      const vp = page.viewportSize()!;
      let hits = 0;
      for (let i = 0; i < 50; i++) {
        await page.mouse.move(vp.width * (0.42 + 0.16 * ((i * 0.618) % 1)), vp.height * (0.08 + 0.84 * ((i * 0.381) % 1)));
        await page.waitForTimeout(40);
        if (await atlas(page, 'a.hovered')) hits++;
      }
      const st = await atlas<any>(page, 'a.stats()');

      const result: Result = {
        date: new Date().toISOString(),
        label: cfg.label,
        renderSize: full.renderSize,
        structures: full.structures,
        triangles: full.triangles,
        drawCalls: full.drawCalls,
        orbitAvgMs: +orbit.avgMs.toFixed(2),
        orbitP95Ms: +orbit.p95Ms.toFixed(2),
        orbitFps: +orbit.fps.toFixed(0),
        pickMs: +st.pickMs.toFixed(2),
        hoverHits: hits,
      };
      const baselineFile = `perf/baseline-${cfg.key}.json`;
      const baseline = read(baselineFile);
      writeFileSync(`perf/last-${cfg.key}.json`, JSON.stringify(result, null, 1));
      if (!baseline) writeFileSync(baselineFile, JSON.stringify(result, null, 1));
      writeReport();

      expect(result.orbitFps).toBeGreaterThanOrEqual(MIN_FPS);
      expect(result.pickMs).toBeLessThan(16);
      expect(hits).toBeGreaterThan(20);
      // p95 abaixo de 5 ms oscila demais para comparar em porcentagem: só compara acima disso
      if (baseline && Math.max(result.orbitP95Ms, baseline.orbitP95Ms) > 5) {
        expect(result.orbitP95Ms).toBeLessThanOrEqual(baseline.orbitP95Ms * (1 + MAX_REGRESSION));
      }
    });
  });
}
