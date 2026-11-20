import { defineConfig } from '@playwright/test';

// O Chromium do Playwright não tem WebGPU (falta dxcompiler.dll): usamos o Edge instalado.
const gpuArgs = ['--enable-unsafe-webgpu', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'];

export default defineConfig({
  timeout: 90_000,
  workers: 1,
  use: {
    baseURL: 'http://localhost:5173',
    viewport: { width: 1600, height: 900 },
    channel: 'msedge',
    actionTimeout: 10_000,
    // os testes começam com o aviso geral já lido; tests/e2e/aviso.spec.ts simula a primeira visita
    storageState: { cookies: [], origins: [{ origin: 'http://localhost:5173', localStorage: [{ name: 'atlas.aviso', value: '1' }] }] },
  },
  webServer: { command: 'npx vite --port 5173 --strictPort', url: 'http://localhost:5173', reuseExistingServer: true, timeout: 60_000 },
  projects: [
    { name: 'e2e', testDir: 'tests/e2e', use: { launchOptions: { args: gpuArgs } } },
    { name: 'perf', testDir: 'perf', use: { viewport: { width: 2560, height: 1440 }, launchOptions: { args: gpuArgs } } }, // o giro sincroniza com a GPU por conta própria; vsync normal mantém a detecção realista
  ],
});
