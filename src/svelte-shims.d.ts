// Contorno: no Windows o svelte-check 4.7 não resolve imports .svelte em arquivos .ts
// (caminho do drive em minúscula). Declaração explícita para manter `npm run check` útil.
declare module '*.svelte' {
  import type { Component } from 'svelte';
  const component: Component<Record<string, unknown>>;
  export default component;
}
