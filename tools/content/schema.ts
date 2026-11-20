import { slugify } from '../pipeline/names.ts';
import type { Structure } from '../pipeline/types.ts';

/** Um problema comum da estrutura, como aparece no cartão e no painel. */
export interface Problema {
  nome: string;
  /** O que a pessoa sente ou vê, inclusive como o sintoma se comporta ("piora ao subir escadas"). */
  sintomas: string[];
  /**
   * Observações que não são sintomas: não dar sintomas, como evolui, quando costuma surgir, como se descobre, alerta de emergência.
   * Nunca orientação de cuidado ou tratamento.
   */
  bomSaber?: string[];
}

/** Ficha de conteúdo, em linguagem para leigos. Chave = nome-base da estrutura (esquerdo e direito compartilham). */
export interface Entry {
  key: string;
  nome: string;
  nomeTecnico?: string;
  /** Para que serve, em 1 frase. */
  funcao: string;
  oQueFaz: string;
  /** O primeiro aparece no cartão de hover como "um problema comum". */
  problemas: Problema[];
  curiosidade?: string;
  /**
   * `false` = ficha de parte interna (átrio, lobo, ligamento) ou de conjunto amplo (músculos da mão):
   * dá conteúdo, mas fora do foco o mouse continua destacando a parte maior — ou cada peça, se não houver uma.
   */
  alvoDoMouse?: boolean;
  /** Sempre false até revisão por profissional de saúde. */
  revisado: boolean;
}

const hasDigit = /\d|%/;
const RANKING = /\bmais comu(m|ns)\b|\bmais frequentes?\b|\bprincipa(l|is)\b/i;
const TREATMENT = /\b(tratamento|trata-se com|rem[eé]dios?|medicamentos?|tome|tomar|dose|cirurgia resolve|antibi[oó]tico|anti-inflamat[oó]rio)\b/i;
/** Observação escrita como sintoma: ausência de sintoma, evolução espontânea ou alerta de emergência. */
const NOT_A_SYMPTOM =
  /emergência|precisa de avaliação|não d[áa]r? (outros )?sintomas?|nenhum sintoma|\bsem (outros )?sintomas\b|\bcostumam? não\b|\b(some|somem|melhora|melhoram|passa|passam|para) sozinh[oa]s?\b|\bem algu(ns|mas) (dias|semanas|meses)\b/i;

/**
 * Condições que são urgentes pelo próprio nome: o problema precisa trazer, em "bom saber", uma linha de alerta.
 * Sem esta regra o alerta ficava só nas fichas em que alguém lembrou de escrever, e a ausência parecia "não é urgente".
 * Ficam de fora, de propósito, condições crônicas com forma aguda (asma, glaucoma, hérnias, epilepsia).
 */
export const ALERTA_OBRIGATORIO: RegExp[] = [
  /\bAVC\b/,
  /\binfarto\b/i,
  /^Meningite\b/,
  /^Epiglotite\b/,
  /^Descolamento de retina\b/,
  /^Trombose\b/,
  /^Embolia pulmonar\b/,
  /^Dissecção d[ae] aorta\b/,
  /^Aneurisma\b/,
  /^Engasgo\b/,
  /^Apendicite\b/,
  /^Torção do testículo\b/, /^Torção do ovário\b/, /^Gravidez ectópica\b/,
  /^Ruptura do baço\b/,
  /^Traumatismo craniano\b/,
  /^Hematoma subdural\b/,
  /^Compressão por inchaço\b/,
  /^Lesão da medula\b/,
  /^Síndrome da cauda equina\b/,
  /^Obstrução súbita da artéria\b/,
  /^Lesão em fraturas\b/, // lesão de artéria em fratura ou luxação
  /^Costocondrite\b/, // o alerta aqui é sobre a dor no peito que NÃO é costocondrite
];
/** O que conta como linha de alerta. */
export const E_ALERTA = /emergência|avaliação médica/i;

/**
 * Regras de redação das fichas: nos problemas e na função não há números (prevalência não é verificável aqui),
 * nem "mais comum / principal", nem orientação de tratamento; observação vai em "bom saber", não entre os sintomas.
 * Devolve os defeitos (vazio = passa).
 */
export function lintWording(e: Entry): string[] {
  const out: string[] = [];
  const bad = (msg: string, text: string) => out.push(`${e.key}: ${msg} — "${text}"`);
  const strict = [...e.problemas.flatMap((p) => [p.nome, ...p.sintomas, ...(p.bomSaber ?? [])])];
  for (const t of strict) {
    if (hasDigit.test(t)) bad('número em problema, sintoma ou bom saber', t);
    if (RANKING.test(t)) bad('"mais comum/principal" em problema, sintoma ou bom saber', t);
    if (TREATMENT.test(t)) bad('orientação de tratamento', t);
  }
  for (const p of e.problemas) for (const s of p.sintomas) if (NOT_A_SYMPTOM.test(s)) bad('observação entre os sintomas (mova para "bom saber")', s);
  for (const p of e.problemas) {
    if (ALERTA_OBRIGATORIO.some((re) => re.test(p.nome)) && !(p.bomSaber ?? []).some((b) => E_ALERTA.test(b))) bad('falta o alerta de emergência em "bom saber"', p.nome);
  }
  if (RANKING.test(e.funcao) && /risco|problema|doença|causa/i.test(e.funcao)) bad('"principal/mais comum" ligado a risco ou doença na função', e.funcao);
  for (const t of [e.funcao, e.oQueFaz]) if (TREATMENT.test(t)) bad('orientação de tratamento', t);
  return out;
}

/** `sintomas` e `bomSaber` juntos somam pelo menos `itensPorProblema`. */
export const LIMITS = { funcao: 160, oQueFaz: 420, problemas: [1, 6], sintomas: [1, 4], bomSaber: [0, 2], itensPorProblema: 2 } as const;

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
      const extra = p?.bomSaber;
      if (extra !== undefined && (!Array.isArray(extra) || extra.length > LIMITS.bomSaber[1] || !extra.every(isText))) {
        bad(`bomSaber de "${p?.nome}" deve ter até ${LIMITS.bomSaber[1]} itens não vazios`);
      }
      if (!Array.isArray(p?.sintomas) || p.sintomas.length < LIMITS.sintomas[0] || p.sintomas.length > LIMITS.sintomas[1]) {
        bad(`sintomas de "${p?.nome}" deve ter de ${LIMITS.sintomas[0]} a ${LIMITS.sintomas[1]} itens`);
      } else if (!p.sintomas.every(isText)) bad(`sintoma vazio em "${p.nome}"`);
      else if (p.sintomas.length + (Array.isArray(extra) ? extra.length : 0) < LIMITS.itensPorProblema) {
        bad(`sintomas e bomSaber de "${p.nome}" devem somar pelo menos ${LIMITS.itensPorProblema} itens`);
      }
    }
  }
  if (x.alvoDoMouse !== undefined && typeof x.alvoDoMouse !== 'boolean') bad('alvoDoMouse deve ser true ou false');
  if (x.revisado !== false) bad('revisado deve ser false (não houve revisão por profissional de saúde)');
  return errors;
}
