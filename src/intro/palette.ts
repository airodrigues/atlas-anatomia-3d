/**
 * Todas as cores da abertura. Nenhum outro arquivo da abertura escreve cor: para mudar o visual, mude aqui.
 * Números são cores no formato 0xRRGGBB; textos são cores de CSS.
 */
export const PALETTE = {
  /** Fundo do espaço. */
  fundo: 0x03050a,
  /** Pontos de luz ao fundo. */
  estrelasFundo: 0xbfd9ff,
  /** Nuvem de gás: duas cores sorteadas por partícula. */
  nuvem: [0x3355d8, 0xa040b8],
  /** Estrela: jovem, madura e velha; e a cor dos pontos mais quentes no começo e no fim da vida. */
  estrela: [0x6fa8ff, 0xffd870, 0xff5a14],
  estrelaQuente: [0xffffff, 0xffe0a0],
  /** O que sobra da explosão: brasa e filamentos. */
  remanescente: [0xff7a3a, 0x7a5cff],
  remanescenteQuente: 0xfff0d8,
  /** Disco de poeira em volta do Sol. */
  disco: [0xffb060, 0x9a6a4a],
  sol: 0xffe6a0,
  terra: { magma: 0xff6a1a, magmaEscuro: 0x7a1500, magmaQuente: 0xffd27a, oceano: 0x1a5fd0, continente: 0x3fae5a, nuvens: 0xf2f8ff },
  /** Figuras da vida e figura humana: azul, escolhido pelo dono. */
  vida: { poeira: [0x2f4f9a, 0x6a3fb0], escuro: 0x0b3fa8, forma: 0x4fc4ff, quente: 0xf2fbff },
  /** A figura humana durante o clarão final. */
  claraoFigura: { forma: 0xfff1d6, escuro: 0xffe2b0, quente: 0xffffff },
  /** Camada do clarão final (CSS): do centro para a borda. */
  clarao: { centro: '255, 250, 240', meio: '240, 246, 252', borda: '214, 226, 238' },
  texto: { noEscuro: '#e8eef7', noClaro: '#1b2836', sombraNoEscuro: 'rgba(0, 0, 0, 0.6)', sombraNoClaro: 'rgba(255, 255, 255, 0.7)' },
  preTela: { fundo: '#03050a', ponto: '#9fdcff', halo: 'rgba(120, 200, 255, 0.35)' },
  botao: { fundo: 'rgba(120, 160, 220, 0.14)', borda: 'rgba(160, 190, 230, 0.35)' },
} as const;

/** Mistura duas cores 0xRRGGBB (k = 0 → a, k = 1 → b). */
export function mixColor(a: number, b: number, k: number): number {
  const t = Math.min(1, Math.max(0, k));
  const ch = (shift: number) => Math.round(((a >> shift) & 255) + (((b >> shift) & 255) - ((a >> shift) & 255)) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** Escurece uma cor 0xRRGGBB (k = 1 → igual, k = 0 → preto). */
export function dimColor(a: number, k: number): number {
  return mixColor(0, a, k);
}

/** Cor de CSS a partir de um trio "r, g, b" da paleta e de uma opacidade. */
export function cssRgba(triplet: string, alpha: number): string {
  return `rgba(${triplet}, ${Math.min(1, Math.max(0, alpha)).toFixed(3)})`;
}
