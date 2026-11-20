/** Tipos e leitura do `content.json` gerado por `npm run content`. Sem dependências: a interface importa daqui. */
export interface Entry {
  key: string;
  nome: string;
  nomeTecnico?: string;
  funcao: string;
  oQueFaz: string;
  problemas: { nome: string; sintomas: string[] }[];
  curiosidade?: string;
  revisado: boolean;
}

export type Via = 'propria' | 'orgao' | 'ancestral' | 'camada' | 'isenta';

export interface ContentJson {
  entries: Record<string, Entry>;
  ids: Record<string, [own: string | null, inherit: string, via: Via, landmark: string | null]>;
  descriptions: Record<string, string>;
}

export interface Info {
  /** Ficha própria da estrutura (escrita à mão). */
  own: Entry | null;
  /** Ficha que responde por ela quando não tem a própria (órgão, ancestral ou reserva da camada). */
  inherited: Entry | null;
  via: Via;
  /** Parte reconhecível a que pertence. */
  landmark: string | null;
  /** Descrição automática (Wikipédia via Z-Anatomy, tradução automática) — só para o painel, sempre marcada. */
  description: string | null;
}

export class ContentIndex {
  constructor(
    private readonly json: ContentJson,
    private readonly baseKeyOf: (id: string) => string | null,
  ) {}

  info(id: string): Info {
    const row = this.json.ids[id];
    if (!row) return { own: null, inherited: null, via: 'isenta', landmark: null, description: null };
    const [ownKey, inheritKey, via, landmark] = row;
    const own = ownKey ? (this.json.entries[ownKey] ?? null) : null;
    const key = this.baseKeyOf(id);
    return {
      own,
      inherited: own ? null : (this.json.entries[inheritKey] ?? null),
      via,
      landmark,
      description: !own && key ? (this.json.descriptions[key] ?? null) : null,
    };
  }

  landmarkOf(id: string): string | null {
    return this.json.ids[id]?.[3] ?? null;
  }

  /** Nome a exibir: o da ficha própria (português, escrito à mão) ou `null` se só houver o nome técnico. */
  manualName(id: string): string | null {
    const own = this.json.ids[id]?.[0];
    return own ? (this.json.entries[own]?.nome ?? null) : null;
  }
}
