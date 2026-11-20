import { ALL_LAYERS, type Layer, type Manifest } from '../../tools/pipeline/types.ts';
import { DEFAULT_LAYER_STATE } from './tissue-colors.ts';

/** Ordem de carga: o que aparece primeiro na vista inicial vem antes. */
const PRIORITY: Layer[] = ['skin', 'organs', 'heart', 'skeleton', 'brain', 'arteries', 'veins', 'nerves'];
export const LOAD_ORDER: readonly Layer[] = [...PRIORITY, ...ALL_LAYERS.filter((l) => !PRIORITY.includes(l))];

type Listener = (layer: Layer, on: boolean) => void;

/** Quais camadas estão ligadas e quais chunks cada uma precisa. */
export class LayerState {
  private readonly on: Record<Layer, boolean>;
  private readonly chunks = new Map<Layer, string[]>();
  private readonly listeners = new Set<Listener>();

  constructor(manifest: Manifest, initial: Partial<Record<Layer, boolean>> = {}) {
    this.on = { ...DEFAULT_LAYER_STATE, ...initial };
    for (const c of manifest.chunks) this.chunks.set(c.layer, [...(this.chunks.get(c.layer) ?? []), c.name]);
    for (const list of this.chunks.values()) list.sort();
  }

  isOn(layer: Layer): boolean {
    return this.on[layer];
  }

  set(layer: Layer, on: boolean): void {
    if (this.on[layer] === on) return;
    this.on[layer] = on;
    for (const cb of [...this.listeners]) cb(layer, on);
  }

  chunksOf(layer: Layer): string[] {
    return this.chunks.get(layer) ?? [];
  }

  /** Chunks de camadas ligadas que ainda não foram carregados, na ordem de prioridade. */
  pendingChunks(loaded: ReadonlySet<string>): string[] {
    return LOAD_ORDER.filter((l) => this.on[l]).flatMap((l) => this.chunksOf(l).filter((c) => !loaded.has(c)));
  }

  onChange(cb: Listener): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }
}
