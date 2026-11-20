// Página de desenvolvimento da abertura (fase 1): monta o componente com um atlas de mentira.
// Parâmetros: ?modo=completa|curta · ?atlas=<ms de atraso do atlas> · ?teto=<ms de espera na pré-tela> · ?atlasfalha ·
//   ?falha=<forma que falha ao carregar> · ?webgl · ?t=<segundos> · ?pausa · ?n=<partículas>
import { mount } from 'svelte';
import Intro, { type AtlasHandle } from '../Intro.svelte';
import { cssRgba, PALETTE } from '../palette.ts';
import { createShapeStore, type ShapeStore } from '../shape-store.ts';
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
const real = createShapeStore(600_000, undefined, q.get('corpo') === 'feminino' ? 'f' : 'm');
const falha = q.get('falha') as ShapeId | null;
const store: ShapeStore = falha ? { ...real, get: (id) => (id === falha ? Promise.reject(new Error(`falha de propósito em ${id}`)) : real.get(id)) } : real;

// ?som=teste: trilha de teste (um acorde grave gerado aqui mesmo), para experimentar o botão "Ativar som" sem o arquivo de verdade
function trilhaDeTeste(): string {
  const taxa = 11025, n = taxa * 75;
  const wav = new DataView(new ArrayBuffer(44 + n));
  const txt = (o: number, s: string): void => { for (let i = 0; i < s.length; i++) wav.setUint8(o + i, s.charCodeAt(i)); };
  txt(0, 'RIFF'); wav.setUint32(4, 36 + n, true); txt(8, 'WAVEfmt '); wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 1, true);
  wav.setUint32(24, taxa, true); wav.setUint32(28, taxa, true); wav.setUint16(32, 1, true); wav.setUint16(34, 8, true); txt(36, 'data'); wav.setUint32(40, n, true);
  for (let i = 0; i < n; i++) {
    const s = i / taxa;
    const v = Math.sin(s * 6.283 * 110) * 0.5 + Math.sin(s * 6.283 * 165) * 0.3 + Math.sin(s * 6.283 * 220.5) * 0.2;
    wav.setUint8(44 + i, 128 + Math.round(v * 60 * (0.6 + 0.4 * Math.sin(s * 0.8))));
  }
  return URL.createObjectURL(new Blob([wav.buffer], { type: 'audio/wav' }));
}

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
    // ?som=teste: acorde gerado · ?som=nenhum: arquivo que não existe · sem o parâmetro: public/intro/musica.mp3
    ...(q.get('som') === 'teste' ? { musicUrl: trilhaDeTeste() } : q.get('som') === 'nenhum' ? { musicUrl: '/intro/nao-existe.mp3' } : {}),
    ...(q.has('n') ? { count: Number(q.get('n')) } : {}),
    startAt: Number(q.get('t') ?? 0),
    startPaused: q.has('pausa'),
    ...(q.has('teto') ? { atlasCapMs: Number(q.get('teto')) } : {}),
  },
});
