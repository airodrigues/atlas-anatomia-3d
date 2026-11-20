<script lang="ts">
  import { onMount } from 'svelte';
  import type { Engine } from '../engine/engine';
  import { THEMES, type ThemeId } from '../engine/themes';

  let { engine }: { engine: Engine } = $props();
  let current: ThemeId = $state('claro');
  const other = (id: ThemeId): ThemeId => (id === 'claro' ? 'escuro' : 'claro');

  onMount(() => {
    current = engine.theme;
    return engine.onTheme((id) => (current = id));
  });
</script>

<button type="button" data-testid="tema" onclick={() => engine.setTheme(other(current))} title="Trocar para o tema {THEMES[other(current)].label.toLowerCase()}">
  Tema: {THEMES[current].label}
</button>

<style>
  button {
    margin-top: 10px;
    width: 100%;
    padding: 6px 10px;
    background: transparent;
    color: var(--texto);
    border: 1px solid var(--borda);
    border-radius: 6px;
    font: inherit;
    cursor: pointer;
  }
  button:hover {
    border-color: var(--destaque);
  }
</style>
