import { slugify } from '../pipeline/names.ts';
import type { Structure } from '../pipeline/types.ts';

/** Ficha de conteúdo, em linguagem para leigos. Chave = nome-base da estrutura (esquerdo e direito compartilham). */
export interface Entry {
  key: string;
  nome: string;
  nomeTecnico?: string;
  /** Para que serve, em 1 frase. */
  funcao: string;
  oQueFaz: string;
  /** O primeiro aparece no cartão de hover como "um problema comum". */
  problemas: { nome: string; sintomas: string[] }[];
  curiosidade?: string;
  /** Sempre false até revisão por profissional de saúde. */
  revisado: boolean;
}

export const LIMITS = { funcao: 160, oQueFaz: 420, problemas: [1, 6], sintomas: [2, 4] } as const;

export const baseKey = (s: Pick<Structure, 'base'>): string => slugify(s.base, null);

const isText = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;

/** Devolve a lista de defeitos da ficha (vazia = válida). */
export function validateEntry(e: unknown): string[] {
  const errors: string[] = [];
  const x = (e ?? {}) as Partial<Entry>;
  const id = isText(x.key) ? x.key : '(sem key)';
  const bad = (msg: string) => errors.push(`${id}: ${msg}`);
  if (!isText(x.key)) bad('key ausente');
  if (!isText(x.nome)) bad('nome ausente');
  if (!isText(x.funcao)) bad('funcao ausente');
  else if (x.funcao.length > LIMITS.funcao) bad(`funcao com ${x.funcao.length} caracteres (máx. ${LIMITS.funcao})`);
  if (!isText(x.oQueFaz)) bad('oQueFaz ausente');
  else if (x.oQueFaz.length > LIMITS.oQueFaz) bad(`oQueFaz com ${x.oQueFaz.length} caracteres (máx. ${LIMITS.oQueFaz})`);
  if (!Array.isArray(x.problemas) || x.problemas.length < LIMITS.problemas[0] || x.problemas.length > LIMITS.problemas[1]) {
    bad(`problemas deve ter de ${LIMITS.problemas[0]} a ${LIMITS.problemas[1]} itens`);
  } else {
    for (const p of x.problemas) {
      if (!isText(p?.nome)) bad('problema sem nome');
      if (!Array.isArray(p?.sintomas) || p.sintomas.length < LIMITS.sintomas[0] || p.sintomas.length > LIMITS.sintomas[1]) {
        bad(`sintomas de "${p?.nome}" deve ter de ${LIMITS.sintomas[0]} a ${LIMITS.sintomas[1]} itens`);
      } else if (!p.sintomas.every(isText)) bad(`sintoma vazio em "${p.nome}"`);
    }
  }
  if (x.revisado !== false) bad('revisado deve ser false (não houve revisão por profissional de saúde)');
  return errors;
}
