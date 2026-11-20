import { test, expect } from 'vitest';
import { FrameStats } from '../../src/engine/stats.ts';

test('FrameStats: média, p95 e janela móvel de 120 quadros', () => {
  const s = new FrameStats();
  expect(s.fps).toBe(0);
  for (let i = 0; i < 100; i++) s.push(10);
  for (let i = 0; i < 20; i++) s.push(30);
  expect(s.avgMs).toBeCloseTo((100 * 10 + 20 * 30) / 120);
  expect(s.p95Ms).toBe(30);
  expect(s.fps).toBeCloseTo(1000 / s.avgMs);
  for (let i = 0; i < 120; i++) s.push(5);
  expect(s.avgMs).toBe(5);
  expect(s.p95Ms).toBe(5);
  s.reset();
  expect(s.avgMs).toBe(0);
});
