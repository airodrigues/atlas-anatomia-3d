/**
 * Nomes em português das peças: dicionário escrito à mão (`content/pt-BR/nomes/*.json`), três regras mecânicas
 * e uma lista de exceções que ficam em inglês. As verificações pegam deslize de digitação; não dizem se o termo está certo.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../pipeline/config.ts';
import { slugify } from '../pipeline/names.ts';
import type { Structure } from '../pipeline/types.ts';
import { baseKey, type Entry } from './schema.ts';

export const NAMES_DIR = join(ROOT, 'content', 'pt-BR', 'nomes');
export const KEEP_FILE = '_manter-em-ingles.json';

export interface NameRow {
  en: string;
  pt: string;
  file: string;
}
export interface KeepRow {
  en: string;
  motivo: string;
  file: string;
}
export interface NameSources {
  /** slug do nome em inglês → tradução */
  dict: Map<string, NameRow>;
  /** slug → exceção decidida (continua em inglês) */
  keep: Map<string, KeepRow>;
  problems: string[];
}

/** Lê os dicionários. Chave repetida (mesmo slug) entre arquivos ou dentro do mesmo arquivo é erro. */
export function loadNames(dir = NAMES_DIR): NameSources {
  const out: NameSources = { dict: new Map(), keep: new Map(), problems: [] };
  if (!existsSync(dir)) return out;
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
    const data = JSON.parse(readFileSync(join(dir, file), 'utf8')) as Record<string, string>;
    for (const [en, value] of Object.entries(data)) {
      const key = slugify(en, null);
      const target = file === KEEP_FILE ? out.keep : out.dict;
      const prev = target.get(key);
      if (prev) out.problems.push(`${en} (${file}): chave repetida, já está em ${prev.file} como "${prev.en}"`);
      else if (file === KEEP_FILE) out.keep.set(key, { en, motivo: value, file });
      else out.dict.set(key, { en, pt: value, file });
    }
  }
  return out;
}

const PATTERNS: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^Intervertebral disc ([CTLS]\d{1,2}-[CTLS]\d{1,2})$/, (m) => `Disco intervertebral ${m[1]}`],
  [/^Nucleus pulposus ([CTLS]\d{1,2}-[CTLS]\d{1,2})$/, (m) => `Núcleo pulposo ${m[1]}`],
  [/^Vertebra ([CTL]\d{1,2})$/, (m) => `Vértebra ${m[1]}`],
];

/** Famílias puramente mecânicas (a parte variável é um código que não se traduz). */
export function patternName(base: string): string | null {
  for (const [re, fn] of PATTERNS) {
    const m = base.match(re);
    if (m) return fn(m);
  }
  return null;
}

// ---------------------------------------------------------------- verificações

