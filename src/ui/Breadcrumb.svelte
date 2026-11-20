<script lang="ts">
  import { onMount } from 'svelte';
  import type { Engine } from '../engine/engine';
  import { displayName } from './names';

  // Trilha: Corpo › Coração › … (cada item volta para aquele nível)
  let { engine }: { engine: Engine } = $props();
  let path: string[] = $state([]);

  onMount(() => {
    path = engine.focusPath;
    return engine.onFocus((p) => (path = p));
  });
</script>

{#if path.length}
  <nav data-testid="trilha" aria-label="Trilha de navegação">
    <button type="button" onclick={() => engine.home()}>Corpo</button>
    {#each path as id, i (id)}
      <span aria-hidden="true">›</span>
      <button type="button" disabled={i === path.length - 1} onclick={() => engine.goTo(i)}>{displayName(engine, id).text}</button>
    {/each}
  </nav>
{/if}

<style>
  nav {
    position: fixed;
    top: 16px;
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    background: var(--painel);
    color: var(--texto);
    border: 1px solid var(--borda);
    border-radius: 999px;
    font-size: 14px;
    max-width: 60vw;
    white-space: nowrap;
    overflow: hidden;
  }
  button {
    background: transparent;
    border: 0;
    padding: 2px 4px;
    color: var(--destaque);
    font: inherit;
    cursor: pointer;
  }
  button:disabled {
    color: var(--texto);
    font-weight: 600;
    cursor: default;
  }
  span {
    color: var(--texto-suave);
  }
</style>
