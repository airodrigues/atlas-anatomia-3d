<script lang="ts">
  import { onMount } from 'svelte';
  import type { Engine } from '../engine/engine';
  import { ALL_LAYERS, type Layer } from '../../tools/pipeline/types';
  import { LAYER_LABELS } from '../engine/tissue-colors';

  let { engine }: { engine: Engine } = $props();

  const snapshot = () =>
    Object.fromEntries(ALL_LAYERS.map((l) => [l, { on: engine.layers.isOn(l), ...engine.layerProgress(l) }])) as Record<
      Layer,
      { on: boolean; loaded: number; total: number; error?: string }
    >;
  let rows = $state(snapshot());
  let skinOpaque = $state(false);
  const toggleSkin = (on: boolean) => {
    skinOpaque = on;
    engine.setLayerOpacity('skin', on ? 1 : null);
  };
  const refresh = () => (rows = snapshot());

  onMount(() => {
    const offProgress = engine.onProgress(refresh);
    const offLayers = engine.layers.onChange(refresh);
    refresh();
    return () => {
      offProgress();
      offLayers();
    };
  });
</script>

<ul>
  {#each ALL_LAYERS as layer (layer)}
    {@const row = rows[layer]}
    <li>
      <label>
        <input type="checkbox" checked={row.on} onchange={(e) => engine.setLayer(layer, e.currentTarget.checked)} />
        {LAYER_LABELS[layer]}
      </label>
      {#if row.error}
        <span class="error" title={row.error}>erro ao carregar</span>
      {:else if row.on && row.loaded < row.total}
        <span class="loading">carregando {row.loaded}/{row.total}</span>
      {/if}
    </li>
  {/each}
</ul>
<label class="skin"><input type="checkbox" checked={skinOpaque} onchange={(e) => toggleSkin(e.currentTarget.checked)} /> Pele opaca</label>

<style>
  ul {
    list-style: none;
    padding: 0;
    margin: 8px 0 0;
  }
  li {
    margin: 3px 0;
    display: flex;
    justify-content: space-between;
    gap: 10px;
  }
  .skin {
    display: block;
    margin-top: 8px;
    color: var(--texto-suave);
  }
  .loading {
    font-size: 12px;
    color: var(--texto-suave);
  }
  .error {
    font-size: 12px;
    color: #c0392b;
  }
</style>
