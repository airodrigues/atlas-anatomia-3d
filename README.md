# ![Atlas Anatomia 3D](./.github/capa.jpg)

Um atlas para explorar o corpo humano no navegador. Alterne as camadas do modelo para observar, por exemplo, como os vasos passam entre os músculos. Os nomes e os textos em português ficam separados das malhas 3D.

**Svelte · TypeScript · Three.js · WebGPU · Blender**

## Por onde começar

- **Interação** — O [painel de camadas](src/ui/LayerPanel.svelte) e a [lógica de visibilidade](src/engine/layers.ts) mostram como a interface controla a cena.
- **Conteúdo** — Os [arquivos em português](content/pt-BR/) reúnem nomes e descrições das estruturas.
- **Modelos** — A [rotina de preparação](tools/pipeline/run.ts) obtém os modelos, processa as peças no Blender e gera os arquivos para o navegador.

## Preparar a visualização

Os modelos processados e os dados de exibição são gerados localmente. Instale Node.js, npm e Blender. Se o Blender estiver fora do [caminho padrão](tools/pipeline/config.ts), defina a variável de ambiente `BLENDER_PATH` com o caminho do executável.

```sh
npm ci
npm run assets
npm run dev
```

A primeira geração baixa os modelos de origem e pode demorar. Abra o endereço indicado pelo Vite em um navegador com suporte a WebGPU. Para conferir os tipos e as regras do visualizador, execute `npm run check` e `npm test`.

## Créditos

O atlas utiliza material de BodyParts3D, Z-Anatomy e Human Reference Atlas. Consulte os [créditos e as licenças](CREDITS.md) antes de reutilizar os modelos ou os textos.

---

[Mais projetos de Alexandre Iglesias Rodrigues](https://github.com/airodrigues)
