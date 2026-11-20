<script lang="ts">
  import { onMount } from 'svelte';
  import type { Engine } from '../engine/engine';
  import { VIEW_MODES, type ViewMode } from '../engine/materials';

  let { engine }: { engine: Engine } = $props();
  let mode: ViewMode = $state('realista');

  onMount(() => {
    mode = engine.mode;
    return engine.onMode((m) => (mode = m));
  });
</script>

<label>
  Modo
  <select data-testid="modo" bind:value={mode} onchange={() => engine.setMode(mode)}>
    {#each VIEW_MODES as m (m.id)}
      <option value={m.id}>{m.label}</option>
    {/each}
  </select>
</label>

<style>
  label {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 10px;
  }
  select {
    flex: 1;
    padding: 5px 6px;
    background: transparent;
    color: var(--texto);
    border: 1px solid var(--borda);
    border-radius: 6px;
    font: inherit;
  }
  option {
    color: #10202c;
    background: #f2f6f9;
  }
</style>
