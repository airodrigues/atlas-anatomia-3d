import { ALL_LAYERS, type Layer, type Manifest, type Sex } from '../../tools/pipeline/types.ts';
import { DEFAULT_BODY } from './body.ts';
import { DEFAULT_LAYER_STATE } from './tissue-colors.ts';

/** Ordem de carga: o que aparece primeiro na vista inicial vem antes. */
const PRIORITY: Layer[] = ['skin', 'organs', 'heart', 'skeleton', 'brain', 'arteries', 'veins', 'nerves'];
export const LOAD_ORDER: readonly Layer[] = [...PRIORITY, ...ALL_LAYERS.filter((l) => !PRIORITY.includes(l))];

type Listener = (layer: Layer, on: boolean) => void;

/** Quais camadas estão ligadas, que corpo está escolhido e quais chunks cada camada precisa nesse corpo. */
export class LayerState {
  private readonly on: Record<Layer, boolean>;
  private readonly chunks = new Map<Layer, string[]>();
  private readonly listeners = new Set<Listener>();
  /** Chunks que só um dos corpos usa. */
  private readonly chunkSex = new Map<string, Sex>();
  private readonly bodyListeners = new Set<(body: Sex) => void>();
  private current: Sex;

  constructor(manifest: Manifest, initial: Partial<Record<Layer, boolean>> = {}, body: Sex = DEFAULT_BODY) {
    this.on = { ...DEFAULT_LAYER_STATE, ...initial };
    this.current = body;
    for (const c of manifest.chunks) {
      this.chunks.set(c.layer, [...(this.chunks.get(c.layer) ?? []), c.name]);
      if (c.sex) this.chunkSex.set(c.name, c.sex);
    }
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

  get body(): Sex {
    return this.current;
  }

  setBody(body: Sex): void {
    if (this.current === body) return;
    this.current = body;
    for (const cb of [...this.bodyListeners]) cb(body);
  }

  onBody(cb: (body: Sex) => void): () => void {
    this.bodyListeners.add(cb);
    return () => this.bodyListeners.delete(cb);
  }

  /** Chunks da camada usados pelo corpo escolhido. */
  chunksOf(layer: Layer): string[] {
    return (this.chunks.get(layer) ?? []).filter((c) => (this.chunkSex.get(c) ?? this.current) === this.current);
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