/** Última palavra do núcleo do nome em inglês → palavras aceitas entre as 3 primeiras do nome em português. */
const HEADS: Record<string, string[]> = {
  artery: ['artéria'], arteries: ['artérias'], vein: ['veia'], veins: ['veias'], nerve: ['nervo'], nerves: ['nervos'],
  branch: ['ramo'], branches: ['ramos'], ligament: ['ligamento'], ligaments: ['ligamentos'], joint: ['articulação'], joints: ['articulações'],
  muscle: ['músculo'], muscles: ['músculos'], node: ['linfonodo'], nodes: ['linfonodos'], bone: ['osso'], bones: ['ossos'],
  bursa: ['bolsa'], bursae: ['bolsas'], sinus: ['seio'], sinuses: ['seios'], gyrus: ['giro'], gyri: ['giros'], sulcus: ['sulco'], sulci: ['sulcos'],
  nucleus: ['núcleo'], nuclei: ['núcleos'], tract: ['trato'], region: ['região'], regions: ['regiões'], rib: ['costela'], ribs: ['costelas'],
  vertebrae: ['vértebras'], phalanx: ['falange'], phalanges: ['falanges'], fascia: ['fáscia'], fasciae: ['fáscias'], septum: ['septo'],
  retinaculum: ['retináculo'], aponeurosis: ['aponeurose'], membrane: ['membrana'], meniscus: ['menisco'], labrum: ['lábio'], trunk: ['tronco'],
  arch: ['arco'], plexus: ['plexo'], ganglion: ['gânglio'], ganglia: ['gânglios'], lobule: ['lóbulo'], lobe: ['lobo'], ventricle: ['ventrículo'],
  atrium: ['átrio'], valve: ['valva'], leaflet: ['válvula', 'cúspide'], peduncle: ['pedúnculo'], funiculus: ['funículo'], fasciculus: ['fascículo'],
  commissure: ['comissura'], horn: ['corno'], head: ['cabeça'], part: ['parte'], parts: ['partes'], belly: ['ventre'], tendon: ['tendão'],
  compartment: ['compartimento'], system: ['sistema'], systems: ['sistemas'], cavity: ['cavidade'], division: ['divisão'], root: ['raiz'], roots: ['raízes'],
  cord: ['fascículo', 'corda'], layer: ['lâmina', 'camada'], cartilage: ['cartilagem'], cartilages: ['cartilagens'], teeth: ['dentes'], tooth: ['dente'],
  ossicles: ['ossículos'], skeleton: ['esqueleto'], process: ['processo'], cells: ['células'], chamber: ['câmara'], body: ['corpo'], sac: ['saco'],
  canaliculus: ['canalículo'], apparatus: ['aparelho'], tree: ['árvore'], pelvis: ['pelve'], palate: ['palato'], ear: ['orelha'], taenia: ['tênia'],
  sheath: ['bainha'], sheaths: ['bainhas'], disc: ['disco'], capsule: ['cápsula'], capsules: ['cápsulas'], symphysis: ['sínfise'],
  syndesmosis: ['sindesmose'], syndesmoses: ['sindesmoses'], anastomosis: ['rede', 'anastomose'], bifurcation: ['bifurcação'], circle: ['círculo'],
  gland: ['glândula'], glands: ['glândulas'], duct: ['ducto'], ducts: ['ductos'], bronchus: ['brônquio'], bronchi: ['brônquios'], lung: ['pulmão'],
  colon: ['cólon', 'colo'], fossa: ['fossa'], triangle: ['trígono'], line: ['linha'], plane: ['plano'], planes: ['planos'], segment: ['segmento'],
  organs: ['órgãos'], structures: ['estruturas'], fibres: ['fibras'], matter: ['substância'], pole: ['polo'], canal: ['canal'], aorta: ['aorta', 'parte'],
  tube: ['tuba'], ring: ['anel'], tubercle: ['tubérculo'], fold: ['prega'], groove: ['sulco'], border: ['borda', 'margem'], surfaces: ['faces', 'superfícies'],
  malleolus: ['maléolo'], labium: ['lábio'], spine: ['espinha'], cortex: ['córtex'], zone: ['zona'], substance: ['substância'], hairs: ['pelos', 'cabelos'],
};

/** Presença em inglês exige presença em português. */
const EN_TO_PT: [RegExp, RegExp][] = [
  [/\bleft\b/, /esquerd/], [/\bright\b/, /direit/], [/\banterior\b/, /anterior/], [/\bposterior\b/, /posterior/],
  [/\bsuperior\b/, /superior/], [/\binferior\b/, /inferior/], [/\blateral\b/, /\blatera(l|is)\b/], [/\bmedial\b/, /\bmedia(l|is)\b/],
  [/\bmedian\b/, /median/], [/\bmiddle\b/, /médi/], [/\bdeep\b/, /profund/], [/\bsuperficial\b/, /superficia/], [/\bdorsal\b/, /dorsa|dorso/],
  [/\bpalmar\b/, /palmar/], [/\bplantar\b/, /plantar/], [/\bproximal\b/, /proxima/], [/\bdistal\b/, /dista/], [/\binternal\b/, /intern/],
  [/\bexternal\b/, /extern/], [/\bcommon\b/, /comu/], [/\baccessory\b/, /acessóri/], [/\blong\b/, /long/], [/\bshort\b/, /curt/],
  [/\bgreater\b/, /maior/], [/\blesser\b/, /menor/], [/\bupper\b/, /superior/], [/\blower\b/, /inferior/], [/\bintermediate\b/, /intermédi/],
  [/\btransverse\b/, /transvers/], [/\boblique\b/, /oblíqu/], [/\bascending\b/, /ascendente/], [/\bdescending\b/, /descendente/],
  [/\bfirst\b/, /primeir/], [/\bsecond\b/, /segund/], [/\bthird\b/, /terceir/], [/\bfourth\b/, /quart/], [/\bfifth\b/, /quint/], [/\bsixth\b/, /sext/],
  [/\bseventh\b/, /sétim/], [/\beighth\b/, /oitav/], [/\bninth\b/, /non[ao]\b/], [/\btenth\b/, /décim/],
  [/\beleventh\b/, /décim[ao] primeir[ao]/], [/\btwelfth\b/, /décim[ao] segund[ao]/],
];

