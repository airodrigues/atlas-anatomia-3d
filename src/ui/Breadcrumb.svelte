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
      {@const name = displayName(engine, id).text}
      <button type="button" class="level" title={name} disabled={i === path.length - 1} onclick={() => engine.goTo(i)}>{name}</button>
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
    flex: none;
  }
  /* nomes longos encolhem com reticências (o nome completo fica no painel e na dica) */
  .level {
    flex: 0 1 auto;
    min-width: 3ch;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  button:disabled {
    color: var(--texto);
    font-weight: 600;
    cursor: default;
  }
  span {
    flex: none;
    color: var(--texto-suave);
  }
</style>
