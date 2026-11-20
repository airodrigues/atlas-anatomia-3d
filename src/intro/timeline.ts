import { formatYearsAgo } from './counter-format.ts';

/**
 * Linha do tempo da abertura: dado um instante (em segundos), diz o que está na tela.
 * Lógica pura — não sabe nada de desenho. Tempos, frases e datas vêm do design (§6).
 */
export type ActId = 'nuvem' | 'estrela' | 'explosao' | 'sol-terra' | 'vida' | 'amanhecer';
export type ShapeId = 'nuvem' | 'estrela' | 'remanescente' | 'disco' | 'terra' | 'celula' | 'peixe' | 'tetrapode' | 'mamifero' | 'ancestral' | 'humano' | 'poeira-humano';

/** Transição entre duas formas; depois de `end` a forma `to` fica parada até a próxima. */
export interface Segment {
  from: ShapeId;
  to: ShapeId;
  start: number;
  end: number;
}

export interface Frame {
  act: ActId;
  /** Progresso dentro do ato, 0–1. */
  local: number;
  /** Formas do trecho atual e progresso da transição, 0–1 (1 = forma `to` parada). */
  from: ShapeId;
  to: ShapeId;
  mix: number;
  yearsAgo: number;
  counter: string;
  /** Segunda linha: idade da estrela no ato 2, rótulo da forma no ato 5, senão ''. */
  counter2: string;
  caption: string;
  /** 0–1: força do clarão final. */
  flash: number;
}

export const DURATION = 71;
/** Início do clarão final. */
export const FLASH_START = 68;
/** Tempo que o clarão leva para cobrir a tela. */
export const FLASH_RISE = 1.4;
/** Instante em que o atlas assume por trás do clarão. */
export const HANDOFF = FLASH_START + FLASH_RISE;
/** Versão curta: tempo para a figura humana se formar a partir da poeira. */
export const SHORT_FORM = 1.6;

/** Atos como intervalos [início, fim); só o último inclui o fim. */
export const ACTS: readonly { id: ActId; start: number; end: number; caption: string }[] = [
  { id: 'nuvem', start: 0, end: 10, caption: 'No início, havia apenas nuvens de gás.' },
  { id: 'estrela', start: 10, end: 20, caption: 'Nasce uma estrela gigante. Dentro dela se formam carbono, oxigênio e ferro.' },
  { id: 'explosao', start: 20, end: 32, caption: 'Ela explode e espalha esses elementos pelo espaço.' },
  { id: 'sol-terra', start: 32, end: 44, caption: 'Dessa poeira nascem o Sol e a Terra.' },
  { id: 'vida', start: 44, end: 66, caption: 'A vida começa no mar e se transforma.' },
  { id: 'amanhecer', start: 66, end: DURATION, caption: 'Somos feitos de poeira de estrelas.' },
];

/** Cada forma da escada da vida leva este tempo para se formar. */
const FORM = 1.6;
/** Formas da escada da vida: quando começam a se formar e o rótulo que aparece. */
export const LIFE: readonly { shape: ShapeId; start: number; label: string }[] = [
  { shape: 'celula', start: 44, label: 'Primeiras células' },
  { shape: 'peixe', start: 47.6, label: 'Peixes' },
  { shape: 'tetrapode', start: 51.2, label: 'Os primeiros a andar em terra' },
  { shape: 'mamifero', start: 54.8, label: 'Mamíferos' },
  { shape: 'ancestral', start: 58.4, label: 'Ancestrais que andam em pé' },
  { shape: 'humano', start: 62, label: 'Homo sapiens' },
];

export const SEGMENTS: readonly Segment[] = [
  { from: 'nuvem', to: 'estrela', start: 6, end: 10.5 },
  { from: 'estrela', to: 'remanescente', start: 20, end: 24 },
  { from: 'remanescente', to: 'disco', start: 30, end: 34 },
  { from: 'disco', to: 'terra', start: 37, end: 41 },
  ...LIFE.map((f, i) => ({ from: i === 0 ? ('terra' as ShapeId) : LIFE[i - 1]!.shape, to: f.shape, start: f.start, end: f.start + FORM })),
];

/** Âncoras do contador: [instante, anos atrás]. Entre elas, interpolação no logaritmo; no último trecho, linear. */
const YEARS: readonly (readonly [number, number])[] = [
  [0, 13.8e9],
  [10, 13.5e9],
  [20, 13.49e9],
  [32, 4.6e9],
  [44, 3.5e9],
  [45.6, 3.5e9],
  [49.2, 520e6],
  [52.8, 375e6],
  [56.4, 210e6],
  [60, 7e6],
  [63.6, 300e3],
  [FLASH_START, 0],
];

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

function yearsAt(t: number): number {
  for (let i = YEARS.length - 2; i >= 0; i--) {
    const [t0, y0] = YEARS[i]!;
    if (t < t0) continue;
    const [t1, y1] = YEARS[i + 1]!;
    const k = clamp01((t - t0) / (t1 - t0));
    if (k === 0) return y0;
    if (y1 === 0) return y0 * (1 - k);
    return Math.exp(Math.log(y0) + (Math.log(y1) - Math.log(y0)) * k);
  }
  return YEARS[0]![1];
}

const CAPTION_END = ACTS[ACTS.length - 1]!.caption;

export function frameAt(time: number): Frame {
  const t = Math.min(DURATION, Math.max(0, time));
  const act = ACTS.find((a) => t < a.end) ?? ACTS[ACTS.length - 1]!;
  let seg = SEGMENTS[0]!;
  for (const s of SEGMENTS) if (t >= s.start) seg = s;
  const yearsAgo = yearsAt(t);
  let counter2 = '';
  if (act.id === 'estrela') counter2 = `idade da estrela: ${(((t - act.start) / (act.end - act.start)) * 10).toFixed(1).replace('.', ',')} milhões de anos`;
  else if (t < FLASH_START) {
    // o rótulo troca no meio da transição, quando a forma nova já domina a tela
    for (const f of LIFE) if (t >= f.start + FORM / 2) counter2 = f.label;
  }
  return {
    act: act.id,
    local: clamp01((t - act.start) / (act.end - act.start)),
    from: seg.from,
    to: seg.to,
    mix: clamp01((t - seg.start) / (seg.end - seg.start)),
    yearsAgo,
    counter: formatYearsAgo(yearsAgo),
    counter2,
    caption: act.caption,
    flash: clamp01((t - FLASH_START) / FLASH_RISE),
  };
}

/**
 * Versão curta (quem volta, "Pular", menos movimento): a figura humana se forma da poeira, respira enquanto
 * espera o atlas e então vem o clarão. `flashAt` = instante em que o clarão começa; null = ainda esperando.
 */
export function shortFrameAt(time: number, flashAt: number | null): Frame {
  const t = Math.max(0, time);
  return {
    act: 'amanhecer',
    local: clamp01(t / SHORT_FORM),
    from: 'poeira-humano',
    to: 'humano',
    mix: clamp01(t / SHORT_FORM),
    yearsAgo: 0,
    counter: 'Hoje',
    counter2: '',
    caption: CAPTION_END,
    flash: flashAt === null ? 0 : clamp01((t - flashAt) / FLASH_RISE),
  };
}
