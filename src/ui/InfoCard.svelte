<script lang="ts">
  import { onMount } from 'svelte';
  import type { Engine } from '../engine/engine';
  import type { Info } from '../engine/content-index';
  import type { Structure } from '../../tools/pipeline/types';
  import { LAYER_LABELS } from '../engine/tissue-colors';
  import { displayName, inlineName, ROTULO_BOM_SABER, ROTULO_INGLES, TAG_INGLES } from './names';

  // Cartão do hover: nome, para que serve e um problema comum. Nunca mostra texto automático.
  let { engine }: { engine: Engine } = $props();
  let hovered: Structure | null = $state(null);
  let info: Info | null = $state(null);
  let x = $state(0);
  let y = $state(0);

  onMount(() => {
    const off = engine.onHover((s) => {
      hovered = s;
      info = s ? engine.info(s.id) : null;
    });
    const move = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
    };
    window.addEventListener('pointermove', move);
    return () => {
      off();
      window.removeEventListener('pointermove', move);
    };
  });

  const WIDTH = 320;
  const left = $derived(Math.max(8, Math.min(x + 20, window.innerWidth - WIDTH - 16)));
  // a altura varia muito (nome longo, linha em inglês, "bom saber"): o limite de baixo usa a altura medida,
  // deixando livre a faixa do rodapé; as últimas linhas são justamente o "bom saber" e a dica de clique
  let height = $state(0);
  const FOOTER = 36;
  const top = $derived(Math.max(8, Math.min(y + 20, window.innerHeight - height - FOOTER)));
</script>

{#if hovered && info}
  {@const name = displayName(engine, hovered.id)}
  {@const entry = info.own ?? info.inherited}
  <div class="card" data-testid="info-card" bind:clientHeight={height} style:left="{left}px" style:top="{top}px" style:width="{WIDTH}px">
    <h2>{name.text}</h2>
    {#if name.ingles}<span class="tag" data-testid="tag-ingles">{TAG_INGLES}</span>{/if}
    {#if name.tecnico}<p class="tech" data-testid="nome-ingles">{ROTULO_INGLES}: {name.tecnico}</p>{/if}
    {#if info.own}
      {#if info.tecnico}<p class="tech" data-testid="nome-tecnico">{info.tecnico}</p>{/if}
      <p>{info.own.funcao}</p>
    {:else}
      <p class="dim">{LAYER_LABELS[hovered.layer]}</p>
      {#if info.via === 'isenta'}
        <p>Linha ou plano de referência (não é uma parte do corpo).</p>
      {:else if info.inherited}
        <p>Relacionado a: <strong>{info.inherited.nome}</strong></p>
      {/if}
    {/if}
    {#if entry && entry.problemas[0]}
      <p class="label">Um problema comum{info.own ? '' : ` (${inlineName(entry.nome)})`}</p>
      <p class="problem">{entry.problemas[0].nome}</p>
      <ul>
        {#each entry.problemas[0].sintomas as s (s)}<li data-testid="sintoma">{s}</li>{/each}
      </ul>
      {#if entry.problemas[0].bomSaber?.length}
        <p class="saber" data-testid="bom-saber"><strong>{ROTULO_BOM_SABER}:</strong> {entry.problemas[0].bomSaber.join(' · ')}</p>
      {/if}
    {/if}
    <!-- o cartão acompanha o mouse e não é clicável: a dica manda clicar na própria parte do corpo -->
    <p class="hint" data-testid="dica-clique">Clique nesta parte do corpo para saber mais</p>
  </div>
{/if}

<style>
  .card {
    position: fixed;
    pointer-events: none;
    box-sizing: border-box;
    padding: 12px 14px;
    background: var(--painel);
    color: var(--texto);
    border: 1px solid var(--borda);
    border-left: 3px solid var(--destaque);
    border-radius: 10px;
    font-size: 14px;
    line-height: 1.35;
  }
  h2 {
    margin: 0;
    font-size: 17px;
  }
  p {
    margin: 6px 0 0;
  }
  .tech,
  .dim,
  .hint {
    color: var(--texto-suave);
    font-size: 12px;
  }
  .tech {
    font-style: italic;
    margin-top: 0;
  }
  .tag {
    display: inline-block;
    margin-top: 4px;
    padding: 1px 6px;
    border: 1px solid var(--borda);
    border-radius: 4px;
    font-size: 11px;
    color: var(--texto-suave);
  }
  .label {
    margin-top: 10px;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--destaque);
  }
  .problem {
    margin-top: 2px;
    font-weight: 600;
  }
  ul {
    list-style: none;
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    padding: 0;
    margin: 6px 0 0;
  }
  li {
    padding: 2px 8px;
    border: 1px solid var(--borda);
    border-radius: 999px;
    font-size: 12px;
  }
  .hint {
    margin-top: 10px;
  }
  .saber {
    margin-top: 8px;
    font-size: 12px;
    color: var(--texto-suave);
  }
  .saber strong {
    color: var(--texto);
  }
</style>
