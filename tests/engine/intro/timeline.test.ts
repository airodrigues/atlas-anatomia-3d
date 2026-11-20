// tests/engine/intro/timeline.test.ts
import { expect, test } from 'vitest';
import { DURATION, FLASH_START, SEGMENTS, frameAt, shortFrameAt, SHORT_FORM } from '../../../src/intro/timeline.ts';

test('cada instante cai no ato certo, com a frase do design', () => {
  expect(frameAt(0).act).toBe('nuvem');
  expect(frameAt(5).caption).toBe('No início, havia apenas nuvens de gás.');
  expect(frameAt(15).caption).toBe('Nasce uma estrela gigante. Dentro dela se formam carbono, oxigênio e ferro.');
  expect(frameAt(25).caption).toBe('Ela explode e espalha esses elementos pelo espaço.');
  expect(frameAt(40).caption).toBe('Dessa poeira nascem o Sol e a Terra.');
  expect(frameAt(50).caption).toBe('A vida começa no mar e se transforma.');
  expect(frameAt(67).caption).toBe('Somos feitos de poeira de estrelas.');
  expect(frameAt(DURATION).act).toBe('amanhecer');
});

test('o contador bate nas datas do design e nunca volta no tempo', () => {
  expect(frameAt(0).counter).toBe('há 13,8 bilhões de anos');
  expect(frameAt(10).counter).toBe('há 13,5 bilhões de anos');
  expect(frameAt(32).counter).toBe('há 4,6 bilhões de anos');
  expect(frameAt(45).counter).toBe('há 3,5 bilhões de anos'); // parado enquanto a célula se forma (44–45,6 s)
  expect(frameAt(49.2).counter).toBe('há 520 milhões de anos');
  expect(frameAt(52.8).counter).toBe('há 375 milhões de anos');
  expect(frameAt(56.4).counter).toBe('há 210 milhões de anos');
  expect(frameAt(60).counter).toBe('há 7 milhões de anos');
  expect(frameAt(63.6).counter).toBe('há 300 mil anos');
  expect(frameAt(FLASH_START).counter).toBe('Hoje');
  let anterior = Infinity;
  for (let t = 0; t <= DURATION; t += 0.1) {
    const y = frameAt(t).yearsAgo;
    expect(y).toBeLessThanOrEqual(anterior);
    anterior = y;
  }
});

test('segunda linha: idade da estrela no ato 2 e rótulo da forma no ato 5', () => {
  expect(frameAt(10).counter2).toBe('idade da estrela: 0,0 milhões de anos');
  expect(frameAt(19.99).counter2).toBe('idade da estrela: 10,0 milhões de anos');
  expect(frameAt(20).counter2).toBe(''); // em 20 s já é o ato da explosão
  expect(frameAt(46).counter2).toBe('Primeiras células');
  expect(frameAt(50).counter2).toBe('Peixes');
  expect(frameAt(53).counter2).toBe('Os primeiros a andar em terra');
  expect(frameAt(57).counter2).toBe('Mamíferos');
  expect(frameAt(61).counter2).toBe('Ancestrais que andam em pé');
  expect(frameAt(64).counter2).toBe('Homo sapiens');
  expect(frameAt(5).counter2).toBe('');
});

test('as transições encadeiam as onze formas sem buraco nem sobreposição', () => {
  expect(SEGMENTS.map((s) => s.to)).toEqual(['estrela', 'remanescente', 'disco', 'terra', 'celula', 'peixe', 'tetrapode', 'mamifero', 'ancestral', 'humano']);
  expect(SEGMENTS[0]!.from).toBe('nuvem');
  for (let i = 1; i < SEGMENTS.length; i++) {
    expect(SEGMENTS[i]!.from).toBe(SEGMENTS[i - 1]!.to);
    expect(SEGMENTS[i]!.start).toBeGreaterThanOrEqual(SEGMENTS[i - 1]!.end);
  }
  const f = frameAt(48.4); // meio da transição célula → peixe
  expect([f.from, f.to]).toEqual(['celula', 'peixe']);
  expect(f.mix).toBeGreaterThan(0);
  expect(f.mix).toBeLessThan(1);
  expect(frameAt(50).mix).toBe(1);
});

test('clarão só no fim; versão curta espera o atlas', () => {
  expect(frameAt(67.9).flash).toBe(0);
  expect(frameAt(68.7).flash).toBeGreaterThan(0);
  expect(shortFrameAt(SHORT_FORM, null).mix).toBe(1);
  expect(shortFrameAt(30, null).flash).toBe(0);          // atlas ainda não pronto: só respira
  expect(shortFrameAt(30.7, 30).flash).toBeGreaterThan(0);
  expect(shortFrameAt(0.5, null).counter).toBe('Hoje');
  expect([shortFrameAt(0.5, null).from, shortFrameAt(0.5, null).to]).toEqual(['poeira-humano', 'humano']);
});