/** Presença em português exige presença em inglês (pega lado ou posição inventados). */
const PT_TO_EN: [RegExp, RegExp][] = [
  [/esquerd/, /\bleft\b/], [/direit/, /\bright\b/], [/anterior/, /anter|\bant\b/], [/posterior/, /poster|\bpost\b/],
  [/superior/, /super|upper/], [/inferior/, /infer|lower/], [/profund/, /deep|profund/],
];

const CODES = /\b(?:[CTLS]\d{1,2}(?:-[CTLS]\d{1,2})?|B[IVX]+(?:\+B[IVX]+)?|M\d)\b|\([IVX]+\)/g;

const ENGLISH =
  /\b(of|the|and|muscle|muscles|artery|arteries|vein|veins|nerve|nerves|bone|bones|joint|joints|ligament|ligaments|left|right|branch|branches|node|nodes|lymph|head|deep|upper|lower|with|region|lung|liver|foot|hand|neck|skull|part|gland|duct|sheath|tendon)\b/i;

const FEM = new Set(
  'artéria artérias veia veias região regiões bolsa bolsas fáscia fáscias articulação articulações cartilagem cartilagens vértebra vértebras costela costelas falange falanges cápsula cápsulas membrana parte partes cabeça bainha bainhas glândula glândulas valva válvula cúspide fossa linha tênia tênias raiz raízes divisão divisões substância lâmina camada orelha sínfise sindesmose sindesmoses aponeurose borda margem faces eminência incisura comissura fibras estruturas cavidade anastomose rede bifurcação'.split(' '),
);
const MASC = new Set(
  'músculo músculos nervo nervos ligamento ligamentos osso ossos ramo ramos linfonodo linfonodos tronco arco plexo seio seios giro giros sulco sulcos núcleo núcleos trato lobo lóbulo ventrículo átrio pedúnculo funículo fascículo corno ducto ductos brônquio brônquios pulmão colo segmento septo retináculo menisco lábio disco gânglio gânglios tendão compartimento sistema trígono plano planos corpo dente dentes canal cólon'.split(' '),
);
const STOP = new Set('de do da dos das e para com em no na ao à entre'.split(' '));
/** Palavras que não variam em gênero apesar da terminação. */
const INVARIABLE = new Set('ázigo hemiázigo psoas iliopsoas platisma atlas porta cava safena não'.split(' '));

/** Nomes em que o termo consagrado em português dispensa o termo principal do inglês (chave = slug do inglês). */
export const HEAD_WAIVERS = new Set<string>([
  'inferior-nasal-concha-bone', // "Concha nasal inferior", sem "osso"
]);

