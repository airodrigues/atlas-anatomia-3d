import type { Layer, Structure } from '../pipeline/types.ts';
import { baseKey, type Entry } from './schema.ts';

export type Via = 'propria' | 'orgao' | 'ancestral' | 'camada' | 'isenta';

export interface Resolved {
  /** Chave da ficha própria, se houver. */
  own: string | null;
  /** Chave da ficha que responde por esta estrutura ('' se isenta). */
  inherit: string;
  via: Via;
  /** Parte reconhecível: a própria estrutura ou o ancestral mais próximo com ficha própria. */
  landmark: string | null;
}

/** Vasos, nervos, linfonodos e membranas "de um órgão" herdam a ficha desse órgão. */
const ORGAN_RULES: [RegExp, string][] = [
  [/hepatic|\bliver\b/i, 'liver'],
  [/\brenal\b|kidney/i, 'kidney'],
  [/\bgastr(ic|o)|stomach/i, 'stomach'], // limite de palavra: "epigastric" (parede do abdome) não é do estômago
  [/splenic|spleen/i, 'spleen'],
  [/pulmonary|\blung|bronch/i, 'lungs'],
  [/coronary|cardiac|\bheart\b/i, 'heart'],
  [/cerebr|cerebell/i, 'brain'],
  [/pancrea/i, 'pancreas'],
  [/thyroid/i, 'thyroid-gland'],
];
const ORGAN_RULE_LAYERS: ReadonlySet<Layer> = new Set(['arteries', 'veins', 'nerves', 'lymph', 'membranes']);

/**
 * Camadas em que "filho de uma malha" significa RAMO, não parte (a artéria dorsal do pé está sob a femoral).
 * Nelas, uma peça só pertence a uma parte reconhecível se chegar até ela passando apenas por grupos.
 */
export const BRANCH_LAYERS: ReadonlySet<Layer> = new Set(['arteries', 'veins', 'nerves']);

/** Camada isenta: planos e linhas de referência não são partes do corpo. */
export const EXEMPT_LAYER: Layer = 'references';

export function resolveContent(structures: Structure[], entries: Map<string, Entry>): Map<string, Resolved> {
  const byId = new Map(structures.map((s) => [s.id, s]));
  /** Chave da ficha própria: áreas de fixação nunca têm ficha própria (a chave delas é a do músculo). */
  const ownKey = (s: Structure): string | null => {
    const k = baseKey(s);
    return !s.attachment && entries.has(k) ? k : null;
  };
  const ancestors = (s: Structure): Structure[] => {
    const chain: Structure[] = [];
    for (let p = s.parent ? byId.get(s.parent) : undefined; p; p = p.parent ? byId.get(p.parent) : undefined) chain.push(p);
    return chain;
  };

  /**
   * Alvo do mouse: estrutura com ficha própria que não foi marcada como parte interna ou conjunto amplo.
   * Uma ficha com `alvoDoMouse: false` dá conteúdo, mas não muda o que acende fora do foco.
   */
  const isTarget = (s: Structure): boolean => {
    const k = ownKey(s);
    return !!k && entries.get(k)!.alvoDoMouse !== false;
  };

  const out = new Map<string, Resolved>();
  for (const s of structures) {
    if (s.layer === EXEMPT_LAYER) {
      out.set(s.id, { own: null, inherit: '', via: 'isenta', landmark: null });
      continue;
    }
    const own = ownKey(s);
    const chain = ancestors(s);
    const nearest = chain.find((a) => ownKey(a));
    // parte reconhecível: em camadas de ramos, a subida para no primeiro ancestral que é malha (sem ser alvo)
    let part: Structure | undefined;
    if (BRANCH_LAYERS.has(s.layer)) {
      for (const a of chain) {
        if (isTarget(a)) {
          // o caminho até aqui só passou por grupos; o dono também precisa ser um grupo
          // (se for uma malha, a peça é um ramo dela, não uma parte)
          part = a.isGroup ? a : undefined;
          break;
        }
        if (!a.isGroup) break;
      }
    } else part = chain.find(isTarget);
    const landmark = own && isTarget(s) ? s.id : (part?.id ?? null);

    if (own) {
      out.set(s.id, { own, inherit: own, via: 'propria', landmark });
      continue;
    }
    if (s.attachment && entries.has(baseKey(s))) {
      out.set(s.id, { own: null, inherit: baseKey(s), via: 'ancestral', landmark });
      continue;
    }
    const organ = ORGAN_RULE_LAYERS.has(s.layer) ? ORGAN_RULES.find(([re, key]) => re.test(s.base) && entries.has(key))?.[1] : undefined;
    if (organ) {
      out.set(s.id, { own: null, inherit: organ, via: 'orgao', landmark });
      continue;
    }
    if (nearest) {
      out.set(s.id, { own: null, inherit: ownKey(nearest)!, via: 'ancestral', landmark });
      continue;
    }
    const reserve = `@${s.layer}`;
    if (!entries.has(reserve)) throw new Error(`Falta a ficha de reserva ${reserve} (estrutura ${s.id})`);
    out.set(s.id, { own: null, inherit: reserve, via: 'camada', landmark });
  }
  return out;
}
