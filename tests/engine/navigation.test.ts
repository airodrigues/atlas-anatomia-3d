import { test, expect } from 'vitest';
import { Navigation } from '../../src/engine/navigation.ts';

// corpo → heart (parte reconhecível) → lv (peça) ; femur (peça e parte) ; nerve (peça sem parte)
const parent: Record<string, string | null> = { heart: null, lv: 'heart', valve: 'lv', femur: null, nerve: null };
const landmark: Record<string, string | null> = { heart: 'heart', lv: 'heart', valve: 'heart', femur: 'femur', nerve: null };
const make = () =>
  new Navigation({
    landmarkOf: (id) => landmark[id] ?? null,
    isInside: (id, anc) => {
      for (let x: string | null = id; x; x = parent[x] ?? null) if (x === anc) return true;
      return false;
    },
  });

test('fora do foco, o alvo é a parte reconhecível; sem parte, a própria peça', () => {
  const nav = make();
  expect(nav.targetFor('lv')).toBe('heart');
  expect(nav.targetFor('femur')).toBe('femur');
  expect(nav.targetFor('nerve')).toBe('nerve');
  expect(nav.targetFor(null)).toBeNull();
});

test('dentro do foco, o alvo é a peça; fora dele continua sendo a parte', () => {
  const nav = make();
  nav.focus('heart');
  expect(nav.current).toBe('heart');
  expect(nav.targetFor('lv')).toBe('lv');
  expect(nav.targetFor('valve')).toBe('valve');
  expect(nav.targetFor('femur')).toBe('femur');
});

test('focar algo dentro do foco empilha; fora, troca; back e home desfazem', () => {
  const nav = make();
  const seen: string[] = [];
  nav.onChange(() => seen.push(nav.path.join('>') || '(corpo)'));
  nav.focus('heart');
  nav.focus('lv');
  expect(nav.path).toEqual(['heart', 'lv']);
  nav.focus('lv'); // repetido: nada muda
  nav.back();
  expect(nav.path).toEqual(['heart']);
  nav.focus('femur');
  expect(nav.path).toEqual(['femur']);
  nav.back();
  expect(nav.path).toEqual([]);
  nav.back(); // na raiz: não quebra nem avisa
  nav.focus('heart');
  nav.focus('lv');
  nav.home();
  expect(nav.current).toBeNull();
  expect(seen).toEqual(['heart', 'heart>lv', 'heart', 'femur', '(corpo)', 'heart', 'heart>lv', '(corpo)']);
});

test('goTo corta a trilha num nível', () => {
  const nav = make();
  nav.focus('heart');
  nav.focus('lv');
  nav.focus('valve');
  nav.goTo(0);
  expect(nav.path).toEqual(['heart']);
});
