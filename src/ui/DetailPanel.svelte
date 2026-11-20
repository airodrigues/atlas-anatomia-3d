<script lang="ts">
  import { onMount } from 'svelte';
  import type { Engine } from '../engine/engine';
  import { AVISO, displayName, inlineName, ROTULO_BOM_SABER, ROTULO_INGLES, rotuloAcima, TAG_INGLES } from './names';

  // Painel do foco: conteúdo completo da estrutura em que o usuário entrou.
  let { engine }: { engine: Engine } = $props();
  let path: string[] = $state([]);
  const MAX_SUBPARTS = 40;

  onMount(() => {
    path = engine.focusPath;
    return engine.onFocus((p) => (path = p));
  });

  const id = $derived(path.at(-1) ?? null);
</script>

{#if id}
  {@const info = engine.info(id)}
  {@const name = displayName(engine, id)}
  {@const entry = info.own ?? info.inherited}
  {@const parts = engine.subparts(id)}
  {@const above = engine.parentOf(id)}
  <aside data-testid="detail-panel">
    <button type="button" class="back" onclick={() => engine.back()}>Voltar</button>
    <h2>{name.text}</h2>
    {#if name.ingles}<span class="tag" data-testid="tag-ingles">{TAG_INGLES}</span>{/if}
    {#if name.tecnico}<p class="tech" data-testid="nome-ingles">{ROTULO_INGLES}: {name.tecnico} · tradução não revisada</p>{/if}
    {#if above}
      <p class="above" data-testid="nivel-acima">
        {rotuloAcima(above.isGroup)}:
        <button type="button" class="related" title="Abrir" onclick={() => engine.focus(above.id)}>{displayName(engine, above.id).text}</button>
      </p>
    {/if}

    {#if info.own}
      {#if info.tecnico}<p class="tech" data-testid="nome-tecnico">{info.tecnico}</p>{/if}
      <p class="lead">{info.own.funcao}</p>
      <p>{info.own.oQueFaz}</p>
    {:else if info.via === 'isenta'}
      <p>Linha ou plano de referência usado para descrever posições. Não é uma parte do corpo.</p>
    {:else}
      {#if info.description}
        <section data-testid="descricao-automatica">
          <p class="label">Descrição automática</p>
          <p>{info.description}</p>
          <p class="note">Texto da Wikipédia com tradução automática, não revisado; pode descrever a estrutura maior.</p>
        </section>
      {/if}
      {#if info.inherited}
        {@const owner = engine.relatedOwner(id)}
        <p>
          Esta peça está relacionada a:
          {#if owner}<button type="button" class="related" data-testid="relacionado" title="Abrir a ficha" onclick={() => engine.focus(owner)}>{info.inherited.nome}</button>{:else}<strong>{info.inherited.nome}</strong>{/if}.
          {info.inherited.funcao}
        </p>
      {/if}
    {/if}

    {#if entry}
      <h3>Problemas comuns{info.own ? '' : ` (${inlineName(entry.nome)})`}</h3>
      {#each entry.problemas as p (p.nome)}
        <div class="problem" data-testid="problema">
          <strong>{p.nome}</strong>
          <ul>
            {#each p.sintomas as s (s)}<li>{s}</li>{/each}
          </ul>
          {#if p.bomSaber?.length}
            <p class="saber" data-testid="bom-saber"><strong>{ROTULO_BOM_SABER}:</strong> {p.bomSaber.join(' · ')}</p>
          {/if}
        </div>
      {/each}
      {#if info.own?.curiosidade}
        <h3>Curiosidade</h3>
        <p>{info.own.curiosidade}</p>
      {/if}
    {/if}

    {#if parts.length}
      <h3>Subpartes ({parts.length})</h3>
      <div class="parts">
        {#each parts.slice(0, MAX_SUBPARTS) as part (part)}
          <button type="button" data-testid="subparte" onclick={() => engine.focus(part)}>{displayName(engine, part).text}</button>
        {/each}
      </div>
      {#if parts.length > MAX_SUBPARTS}<p class="note">e mais {parts.length - MAX_SUBPARTS}; passe o mouse no modelo para ver as demais.</p>{/if}
    {/if}

    <p class="note warn">{AVISO} Texto não revisado por profissional de saúde.</p>
  </aside>
{/if}

<style>
  aside {
    position: fixed;
    top: 64px;
    right: 16px;
    bottom: 48px;
    width: 340px;
    box-sizing: border-box;
    overflow-y: auto;
    padding: 14px 16px;
    background: var(--painel);
    color: var(--texto);
    border: 1px solid var(--borda);
    border-radius: 10px;
    font-size: 14px;
    line-height: 1.4;
  }
  h2 {
    margin: 8px 0 0;
    font-size: 20px;
  }
  .above {
    margin: 4px 0 0;
    font-size: 13px;
    color: var(--texto-suave);
  }
  h3 {
    margin: 16px 0 6px;
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--destaque);
  }
  p {
    margin: 6px 0 0;
  }
  .lead {
    font-weight: 600;
  }
  .tech {
    font-style: italic;
    color: var(--texto-suave);
    font-size: 12px;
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
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--texto-suave);
  }
  section {
    margin-top: 10px;
    padding: 8px 10px;
    border: 1px dashed var(--borda);
    border-radius: 8px;
  }
  .note {
    font-size: 12px;
    color: var(--texto-suave);
  }
  .warn {
    margin-top: 16px;
  }
  .problem {
    margin-top: 8px;
  }
  .saber {
    margin: 4px 0 0;
    font-size: 12px;
    color: var(--texto-suave);
  }
  .saber strong {
    color: var(--texto);
  }
  ul {
    margin: 2px 0 0;
    padding-left: 18px;
  }
  .parts {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
  button {
    background: transparent;
    color: var(--texto);
    border: 1px solid var(--borda);
    border-radius: 6px;
    padding: 3px 8px;
    font: inherit;
    font-size: 12px;
    cursor: pointer;
    text-align: left;
  }
  button:hover {
    border-color: var(--destaque);
  }
  .related {
    font-size: inherit;
    font-weight: 600;
    color: var(--destaque);
    padding: 0 6px;
  }
</style>
