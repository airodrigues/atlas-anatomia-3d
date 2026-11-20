import { test, expect } from 'vitest';
import { ContentIndex, type ContentJson, type Entry } from '../../src/engine/content-index.ts';
import { withSide } from '../../src/ui/names.ts';

const entry = (key: string, nome: string): Entry => ({
  key, nome, funcao: 'Faz algo.', oQueFaz: 'Explica.', problemas: [{ nome: 'P', sintomas: ['a', 'b'] }], revisado: false,
});

const json: ContentJson = {
  entries: { liver: entry('liver', 'Fígado'), 'biceps-brachii-muscle': entry('biceps-brachii-muscle', 'Bíceps'), '@arteries': entry('@arteries', 'Artérias') },
  ids: {
    liver: ['liver', 'liver', 'propria', 'liver'],
    'deep-femoral-artery-l': [null, '@arteries', 'camada', null],
    'x-l': [null, '@arteries', 'camada', null],
    'biceps-brachii-muscle-o-l': [null, 'biceps-brachii-muscle', 'ancestral', null],
    'anconeus-muscle-o-l': [null, '@arteries', 'camada', null],
    'mystery-o-l': [null, '@arteries', 'camada', null],
  },
  descriptions: {},
  names: { 'deep-femoral-artery': 'Artéria femoral profunda', 'anconeus-muscle': 'Músculo ancôneo' },
};
const keys: Record<string, string> = {
  liver: 'liver', 'deep-femoral-artery-l': 'deep-femoral-artery', 'x-l': 'x', 'biceps-brachii-muscle-o-l': 'biceps-brachii-muscle',
  'anconeus-muscle-o-l': 'anconeus-muscle', 'mystery-o-l': 'mystery',
};
const index = new ContentIndex(json, (id) => keys[id] ?? null);

test('nome em português: ficha, depois dicionário; sem nenhum dos dois, fica o inglês', () => {
  expect(index.ptName('liver', false)).toEqual({ text: 'Fígado', origem: 'ficha' });
  expect(index.ptName('deep-femoral-artery-l', false)).toEqual({ text: 'Artéria femoral profunda', origem: 'traduzido' });
  expect(index.ptName('x-l', false)).toBeNull();
  expect(index.ptName('desconhecido', false)).toBeNull();
});

test('área de fixação: leva o nome do músculo com prefixo, nunca o nome puro do músculo', () => {
  expect(index.ptName('biceps-brachii-muscle-o-l', true)).toEqual({ text: 'Área de fixação: Bíceps', origem: 'ficha' });
  expect(index.ptName('anconeus-muscle-o-l', true)).toEqual({ text: 'Área de fixação: Músculo ancôneo', origem: 'traduzido' });
  expect(index.ptName('mystery-o-l', true)).toBeNull();
});

test('conteúdo antigo sem o mapa de nomes continua funcionando', () => {
  const old = new ContentIndex({ ...json, names: undefined }, (id) => keys[id] ?? null);
  expect(old.ptName('deep-femoral-artery-l', false)).toBeNull();
  expect(old.ptName('liver', false)?.text).toBe('Fígado');
});

test('lado: sufixo neutro, e nada de sufixo quando o nome já diz o lado', () => {
  expect(withSide('Patela', 'l')).toBe('Patela (lado esquerdo)');
  expect(withSide('Artéria femoral profunda', 'r')).toBe('Artéria femoral profunda (lado direito)');
  expect(withSide('Fígado', null)).toBe('Fígado');
  expect(withSide('Artéria testicular direita', 'r')).toBe('Artéria testicular direita');
  expect(withSide('Lobo superior do pulmão esquerdo', 'l')).toBe('Lobo superior do pulmão esquerdo');
});
