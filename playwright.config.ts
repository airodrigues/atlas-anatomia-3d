import { defineConfig } from '@playwright/test';

// O Chromium do Playwright não tem WebGPU (falta dxcompiler.dll): usamos o Edge instalado.
const gpuArgs = ['--enable-unsafe-webgpu', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'];

// A área de trabalho da abertura usa outra porta (ATLAS_PORT=5175), para não disputar o servidor com a pasta principal.
const porta = process.env.ATLAS_PORT ?? '5173';
const origem = `http://localhost:${porta}`;

export default defineConfig({
  timeout: 90_000,
  workers: 1,
  use: {
    baseURL: origem,
    viewport: { width: 1600, height: 900 },
    channel: 'msedge',
    actionTimeout: 10_000,
    // os testes começam com o aviso geral já lido, a abertura desligada e o tema claro (o padrão de quem chega é o escuro); tests/e2e/aviso.spec.ts e intro-atlas.spec.ts simulam a primeira visita
    storageState: { cookies: [], origins: [{ origin: origem, localStorage: [{ name: 'atlas.aviso', value: '1' }, { name: 'atlas.abertura', value: 'desligada' }, { name: 'atlas.tema', value: 'claro' }] }] },
  },
  webServer: { command: `npx vite --port ${porta} --strictPort`, url: origem, reuseExistingServer: true, timeout: 60_000 },
  projects: [
    { name: 'e2e', testDir: 'tests/e2e', use: { launchOptions: { args: gpuArgs } } },
    { name: 'perf', testDir: 'perf', use: { viewport: { width: 2560, height: 1440 }, launchOptions: { args: gpuArgs } } }, // o giro sincroniza com a GPU por conta própria; vsync normal mantém a detecção realista
  ],
});
