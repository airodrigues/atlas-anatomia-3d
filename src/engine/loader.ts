import type { Layer, Manifest } from '../../tools/pipeline/types.ts';
import type { LayerState } from './layers.ts';

export interface LayerProgress {
  loaded: number;
  total: number;
  error?: string;
}

interface Deps<M> {
  layers: LayerState;
  manifest: Manifest;
  /** Baixa e decodifica o arquivo LOD0 de um chunk. */
  fetchChunk(file: string): Promise<M[]>;
  addChunk(chunk: string, layer: Layer, meshes: M[]): void;
  concurrency?: number;
}

/**
 * Carrega os chunks das camadas ligadas, na ordem de prioridade, e reage quando uma camada é ligada.
 * Um chunk com falha marca erro na camada e não trava os demais; nenhum chunk é baixado duas vezes.
 */
export class ChunkLoader<M> {
  private readonly info = new Map<string, { file: string; layer: Layer }>();
  private readonly started = new Set<string>();
  private readonly done = new Set<string>();
  private readonly errors = new Map<Layer, string>();
  private readonly listeners = new Set<() => void>();
  private idleWaiters: (() => void)[] = [];
  private inFlight = 0;
  private running = false;

  constructor(private readonly deps: Deps<M>) {
    for (const c of deps.manifest.chunks) this.info.set(c.name, { file: c.lods.find((l) => l.lod === 0)!.file, layer: c.layer });
    deps.layers.onChange((_layer, on) => {
      if (on && this.running) this.pump();
    });
    // trocar de corpo muda quais chunks contam: avisa quem mostra o progresso e baixa o que faltar
    deps.layers.onBody(() => {
      for (const cb of [...this.listeners]) cb();
      if (this.running) this.pump();
    });
  }

  start(): void {
    this.running = true;
    this.pump();
  }

  progress(layer: Layer): LayerProgress {
    const chunks = this.deps.layers.chunksOf(layer);
    const error = this.errors.get(layer);
    return { loaded: chunks.filter((c) => this.done.has(c)).length, total: chunks.length, ...(error ? { error } : {}) };
  }

  onProgress(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  /** Resolve quando não há nada em voo nem pendente. */
  whenIdle(): Promise<void> {
    if (this.isIdle()) return Promise.resolve();
    return new Promise((resolve) => this.idleWaiters.push(resolve));
  }

  private isIdle(): boolean {
    return this.inFlight === 0 && this.deps.layers.pendingChunks(this.started).length === 0;
  }

  private pump(): void {
    const limit = this.deps.concurrency ?? 4;
    for (const chunk of this.deps.layers.pendingChunks(this.started)) {
      if (this.inFlight >= limit) break;
      this.load(chunk);
    }
  }

  private load(chunk: string): void {
    const { file, layer } = this.info.get(chunk)!;
    this.started.add(chunk);
    this.inFlight++;
    this.deps
      .fetchChunk(file)
      .then(
        (meshes) => {
          this.deps.addChunk(chunk, layer, meshes);
          this.done.add(chunk);
        },
        (e: unknown) => {
          this.errors.set(layer, `Falha ao carregar ${chunk}: ${e instanceof Error ? e.message : String(e)}`);
        },
      )
      .finally(() => {
        this.inFlight--;
        for (const cb of [...this.listeners]) cb();
        this.pump();
        if (this.isIdle()) {
          const waiters = this.idleWaiters;
          this.idleWaiters = [];
          for (const w of waiters) w();
        }
      });
  }
}
