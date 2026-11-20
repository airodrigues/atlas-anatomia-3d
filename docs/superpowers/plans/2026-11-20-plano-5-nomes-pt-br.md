# Plano 5 — Nomes das peças em português

**Objetivo:** toda peça do atlas mostra um nome em português do Brasil. Hoje só as 78 partes com ficha têm nome em português; as demais ~2.260 chaves de nome aparecem em inglês com a etiqueta "nome técnico em inglês".

**Decisão de abordagem:** dicionário escrito à mão, um nome por linha (inglês → português), na nomenclatura anatômica usada no Brasil. Não há tradução palavra a palavra nem uso dos títulos em português do Z-Anatomy (medidos no Plano 4: ~43% errados). Regras automáticas só para três famílias puramente mecânicas: `Intervertebral disc X-Y`, `Nucleus pulposus X-Y`, `Vertebra Xn`.

## Modelo de dados

- `content/pt-BR/nomes/<camada>.json`: objeto `{ "Nome em inglês": "Nome em português" }`. A chave é casada com as estruturas pelo slug do nome-base (tolerante a parênteses, asteriscos e espaços).
- `content/pt-BR/nomes/_manter-em-ingles.json`: `{ "Nome em inglês": "motivo" }` — exceções decididas (nome ausente ou ilegível na fonte, termo sem equivalente seguro). Continuam com a etiqueta de inglês.
- `structures.json` não muda: `display` e `base` seguem em inglês (as regras de órgão, as descrições e os testes dependem deles).
- `content.json` ganha `names: { chaveBase: nomePt }`.
- Origem do nome exibido passa a ter três estados: `ficha` (escrito à mão na ficha), `traduzido` (dicionário, sem revisão) e `ingles`.
- Áreas de fixação (705 peças que compartilham o nome do músculo): "Fixação: <nome do músculo>". Origem × inserção continua não afirmada (decisão do Plano 1).

## Verificações automáticas (`npm run content` falha se violadas)

1. Toda chave de nome está decidida: ficha, dicionário, regra mecânica ou exceção.
2. Chave de dicionário que não corresponde a nenhuma estrutura, repetida entre arquivos ou que já tem ficha: erro.
3. Termo principal: `… artery` → "Artéria …", `… nodes` → "Linfonodos …" etc.
4. Concordância inglês → português: esquerdo/direito, anterior/posterior/superior/inferior/lateral/medial, profundo/superficial, ordinais e códigos (`C3-C4`, `BVIII`, `M1`, `(VI)`).
5. Resíduo de inglês no nome em português.
6. Concordância de gênero do termo principal com os adjetivos que o seguem.
7. Dois nomes em inglês diferentes com o mesmo nome em português: erro (salvo lista explícita).

Essas verificações pegam deslize de digitação; não dizem se o termo está certo. Por isso:

8. **Medição externa antes de declarar pronto:** amostra sorteada com semente, estratificada por camada (~80 nomes), comparada com rótulos em português do Wikidata. Divergência pt-PT × pt-BR é motivo de revisão, não erro automático. Taxa registrada em `docs/DECISIONS.md`. Subconjunto que não ficar claramente bom volta para o inglês.

## Tarefas

1. `tools/content/names.ts` + testes (carregar, resolver, verificar). Ligar ao `npm run content`.
2. Dicionários por camada, com commit por camada: ossos · músculos e fixações · articulações · artérias · veias · nervos · encéfalo · coração · órgãos · linfático · pele · fáscias, membranas, pelos, referências.
3. Motor e interface: `nameOf` com origem e nome em inglês; cartão e painel mostram "Em inglês: …" sob o nome traduzido; fixações com prefixo.
4. Testes de navegador: repontar os que dependem da etiqueta de inglês para uma exceção deliberada; novo teste de nome traduzido.
5. Medição externa, captura de tela do nome mais longo, `docs/DECISIONS.md`, créditos e memória.

## Fora do escopo

Revisão por especialista; novas fichas; sinônimos populares para cada peça.
