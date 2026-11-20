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

### Exportação Blender (Task 4) — números reais
| Sistema | Estruturas | Grupos | Rótulos removidos | Triângulos | GLB bruto |
|---|---|---|---|---|---|
| skeletal | 982 | 31 | 966 | 1.633.483 | 26,2 MB |
| muscular | 683 | 95 | 0 | 2.323.575 | 41,5 MB |
| cardiovascular | 676 | 27 | 38 | 1.575.424 | 26,1 MB |
| nervous | 582 | 81 | 120 | 2.406.786 | 39,7 MB |
| joints | 413 | 62 | 0 | 358.055 | 6,7 MB |
| regions | 256 | 34 | 42 | 135.204 | 3,0 MB |
| lymphoid | 164 | 44 | 56 | 127.850 | 1,9 MB |
| visceral | 118 | 31 | 178 | 704.555 | 12,7 MB |
| references | 47 | 2 | 0 | 7.958 | 0,2 MB |
| **Total** | **3.921** | | | **9.272.890** | 158 MB |

- Total 3.921 vs 3.933 esperado (−0,3%, dentro de ±1%).
- Alinhamento: todos os sistemas em Y 0–1,75 m e X ±0,34 m (visceral 0,73–1,62 m, coerente com tronco). Corpo com ~1,75 m.

### Grupos que decidem camada/tecido (Task 4, Passo 6)
- cardiovascular: `Heart.g` → coração; `Venous system.g` → veias (inclui `Cardiac veins.g`, `Pulmonary veins.g`); `Arterial system.g` → artérias (inclui `Arteries of heart.g` — coronárias são artéria, não coração).
- nervous: `Central nervous system.g` (`Brain.g`, `Spinal cord.g`, `Meninges.g`) → camada encéfalo; `Peripheral nervous system.g` → nervos; `Sense organs.g` (`Eye.g`, `Ear.g`) → camada órgãos (olho/orelha).
- visceral: `Liver` é MESH com os 8 segmentos como filhos; `Lungs.g`, `Bronchi.g`, `Digestive canal.g`, `Salivary glands.g`, `Endocrine glands.g`, `Urinary system.g` (`Kidney.l/.r`).
- regions: `Hairs.g` → cabelo/pelos.
- skeletal: `Teeth.g` → dente; `Laryngeal cartilages.g`, `Nasal cartilages.g`, `Costal cartilages.g` → cartilagem.
- muscular: `Fasciae.g` → fáscia; `Bursae of * limb.g` e `Tendon sheaths of * limb.g` → bainha/bursa (tecido joint-capsule / tendon).
- lymphoid: `Spleen` → baço (camada linfático).
- Armadilhas confirmadas: "Sinus of frontal bone" (osso, não veia); "Intrarenal arteries of left kidney" (artéria, não rim); "Circumflex artery of heart" (artéria).

### Classificação (Task 6) — resultado nos dados reais
- 3.921 estruturas + 407 grupos; ids únicos; 4 estruturas NC (orelha interna).
- **Inserções musculares:** ~705 objetos com sufixo `.o[n]l/r` (origem) e `.e[n]l/r` (inserção) dentro do esqueleto — áreas onde os músculos se prendem no osso. Viram a camada `attachments` (desligada por padrão), ids com `-origem`/`-insercao`.
- Ossos: 218 · cartilagens: 31 (esqueleto) + 67 (articulações) · dentes: 28 · ligamentos: 308 · cápsulas/bursas: 38 + 78 · músculos: 475 · fáscias: 82 · tendões/bainhas: 48 · artérias: 427 · veias: 232 · coração: 17 · encéfalo/medula/meninges: 287 · nervos: 255 · olho: 32 · orelha: 8 · órgãos viscerais: 118 · linfático: 164 · pele: 250 + 6 pelos · referências: 47.

### `npm run assets` (Task 9) — primeira execução completa
- Do zero em ~34 s (com cache do Blender ~20 s). 3.921 estruturas, 407 grupos, 28 chunks × 3 LODs.
- **LOD0 = 42,7 MB** (alvo 40 MB, limite 70 MB) · todos os LODs = 84,6 MB.
- Região: braço (|x| > 0,19 m) é testado antes de perna (y < 0,85 m), porque as mãos pendem abaixo de 0,85 m.
- Chunks pequenos (< 1 MB: coração, linfático, vasos/nervos/ossos dos membros, referências) ficam como aviso — camadas naturalmente pequenas.
- Maiores chunks LOD0: muscles-trunk 5,3 MB, attachments 4,6 MB, brain 4,3 MB, organs 4,0 MB.

### Visualizador de validação (Task 10)
- Nova camada **Fáscias** (82 objetos), desligada por padrão: com os músculos ligados, as fáscias cobriam o corpo como um lençol.
- Validação visual aprovada nas capturas `docs/visual/plano1-alinhamento-*.png` (frente, perfil, costas, costas com músculos): esqueleto dentro dos músculos e da pele, órgãos dentro da caixa torácica, vasos e nervos acompanhando os ossos, pele cobrindo o corpo inteiro (sem buracos visíveis).
- Renderização via ANGLE/D3D11 na RTX 5080; 28 chunks LOD0 carregam em ~1–2 s localmente.
- Pendências visuais para o Plano 3: cabelo/pelos opacos e escuros; pele com retalhos (invólucro único soldado).
