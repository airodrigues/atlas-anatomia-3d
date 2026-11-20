# Origem e licença dos arquivos que não são código

Os modelos 3D e os textos do atlas têm os créditos em `src/ui/Credits.svelte` e as decisões em `docs/DECISIONS.md`. Este arquivo registra o que entrou depois e não cabia lá.

## Abertura cósmica

| Arquivo | O que é | Origem | Licença / situação |
|---|---|---|---|
| `arte/abertura/1-celula.png` | Primeira célula | Gerada pelo dono do projeto no ChatGPT em 20/11/2026, a partir de `arte/abertura/BRIEFING.md` | Imagem gerada por IA para este projeto. Conferir os termos de uso do gerador antes de uma publicação. |
| `arte/abertura/2-peixe.png` | Peixe | idem | idem |
| `arte/abertura/3-tetrapode.png` | Primeiro animal a andar em terra | idem | idem |
| `arte/abertura/4-mamifero.png` | Mamífero primitivo | idem | idem |
| `arte/abertura/5-primata.png` | Ancestral que anda em pé | idem | idem |
| `public/intro/*.png` (gerados) | As cinco imagens acima recortadas, reduzidas e em tons de cinza | `npm run intro` | As mesmas das imagens de origem |
| `public/intro/humano.bin`, `humano-f.bin` (gerados) | 250 mil pontos sorteados sobre a pele do atlas, um arquivo por corpo | `npm run intro`, a partir de `public/models/skin.lod0.glb` e `skin-female.lod0.glb` | Derivados dos modelos do atlas: BodyParts3D (CC BY-SA 2.1 JP) e Z-Anatomy (CC BY-SA 4.0); no corpo feminino, também HRA/HuBMAP (CC BY 4.0). Mesma licença dos modelos. |
| `arte/abertura/mountains-form-in-fire.mp3` | Trilha da abertura: "Mountains Form in Fire" (2 min 56 s) | Gerada pelo dono do projeto no Gemini em 20/11/2026 | Música gerada por IA para este projeto. O dono informou em 20/11/2026 que o Gemini confirmou que ela pode ser usada em site. Não li os termos; conferir antes de uma publicação. |
| `public/intro/musica.mp3` (gerado) | O trecho usado: de 100,25 s a 172,5 s da faixa, para o ápice cair na explosão (20 s) e o acorde final no começo do clarão (68 s) | `npm run intro` (`tools/intro/cortar-musica.cjs`, sem recodificar) | A mesma da faixa de origem |

As formas da nuvem, da estrela, do que sobra da explosão, do disco e da Terra são feitas por código (`src/intro/shapes-procedural.ts`) e não usam arquivo nenhum.

## Pendências antes de uma publicação

- Conferir nos termos de uso das imagens geradas (ChatGPT) e da música (Gemini) o uso em site público. Para a música, vale por enquanto a palavra do dono de que o Gemini confirmou.
