# Relatório de desempenho

Gerado por `npm run bench` em 2026-11-20T03:14:59.433Z — Edge, WebGPU, 2560×1440, todas as camadas ligadas.

| Métrica | Valor | Referência |
|---|---|---|
| Estruturas na tela | 3921 | — |
| Triângulos por quadro | 7.110.936 | — |
| Comandos de desenho | 3334 | (orçamento trocado por tempo de quadro) |
| Quadro médio (giro de 360°, GPU sincronizada) | 4.97 ms | ≤ 16,7 ms |
| Quadro p95 | 7.4 ms | base 7.8 ms |
| FPS equivalente | 201 | ≥ 60 (meta 120) |
| Leitura de detecção (média) | 4.24 ms | < 16 ms |
| Passagens do mouse que acertaram uma estrutura | 50/50 | — |
