# Plano 8 — Corpo feminino (caminho A)

**Pedido do dono (2026-11-20):** "é imprescindível que tenhamos também um feminino, alguns órgãos são diferentes com doenças e sintomas diferentes". Caminho aprovado: órgãos femininos sobre o corpo atual, com um seletor Masculino / Feminino.

## O que o teste de encaixe mostrou

Fonte: HRA 3D Reference Object Library (HuBMAP), Visible Human Female, CC BY 4.0. Arquivos em `vendor/hra-feminino/` (11 arquivos, 61 MB, fora do git).

- Os dois corpos usam metros, Y para cima, +X = lado esquerdo, +Z = frente. Só muda a origem.
- **Pelve:** útero, ovários e tubas encaixam com uma translação (cerca de x +0,015, y +0,851, z +0,029): o útero fica sobre a bexiga e à frente do reto. Sobreposição conhecida com o cólon sigmoide do nosso corpo, do lado esquerdo.
- **Mamas:** a translação sozinha não serve (as bordas ficam soltas e os lobos entram no músculo peitoral). Precisa "assentar" a mama sobre a pele do nosso tórax.
- **Pele genital:** a região urogenital da nossa pele é a genitália masculina. Sem ela fica um buraco; a pele da HRA não fecha (é de outro corpo). Solução: um fechamento liso e neutro gerado a partir da nossa própria pele.
- **Faltam na HRA:** vagina, vulva e uretra femininas (conferido na lista oficial de órgãos). Só existe a "junção cervicovaginal" (a parte de cima da vagina).
- Não usados: pele, pelve e bexiga da HRA (o corpo-base já tem), placenta (fora do escopo).

## Etapas

### 1. Pipeline: sistema `female` (sem Blender)
- `tools/pipeline/female/table.ts`: tabela escrita à mão — peça da HRA → nome no padrão do Z-Anatomy, pai, camada, tecido, grupo de encaixe, teto de triângulos; o que entra e o que fica de fora (paredes do útero sobrepostas, óstios).
- `tools/pipeline/female/geometry.ts`: funções puras e testadas — mapa de alturas, assentar (mamas), preencher um buraco por difusão e malha de grade (fechamento da pele), tubo reto (uretra), solda e normais. O plano original previa relaxar a malha masculina e recortar a uretra masculina; as duas ideias foram descartadas na execução (ver `docs/DECISIONS.md`, que vale sobre este plano).
- `tools/pipeline/female/build.ts`: lê os GLB, aplica encaixe, simplifica, gera `build/raw/female.glb` + `female.nodes.json` no formato `RawNode`. `buildStructures` e `optimizeAll` seguem sem mudança de lógica.
- `Structure.sex?: 'f' | 'm'`: sistema `female` → `f`; genital masculino, uretra, vasos do pênis e testiculares, região urogenital da pele → `m`.
- Chunks próprios (`organs-female`, `skin-female`) com `sex` no manifesto; contagem esperada e validação atualizadas; licença CC BY 4.0 e crédito por peça.

### 2. Motor e interface
- `LayerState`/`ChunkLoader`: chunk de outro sexo não é baixado nem conta no progresso.
- `engine.setSex`: conjunto de peças escondidas por sexo, separado do conjunto do foco (sair do foco não pode reexibir peça do outro sexo); fora de hover, destaque, foco, subpartes e "relacionado".
- Seletor "Corpo: Masculino | Feminino" no painel (lembrado no navegador, `?corpo=feminino`), com nota fixa no modo feminino sobre os limites do modelo.
- Créditos (rodapé, janela de créditos, `CREDITS.md`) com a HRA e as alterações feitas.

### 3. Conteúdo
- Nomes em pt-BR de todas as peças novas (`content/pt-BR/nomes/feminino.json`).
- Fichas: sistema genital feminino, útero, colo do útero, ovário, tuba uterina, vagina (parte de cima), mama e partes, uretra feminina, região urogenital.
- Diferenças em órgãos comuns como linhas de "Bom saber" (coração, bexiga, ossos), sem mudar o formato das fichas.
- Alertas obrigatórios novos: gravidez ectópica, torção do ovário.
- `tests/content/alvos.json` regravado de propósito; alvos masculinos não mudam.

### 4. Verificação e registro
- Testes de lógica novos em cada etapa; testes de navegador: troca de corpo, hover e foco no útero e na mama, peças masculinas fora do alcance no feminino, foco → voltar sem reexibir, modo masculino sem baixar o chunk feminino.
- Capturas em `docs/visual/plano8-*.png`; decisões em `docs/DECISIONS.md`.

## Acrescentado na execução
- Janela de corte no foco (o útero ficava escondido atrás do intestino): ver `docs/DECISIONS.md`.
- Vasos pudendos externos e ramo genital do nervo genitofemoral marcados como só do corpo masculino.

## Limites a declarar no site
- O corpo-base é masculino (bacia, silhueta, músculos); os órgãos femininos vêm de outro corpo e a posição é aproximada.
- A doadora tinha 59 anos: útero e ovários menores que os de uma mulher jovem.
- Sem vagina completa, sem vulva; a pele genital no feminino é um fechamento neutro.
