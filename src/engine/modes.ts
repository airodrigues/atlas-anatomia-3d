/** Modos de visualização. Nenhum usa mistura aditiva em material detectável (somaria ids). Sem dependências: a interface importa daqui. */
export type ViewMode = 'realista' | 'holografico' | 'atlas';

export const VIEW_MODES: { id: ViewMode; label: string }[] = [
  { id: 'realista', label: 'Realista' },
  { id: 'holografico', label: 'Holográfico' },
  { id: 'atlas', label: 'Atlas (cores didáticas)' },
];
