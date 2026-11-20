import { test, expect } from 'vitest';
import { Picker } from '../../src/engine/picking.ts';
import { deferred, flush } from './helpers.ts';

test('uma leitura por vez; só o pedido mais recente é atendido', async () => {
  const calls: [number, number][] = [];
  const gate = deferred<number>();
  const p = new Picker((x, y) => {
    calls.push([x, y]);
    return calls.length === 1 ? gate.promise : Promise.resolve(7);
  });
  const got: number[] = [];
  p.onResult((g) => got.push(g));

  p.request(1, 1);
  p.update();
  p.request(2, 2);
  p.request(3, 3);
  p.update();
  expect(calls).toEqual([[1, 1]]); // ainda em voo: nada novo é lido

  gate.resolve(5);
  await flush();
  p.update();
  await flush();
  expect(calls).toEqual([[1, 1], [3, 3]]); // (2,2) nunca é lido
  expect(got).toEqual([7]); // o resultado de (1,1) ficou obsoleto
});

test('sem pedido novo, o resultado em voo vale', async () => {
  const p = new Picker(async () => 42);
  const got: number[] = [];
  p.onResult((g) => got.push(g));
  p.request(1, 1);
  p.update();
  await flush();
  p.update(); // nada pendente: não lê de novo
  await flush();
  expect(got).toEqual([42]);
});

test('cancel emite 0 e descarta a leitura em voo', async () => {
  const gate = deferred<number>();
  const p = new Picker(() => gate.promise);
  const got: number[] = [];
  p.onResult((g) => got.push(g));
  p.request(1, 1);
  p.update();
  p.cancel();
  gate.resolve(9);
  await flush();
  expect(got).toEqual([0]);
});

test('falha na leitura não trava as próximas', async () => {
  let n = 0;
  const p = new Picker(() => (n++ === 0 ? Promise.reject(new Error('gpu')) : Promise.resolve(3)));
  const got: number[] = [];
  p.onResult((g) => got.push(g));
  p.request(1, 1);
  p.update();
  await flush();
  p.request(2, 2);
  p.update();
  await flush();
  expect(got).toEqual([3]);
});
