import { expect, test } from 'vitest';
import { markSeen, resolveIntroMode } from '../../../src/intro/intro-state.ts';

test('ordem de precedência do modo', () => {
  expect(resolveIntroMode('', null, false)).toBe('completa');
  expect(resolveIntroMode('', 'vista', false)).toBe('curta');
  expect(resolveIntroMode('', null, true)).toBe('curta');
  expect(resolveIntroMode('', 'desligada', false)).toBe('desligada');
  expect(resolveIntroMode('?abertura', 'vista', true)).toBe('completa');
  expect(resolveIntroMode('?abertura', 'desligada', false)).toBe('completa'); // os testes da abertura passam por cima do desligamento compartilhado
  expect(resolveIntroMode('?semabertura&abertura', null, false)).toBe('desligada');
  expect(resolveIntroMode('?webgl', 'lixo', false)).toBe('completa');
});

test('o lembrete não apaga o desligamento', () => {
  const mem = new Map<string, string>();
  const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
  markSeen(storage);
  expect(mem.get('atlas.abertura')).toBe('vista');
  mem.set('atlas.abertura', 'desligada');
  markSeen(storage);
  expect(mem.get('atlas.abertura')).toBe('desligada');
});
