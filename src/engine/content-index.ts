/** Tipos e leitura do `content.json` gerado por `npm run content`. Sem dependências: a interface importa daqui. */
export interface Entry {
  key: string;
  nome: string;
  nomeTecnico?: string;
  funcao: string;
  oQueFaz: string;
  /** `bomSaber`: observações que não são sintomas (não dar sintomas, evolução, quando surge, alerta de emergência). */
  problemas: { nome: string; sintomas: string[]; bomSaber?: string[] }[];
  curiosidade?: string;
  /** `false` = parte interna ou conjunto amplo: dá conteúdo, mas não é alvo do mouse fora do foco. */
  alvoDoMouse?: boolean;
  revisado: boolean;
}

export type Via = 'propria' | 'orgao' | 'ancestral' | 'camada' | 'isenta';

export interface ContentJson {
  entries: Record<string, Entry>;
  ids: Record<string, [own: string | null, inherit: string, via: Via, landmark: string | null]>;
  descriptions: Record<string, string>;
  /** Nome em português por nome-base (dicionário escrito à mão, sem revisão de especialista). */
  names?: Record<string, string>;
}

/** De onde vem o nome exibido: da ficha, do dicionário de nomes ou do inglês da fonte. */
export type NameOrigin = 'ficha' | 'traduzido' | 'ingles';

/** Prefixo das áreas de fixação: a peça é a marca no osso, não o músculo (origem × inserção não é afirmada). */
export const ATTACHMENT_PREFIX = 'Área de fixação: ';

export interface Info {
  /** Ficha própria da estrutura (escrita à mão). */
  own: Entry | null;
  /** Nome técnico a mostrar sob o nome da ficha: o da própria ficha, senão o do dicionário quando difere do nome. */
  tecnico: string | null;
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
    if (!row) return { own: null, tecnico: null, inherited: null, via: 'isenta', landmark: null, description: null };
    const [ownKey, inheritKey, via, landmark] = row;
    const own = ownKey ? (this.json.entries[ownKey] ?? null) : null;
    const key = this.baseKeyOf(id);
    const dict = key ? this.json.names?.[key] : undefined;
    // o nome do dicionário só aparece se acrescentar algo: "Apêndice vermiforme" sob "Apêndice", mas não "Osso frontal" sob "Osso frontal (testa)"
    const tecnico = own ? (own.nomeTecnico ?? (dict && !own.nome.toLowerCase().includes(dict.toLowerCase()) ? dict : null)) : null;
    return {
      own,
      tecnico,
      inherited: own ? null : (this.json.entries[inheritKey] ?? null),
      via,
      landmark,
      description: !own && key ? (this.json.descriptions[key] ?? null) : null,
    };
  }

  landmarkOf(id: string): string | null {
    return this.json.ids[id]?.[3] ?? null;
  }

  private owners: Map<string, string[]> | null = null;

  /** Estruturas que têm a ficha `key` como própria (para abrir a ficha de onde uma peça herda o conteúdo). */
  ownersOf(key: string): string[] {
    if (!this.owners) {
      this.owners = new Map();
      for (const [id, row] of Object.entries(this.json.ids)) {
        if (!row[0]) continue;
        const list = this.owners.get(row[0]);
        if (list) list.push(id);
        else this.owners.set(row[0], [id]);
      }
    }
    return this.owners.get(key) ?? [];
  }

  /**
   * Nome em português: o da ficha própria, senão o do dicionário; `null` se só houver o nome técnico em inglês.
   * Áreas de fixação compartilham o nome-base do músculo e nunca têm ficha própria: levam o nome dele com prefixo.
   */
  ptName(id: string, attachment: boolean): { text: string; origem: 'ficha' | 'traduzido' } | null {
    const own = this.json.ids[id]?.[0];
    const ownName = own ? this.json.entries[own]?.nome : undefined;
    if (ownName) return { text: ownName, origem: 'ficha' };
    const key = this.baseKeyOf(id);
    if (!key) return null;
    const translated = this.json.names?.[key];
    if (attachment) {
      const muscle = this.json.entries[key]?.nome;
      const base = muscle ?? translated;
      return base ? { text: ATTACHMENT_PREFIX + base, origem: muscle ? 'ficha' : 'traduzido' } : null;
    }
    return translated ? { text: translated, origem: 'traduzido' } : null;
  }
}
