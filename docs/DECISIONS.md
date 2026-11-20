# Registro de decisões

Formato: data · decisão · motivo.

## 2026-11-19 — Design aprovado
- Stack: Three.js 0.187 (WebGPURenderer com fallback WebGL2) + TSL + Svelte 5 + Vite 8 + TypeScript strict — melhor teto visual para site; materiais por tecido feitos à mão.
- Raiz do projeto = esta pasta (`D:\IA\projetos\Medicine`).
- Download só do necessário do GitHub (API de árvore + raw), sem clonar 1,6 GB.
- Vista inicial: pele em vidro translúcido; músculos, articulações e linfático começam desligados.
- Pele em vidro não captura o hover.
- Aumento no hover proporcional ao tamanho (~5% grandes, até ~14% pequenas) + avanço para a câmera, 180 ms.
- Conteúdo N1 escrito em pt-BR (primeiro lote ~80), demais herdam via `content-parents.json` com reservas por região/sistema.
- Descrições N3 automáticas a partir do texto pt-PT do repositório, normalizadas para pt-BR, marcadas como automáticas.
- Ambiente futurista (laboratório holográfico) substitui o fundo neutro da spec §6.2.
- Qualidade máxima (preset Ultra fixo), só no PC do dono por enquanto.
- Sem subagentes: tudo executado na sessão principal.

## 2026-11-19 — Plano 1
- `svelte-check` 4.7 no Windows não resolve `.svelte` importado de `.ts` (drive em minúscula); contornado com `src/svelte-shims.d.ts`.
- TypeScript fixado em ~5.9 (compatibilidade com svelte-check; o TS 7 nativo ainda não é suportado).
