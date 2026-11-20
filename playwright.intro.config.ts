import { defineConfig } from '@playwright/test';

// Testes de navegador da abertura enquanto ela é construída numa área de trabalho separada do atlas.
// Mesma configuração de playwright.config.ts, numa porta própria (5175) e só com os testes da abertura.
const gpuArgs = ['--enable-unsafe-webgpu', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'];

export default defineConfig({
  timeout: 90_000,
  workers: 1,
  use: { baseURL: 'http://localhost:5175', viewport: { width: 1600, height: 900 }, channel: 'msedge', actionTimeout: 10_000 },
  webServer: { command: 'npx vite --port 5175 --strictPort', url: 'http://localhost:5175', reuseExistingServer: true, timeout: 60_000 },
  projects: [{ name: 'e2e', testDir: 'tests/e2e', testMatch: /intro.*[.]spec[.]ts/, use: { launchOptions: { args: gpuArgs } } }],
});
