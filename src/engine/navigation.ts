interface Deps {
  /** Parte reconhecível de uma peça: ela mesma ou o ancestral mais próximo com ficha própria. */
  landmarkOf(id: string): string | null;
  /** `id` é `ancestorId` ou está abaixo dele na hierarquia. */
  isInside(id: string, ancestorId: string): boolean;
}

/**
 * Navegação em níveis: fora do foco o mouse pega partes reconhecíveis (Coração, Fêmur);
 * dentro do foco, as peças. A trilha (`path`) vai do corpo até o foco atual.
 */
export class Navigation {
  private stack: string[] = [];
  private readonly listeners = new Set<() => void>();

  constructor(private readonly deps: Deps) {}

  get path(): string[] {
    return [...this.stack];
  }

  get current(): string | null {
    return this.stack.at(-1) ?? null;
  }

  /** O que destacar quando a peça `picked` está sob o mouse. */
  targetFor(picked: string | null): string | null {
    if (!picked) return null;
    const cur = this.current;
    if (cur && this.deps.isInside(picked, cur)) return picked;
    return this.deps.landmarkOf(picked) ?? picked;
  }

  /** Entra numa estrutura: dentro do foco atual empilha; fora dele, recomeça a trilha. */
  focus(id: string): void {
    const cur = this.current;
    if (id === cur) return;
    this.stack = cur && this.deps.isInside(id, cur) ? [...this.stack, id] : [id];
    this.emit();
  }

  back(): void {
    if (!this.stack.length) return;
    this.stack = this.stack.slice(0, -1);
    this.emit();
  }

  home(): void {
    if (!this.stack.length) return;
    this.stack = [];
    this.emit();
  }

  /** Corta a trilha para terminar no nível `index` (0 = primeiro item depois do corpo). */
  goTo(index: number): void {
    if (index < 0) return this.home();
    if (index >= this.stack.length - 1) return;
    this.stack = this.stack.slice(0, index + 1);
    this.emit();
  }

  onChange(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private emit(): void {
    for (const cb of [...this.listeners]) cb();
  }
}
