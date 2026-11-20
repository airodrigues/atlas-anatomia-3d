<script lang="ts">
  import { onMount } from 'svelte';
  import type { Engine } from '../engine/engine';
  import { BODIES, type Body } from '../engine/body';
  import { NOTA_FEMININO } from './names';

  let { engine }: { engine: Engine } = $props();
  let body: Body = $state('m');

  onMount(() => {
    body = engine.body;
    return engine.onBody((b) => (body = b));
  });
</script>

<fieldset data-testid="corpo">
  <legend>Corpo</legend>
  {#each BODIES as b (b.id)}
    <label class:on={body === b.id}>
      <input type="radio" name="corpo" data-testid={`corpo-${b.id}`} value={b.id} checked={body === b.id} onchange={() => engine.setBody(b.id)} />
      {b.label}
    </label>
  {/each}
</fieldset>
{#if body === 'f'}
  <p class="nota" data-testid="nota-feminino">{NOTA_FEMININO}</p>
{/if}

<style>
  fieldset {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0 0 8px;
    padding: 0;
    border: 0;
  }
  legend {
    float: left;
    padding: 0;
    margin-right: 8px;
  }
  label {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    padding: 4px 6px;
    border: 1px solid var(--borda);
    border-radius: 6px;
    cursor: pointer;
  }
  label.on {
    border-color: var(--destaque);
    font-weight: 600;
  }
  input {
    margin: 0;
  }
  .nota {
    margin: 0 0 8px;
    font-size: 12px;
    line-height: 1.35;
    color: var(--texto-suave);
  }
</style>
