// tests/engine/intro/palette.test.ts
import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('nenhuma cor escrita fora de palette.ts', () => {
  const cor = /\b0x[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{6}\b|rgba?[(]/; // seis dígitos exatos: não acusa constantes de 32 bits como a do gerador com semente
  const arquivos = readdirSync('src/intro').filter((f) => /[.](ts|svelte)$/.test(f) && f !== 'palette.ts');
  for (const f of arquivos) expect(cor.test(readFileSync('src/intro/' + f, 'utf8')), f).toBe(false);
});
