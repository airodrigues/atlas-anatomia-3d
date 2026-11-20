// Página de desenvolvimento da abertura (fase 1): monta o componente com um atlas de mentira.
// Parâmetros: ?modo=completa|curta · ?atlas=<ms de atraso do atlas> · ?teto=<ms de espera na pré-tela> · ?atlasfalha ·
//   ?falha=<forma que falha ao carregar> · ?webgl · ?t=<segundos> · ?pausa · ?n=<partículas>
import { mount } from 'svelte';
import Intro, { type AtlasHandle } from '../Intro.svelte';
import { cssRgba, PALETTE } from '../palette.ts';
import { createShapeStore, type ShapeStore } from '../shape-store.ts';
import { remanescenteAntigo } from '../shapes-procedural.ts';
import type { ShapeId } from '../timeline.ts';

const q = new URLSearchParams(location.search);
const espera = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// o "atlas" desta página é só um fundo claro com um aviso, para a entrega ter para onde ir
const falso = document.getElementById('atlas-falso')!;
falso.style.background = cssRgba(PALETTE.clarao.borda, 1);
falso.style.color = PALETTE.texto.noClaro;
document.body.style.background = PALETTE.preTela.fundo;

const atraso = Number(q.get('atlas') ?? 3000);
const atlas: Promise<AtlasHandle> = q.has('atlasfalha')
  ? espera(300).then(() => Promise.reject(new Error('atlas de mentira: falha ao iniciar')))
  : Promise.resolve({
      whenLoaded: () => espera(atraso),
      warmUp: () => espera(200),
      setRendering: (on: boolean) => {
        falso.dataset.desenhando = String(on);
        falso.style.visibility = on ? 'visible' : 'hidden';
      },
      resetView: () => {},
      theme: q.get('tema') === 'escuro' ? 'escuro' : 'claro',
    } satisfies AtlasHandle);
atlas.catch(() => {}); // a falha é tratada pelo componente

// armazém de formas, com uma falha de propósito quando pedido
const real = createShapeStore(600_000);
const falha = q.get('falha') as ShapeId | null;
const comFalha: ShapeStore = falha ? { ...real, get: (id) => (id === falha ? Promise.reject(new Error(`falha de propósito em ${id}`)) : real.get(id)) } : real;
// ?explosao=antiga: mostra o remanescente anterior, para comparar com o novo
const store: ShapeStore = q.get('explosao') === 'antiga' ? { ...comFalha, get: (id) => (id === 'remanescente' ? Promise.resolve(remanescenteAntigo(Number(q.get('n') ?? 600_000), 31)) : comFalha.get(id)) } : comFalha;

mount(Intro, {
  target: document.getElementById('abertura')!,
  props: {
    mode: q.get('modo') === 'curta' ? 'curta' : 'completa',
    atlas,
    forceWebGL: q.has('webgl'),
    onDone: () => {
      falso.dataset.entregue = 'sim';
    },
    store,
    ...(q.has('n') ? { count: Number(q.get('n')) } : {}),
    startAt: Number(q.get('t') ?? 0),
    startPaused: q.has('pausa'),
    ...(q.has('teto') ? { atlasCapMs: Number(q.get('teto')) } : {}),
  },
});
