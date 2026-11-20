# Relatório de desempenho

Gerado por `npm run bench` — Edge, WebGPU, todas as camadas ligadas, com contorno + bloom + FXAA.

## 2560×1440, escala 1

Medido em 2026-11-20T04:44:52.750Z.

| Métrica | Valor | Referência |
|---|---|---|
| Estruturas na tela | 3921 | — |
| Triângulos por quadro | 9.273.033 | — |
| Comandos de desenho | 3937 | (orçamento trocado por tempo de quadro) |
| Quadro médio (giro de 360°, GPU sincronizada) | 6.18 ms | ≤ 16,7 ms |
| Quadro p95 | 7.7 ms | base 7.7 ms |
| FPS equivalente | 162 | ≥ 60 (meta 120) |
| Leitura de detecção (média) | 5.36 ms | < 16 ms |
| Passagens do mouse que acertaram uma estrutura | 50/50 | — |

## 3840×2160 (1920×1080 em escala 2)

Medido em 2026-11-20T04:45:00.929Z.

| Métrica | Valor | Referência |
|---|---|---|
| Estruturas na tela | 3921 | — |
| Triângulos por quadro | 9.273.033 | — |
| Comandos de desenho | 3937 | (orçamento trocado por tempo de quadro) |
| Quadro médio (giro de 360°, GPU sincronizada) | 6.27 ms | ≤ 16,7 ms |
| Quadro p95 | 7.7 ms | base 7.7 ms |
| FPS equivalente | 160 | ≥ 60 (meta 120) |
| Leitura de detecção (média) | 8.77 ms | < 16 ms |
| Passagens do mouse que acertaram uma estrutura | 50/50 | — |
