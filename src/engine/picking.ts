/**
 * Detecção sob o cursor por leitura assíncrona de 1 pixel do alvo de id.
 * No máximo uma leitura em voo; pedidos que chegam nesse meio-tempo se sobrepõem (vale o último);
 * um resultado que chega depois de um pedido mais novo (ou de um cancel) é descartado.
 */
export class Picker {
  private pending: [number, number] | null = null;
  private inFlight = false;
  private token = 0;
  private readonly listeners = new Set<(gid: number) => void>();

  /** `read(x, y)`: coordenadas em pixels do alvo → gid (0 = nada). */
  constructor(private readonly read: (x: number, y: number) => Promise<number>) {}

  request(x: number, y: number): void {
    this.pending = [x, y];
  }

  /** Esquece pedidos/leituras em andamento e avisa "nada sob o cursor". */
  cancel(): void {
    this.pending = null;
    this.token++;
    this.emit(0);
  }

  /** Chamar uma vez por quadro, depois de renderizar. */
  update(): void {
    if (this.inFlight || !this.pending) return;
    const [x, y] = this.pending;
    this.pending = null;
    this.inFlight = true;
    const token = ++this.token;
    this.read(x, y).then(
      (gid) => {
        this.inFlight = false;
        if (token === this.token && !this.pending) this.emit(gid);
      },
      () => {
        this.inFlight = false;
      },
    );
  }

  onResult(cb: (gid: number) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private emit(gid: number): void {
    for (const cb of [...this.listeners]) cb(gid);
  }
}
