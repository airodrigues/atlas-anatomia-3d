# Relatório de desempenho

Gerado por `npm run bench` — Edge, WebGPU, todas as camadas ligadas, com contorno + bloom + FXAA.

## 2560×1440, escala 1

Medido em 2026-11-20T17:02:32.863Z.

| Métrica | Valor | Referência |
|---|---|---|
| Resolução real de renderização | 3840×2160 (8.3 MP) | teto de 9 MP |
| Estruturas na tela | 3921 | — |
| Triângulos por quadro | 9.273.033 | — |
| Comandos de desenho | 3937 | (orçamento trocado por tempo de quadro) |
| Quadro médio (giro de 360°, GPU sincronizada) | 6.61 ms | ≤ 16,7 ms |
| Quadro p95 | 8.1 ms | base 8.2 ms |
| FPS equivalente | 151 | ≥ 60 (meta 120) |
| Leitura de detecção (média) | 8.76 ms | < 16 ms |
| Passagens do mouse que acertaram uma estrutura | 50/50 | — |

## 3840×2160 (1920×1080 em escala 2)

Medido em 2026-11-20T17:02:43.340Z.

| Métrica | Valor | Referência |
|---|---|---|
| Resolução real de renderização | 4000×2250 (9.0 MP) | teto de 9 MP |
| Estruturas na tela | 3921 | — |
| Triângulos por quadro | 9.273.033 | — |
| Comandos de desenho | 3937 | (orçamento trocado por tempo de quadro) |
| Quadro médio (giro de 360°, GPU sincronizada) | 7.11 ms | ≤ 16,7 ms |
| Quadro p95 | 10 ms | base 8.1 ms |
| FPS equivalente | 141 | ≥ 60 (meta 120) |
| Leitura de detecção (média) | 12.05 ms | < 16 ms |
| Passagens do mouse que acertaram uma estrutura | 50/50 | — |
