/**
 * Decide qual versão da abertura tocar e lembra que ela já foi vista.
 * `completa`: primeira visita · `curta`: quem volta ou pediu menos movimento · `desligada`: nada é carregado.
 */
export type IntroMode = 'completa' | 'curta' | 'desligada';

/** Valores guardados: 'vista' (já assistiu) ou 'desligada' (usado pelos testes do atlas). */
export const INTRO_STORAGE_KEY = 'atlas.abertura';

export function resolveIntroMode(search: string, stored: string | null, reducedMotion: boolean): IntroMode {
  const q = new URLSearchParams(search);
  if (q.has('semabertura')) return 'desligada';
  if (q.has('abertura')) return 'completa';
  if (stored === 'desligada') return 'desligada';
  if (reducedMotion) return 'curta';
  if (stored === 'vista') return 'curta';
  return 'completa';
}

/** Grava 'vista'. Não sobrescreve 'desligada'. Sem armazenamento disponível (janela privada), não faz nada. */
export function markSeen(storage?: Pick<Storage, 'getItem' | 'setItem'>): void {
  try {
    const s = storage ?? localStorage;
    if (s.getItem(INTRO_STORAGE_KEY) === 'desligada') return;
    s.setItem(INTRO_STORAGE_KEY, 'vista');
  } catch {
    // sem armazenamento: a abertura completa só toca de novo na próxima visita
  }
}