/** Núcleo do nome em inglês: sem parênteses de variante, cortado no primeiro "of" / "to" / parêntese. */
function englishHead(en: string): string | null {
  const clean = en.replace(/^\((.*)\)$/, '$1').replace(/[*.']+$/g, '').trim();
  const core = clean.split(/ of | to | \(| - /)[0]!.trim();
  return core.split(/\s+/).at(-1)?.toLowerCase() ?? null;
}

/** Defeitos de um par (vazio = passa). */
export function lintName(en: string, pt: string): string[] {
  const out: string[] = [];
  const bad = (msg: string) => out.push(`${en} → ${pt}: ${msg}`);
  const e = en.toLowerCase();
  const p = pt.toLowerCase();
  if (!pt.trim() || pt !== pt.trim() || / {2}/.test(pt)) bad('nome vazio ou com espaços sobrando');
  if (pt[0] !== pt[0]?.toUpperCase()) bad('deve começar com maiúscula');

  const head = englishHead(en);
  const accepted = head && !HEAD_WAIVERS.has(slugify(en, null)) ? HEADS[head] : undefined;
  const firstWords = p.split(/[\s(]+/).slice(0, 3);
  if (accepted && !accepted.some((w) => firstWords.includes(w))) bad(`termo principal: "${head}" pede ${accepted.join(' ou ')}`);

  for (const [re, want] of EN_TO_PT) if (re.test(e) && !want.test(p)) bad(`inglês tem ${re.source.replace(/\\b/g, '')} e o português não`);
  for (const [re, want] of PT_TO_EN) if (re.test(p) && !want.test(e)) bad(`português tem ${re.source} e o inglês não`);
  for (const code of en.match(CODES) ?? []) if (!pt.includes(code)) bad(`falta o código ${code}`);
  if (ENGLISH.test(pt)) bad('resíduo de inglês');

  // concordância de gênero: adjetivos entre o termo principal e a primeira preposição
  const words = p.split(/\s+/);
  const gender = FEM.has(words[0]!) ? 'f' : MASC.has(words[0]!) ? 'm' : null;
  if (gender) {
    for (const w of words.slice(1)) {
      if (STOP.has(w) || w.startsWith('(') || w === '-' || w === '—') break;
      const word = w.replace(/[^\p{L}-]/gu, '');
      if (INVARIABLE.has(word)) continue;
      if (gender === 'f' && /os?$/.test(word)) bad(`gênero: "${word}" depois de termo feminino`);
      if (gender === 'm' && /as?$/.test(word)) bad(`gênero: "${word}" depois de termo masculino`);
    }
  }
  return out;
}

// ---------------------------------------------------------------- resolução

export interface NamesResult {
  /** chave do nome-base → nome em português (só os traduzidos; quem tem ficha usa o nome da ficha) */
  names: Record<string, string>;
  problems: string[];
  /** nomes-base ainda sem decisão */
  pending: string[];
  /** chaves que ficam em inglês por decisão */
  kept: string[];
}

/** Pares de chaves que podem, de propósito, ter o mesmo nome em português. */
export const SAME_NAME_ALLOWED = new Set<string>([]);

export function buildNames(structures: Structure[], entries: Map<string, Entry>, src: NameSources): NamesResult {
  const problems = [...src.problems];
  const bases = new Map<string, string>();
  for (const s of structures) if (!bases.has(baseKey(s))) bases.set(baseKey(s), s.base);

  for (const [key, row] of src.dict) {
    if (!bases.has(key)) problems.push(`${row.en} (${row.file}): não corresponde a nenhuma estrutura`);
    if (src.keep.has(key)) problems.push(`${row.en}: está no dicionário e nas exceções`);
    problems.push(...lintName(row.en, row.pt));
  }
  for (const [key, row] of src.keep) {
    if (!bases.has(key)) problems.push(`${row.en} (${row.file}): não corresponde a nenhuma estrutura`);
    if (!row.motivo?.trim()) problems.push(`${row.en} (${row.file}): exceção sem motivo`);
  }

  const names: Record<string, string> = {};
  const pending: string[] = [];
  const kept: string[] = [];
  for (const [key, base] of bases) {
    // ficha e dicionário convivem: a ficha dá o nome exibido; o do dicionário fica como nome técnico em português
    const pt = src.dict.get(key)?.pt ?? patternName(base);
    if (pt) names[key] = pt;
    else if (entries.has(key)) continue;
    else if (src.keep.has(key)) kept.push(key);
    else pending.push(base);
  }

  const byPt = new Map<string, string>();
  for (const [key, pt] of Object.entries(names)) {
    const other = byPt.get(pt.toLowerCase());
    if (other && !SAME_NAME_ALLOWED.has(`${other}|${key}`)) problems.push(`${other} e ${key}: mesmo nome em português ("${pt}")`);
    else byPt.set(pt.toLowerCase(), key);
  }
  return { names, problems, pending: pending.sort(), kept: kept.sort() };
}
