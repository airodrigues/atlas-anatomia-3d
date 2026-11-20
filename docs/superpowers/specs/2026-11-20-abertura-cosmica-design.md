# Abertura cósmica — Documento de Design

> Data: 20/11/2026 · Complementa `2026-11-19-atlas-anatomia-3d-design.md`. Onde este documento não diz nada, vale o design do atlas e `docs/DECISIONS.md`.
> Estado: **design aprovado pelo dono em 20/11/2026; teste de aparência feito e aprovado no mesmo dia** (§12). Plano de implementação: `docs/superpowers/plans/2026-11-20-abertura-cosmica.md`. Nada do produto foi construído ainda; o que existe é o teste descartável em `spike/abertura/`.

---

## 1. Intenção (o porquê)

Uma **abertura cinematográfica** para o Atlas Anatomia 3D: quem entra no site pela primeira vez assiste, em cerca de um minuto, à história de onde vem o corpo humano — de uma nuvem de gás até a pessoa pronta — e então é entregue ao atlas.

O objetivo é **chamar a atenção e encantar**. Nas palavras do dono: "não me preocupa o tempo e sim a qualidade"; "as imagens, aparência e visual são o que mais impressionam as pessoas, por isso precisam ser bonitas". A beleza é o critério número um. A abertura é uma apresentação, não um instrumento de estudo: a fidelidade anatômica começa quando ela termina.

## 2. Objetivos, não-objetivos e anti-objetivos

**Objetivos**
- Sequência contínua em seis atos (§6): nuvem → estrela → explosão → Sol e Terra → escada da vida → amanhecer.
- **Contador de tempo** visível durante toda a sequência, em "há X anos", terminando em "Hoje".
- **Uma frase curta por ato**, em português simples.
- **Passagem do escuro para o claro** no fim: o cosmos é escuro e o atlas "amanhece".
- **O atlas carrega escondido** durante a abertura, para aparecer pronto no fim.
- **Primeira visita:** abertura completa. **Visitas seguintes:** só os 2 a 3 segundos finais, enquanto o atlas se prepara.
- Botão **"Pular"** sempre visível e botão **"Rever a abertura"** dentro do atlas.
- **Sem engasgos** na máquina do dono.

**Não-objetivos (agora)**
- **Som.** A primeira versão é silenciosa. O dono quer som depois; ver §5.3 para o que isso exigirá.
- Versão para celular.
- Simulação fisicamente correta: é uma encenação com datas reais, não um modelo científico.
- Interação durante a abertura, além de "Pular".
- Usar o modelo anatômico real do atlas dentro da abertura.

**Anti-objetivos (seria fracasso mesmo funcionando)**
- Animação travando ou engasgando.
- Silhuetas com cara de amadoras.
- Espera fingida: tempo fixo de carregamento ou barra de progresso.
- Erro científico apresentado como fato (por exemplo, uma estrela que vive bilhões de anos e explode).
- Atrasar quem já viu a abertura.
- Quebrar qualquer regra do motor do atlas registrada em `docs/DECISIONS.md`.

## 3. Restrições

- **Sem subagentes:** todo o trabalho é feito na sessão principal.
- **Idioma:** tudo em português do Brasil.
- **Isolamento do atlas:** a abertura fica em pasta própria (`src/intro/` e `tools/intro/`). Os únicos pontos de contato com o código existente são os listados em §7.4.
- **Testes existentes:** os testes de navegador do atlas precisam continuar passando. Um contexto de teste novo é sempre "primeira visita", então a abertura precisa de um modo de ser desligada nos testes (§7.6).
- **WebGPU nos testes:** só no Edge instalado (`channel: 'msedge'`), como no resto do projeto.
- **Reserva WebGL2:** a abertura tem de funcionar também com `?webgl`.
- **Cores em um arquivo só** (`src/intro/palette.ts`), como no atlas: nada de cor escrita no meio do código.
- **Licenças:** as cinco imagens foram geradas pelo dono no ChatGPT; registrar a origem em `docs/ASSETS_LICENSES.md` (o arquivo ainda não existe; criar). A figura humana final deriva do modelo do atlas e herda a licença dele.

## 4. Abordagens consideradas

### 4.1 Onde a abertura vive

| | Abordagem | Avaliação | Decisão |
|---|---|---|---|
| **A** | **Mesma página do atlas, em tempo real** | Termina dentro do atlas, sem corte nem recarga; usa o que já está instalado | **Escolhida** |
| B | Página separada que redireciona no fim | Mais isolada, mas termina num corte e numa recarga | Descartada |
| C | Vídeo pré-renderizado | Corte seco, arquivo pesado, não se adapta à tela, teria de ser produzido fora | Descartada |
| D | Outro motor ou biblioteca de animação 2D | Segunda tecnologia para manter, sem ganho | Descartada |

### 4.2 Como as partículas se movem

| | Abordagem | Avaliação | Decisão |
|---|---|---|---|
| **A** | **Posições calculadas pelo relógio**: cada partícula tem um destino em cada forma, e a placa de vídeo mistura os destinos com turbulência conforme o tempo | Começa em qualquer instante (exigido por "Pular", "Rever" e pelos segundos finais); igual no WebGL2; cada quadro é reproduzível, o que permite capturas de tela por ato | **Escolhida** |
| B | Simulação física na GPU (gravidade e velocidade) | Colapso e explosão mais naturais, mas não começa no meio e é difícil fazer as partículas chegarem à forma certa na hora certa | Descartada |

### 4.3 Quem desenha

| | Abordagem | Avaliação | Decisão |
|---|---|---|---|
| **A** | **Duas telas sobrepostas**: a abertura desenha em cima, com desenhista próprio; o atlas se prepara embaixo | Código separado; o brilho das partículas usa mistura aditiva sem tocar no motor | **Escolhida** |
| B | Tudo dentro do motor do atlas | O motor proíbe mistura aditiva (regra da detecção do mouse) e grava ids por pixel; a abertura teria de contornar as duas coisas | Descartada |

Custo de A, a medir: os dois desenhistas dividem a mesma placa de vídeo.

### 4.4 De onde vêm as formas

| Forma | Origem | Decisão de |
|---|---|---|
| Nuvem, estrela, explosão, disco, Sol, Terra | Geradas por código | Minha |
| Célula, peixe, tetrápode, mamífero, primata | Imagens geradas pelo dono no ChatGPT, seguindo `arte/abertura/BRIEFING.md`, convertidas em nuvens de pontos | Dono |
| Figura humana final | Nuvem de pontos gerada uma única vez a partir da pele do atlas, na mesma pose e posição | Dono, por recomendação minha |

Descartadas: desenhos prontos da internet (risco de licença e de estilo destoante) e silhuetas desenhadas por mim (maior risco de aparência amadora).

## 5. Decisões

### 5.1 Do dono do projeto

- A abertura começa escura e amanhece quando o ser humano se forma. O atlas mantém a troca entre tema claro e escuro.
- A abertura não precisa de fidelidade anatômica.
- Linguagem visual única: partículas de luz.
- O ato Terra → ser humano é a **escada da vida** (seis formas).
- O atlas carrega durante a abertura.
- Quem volta vê só os 2 a 3 segundos finais.
- Primeira versão sem som; som fica para depois.
- Pré-tela leve antes da animação, **sem tempo fixo**: dura só o necessário.
- Uma frase curta por ato.
- Roteiro aprovado **na versão mostrada na conversa** ("está perfeito"); a duração não preocupa, a qualidade sim. O §6 difere daquela versão nos pontos marcados como "ainda não visto pelo dono" em §5.2 e §5.3.
- As silhuetas vêm de imagens geradas no ChatGPT. As cinco foram geradas, medidas e aprovadas em 20/11/2026 e estão em `arte/abertura/`.
- Seguir todas as recomendações técnicas de §4.

### 5.2 Mudanças em relação ao pedido original

- **A estrela não vive bilhões de anos.** Estrelas que explodem vivem milhões de anos. Os bilhões passam depois, entre a explosão e o nascimento do Sol.
- **"Réptil" virou "primeiro animal a andar em terra".** A cena do peixe ganhando patas representa melhor a saída da água. O motivo que dei na conversa (os mamíferos não descendem dos répteis) é de memória e não foi conferido em fonte; ele não aparece em nenhum texto da abertura.
- **Cookies não são usados.** O que acelera a segunda visita é o cache do navegador; o lembrete de "já viu" fica no armazenamento local.

Mudanças feitas depois do roteiro aprovado, **ainda não vistas pelo dono**:

- **"Primata" passou a ser um ancestral que já anda em pé**, datado em cerca de 7 milhões de anos, porque é isso que a imagem aprovada mostra. Os primeiros primatas, pequenos e com cauda, são de cerca de 66 milhões de anos e não aparecem.
- **A nuvem começa em 13,5 bilhões de anos**, e não em 13,6: as estimativas para as primeiras estrelas vão de 180 a 350 milhões de anos após o início.
- **Cada forma da escada ganhou uma data própria** (§6.2); o roteiro aprovado só dava o início e o fim do ato.

### 5.3 Decisões minhas (corrigíveis)

- **Contador regressivo** ("há X anos" até "Hoje"), e não tempo decorrido: é como essas datas são conhecidas, e o "Hoje" coincide com o ser humano pronto.
- **Rótulo pequeno em cada forma** da escada da vida (§6.2), além da frase do ato. Ainda não visto pelo dono.
- **O amanhecer é um clarão**, não uma dissolução simples (§6.5). Ainda não visto pelo dono.
- **Os testes desligam a abertura pelo armazenamento local**, não pelo endereço (§7.6).
- **"Pular" leva ao ato final**, não direto ao atlas: é o mesmo trecho que quem volta assiste, e cobre a preparação do atlas.
- **O lembrete de "já viu"** é gravado quando a abertura termina ou é pulada.
- **Quem pede menos movimento** no sistema (`prefers-reduced-motion`) recebe sempre a versão curta.
- **Tema escuro escolhido pelo visitante:** a abertura termina com um clarão breve e o atlas aparece no tema dele. O amanhecer completo acontece no tema claro, que é o padrão.
- **Se o atlas não estiver pronto no fim**, a figura humana fica "respirando" com o mesmo pulso da pré-tela até ele ficar pronto. Se o atlas falhar, a abertura termina e a mensagem de erro atual aparece.
- **A pré-tela substitui o "Iniciando…"** atual em todas as visitas.
- **Endereços de controle:** `?abertura` força a abertura completa; `?semabertura` a desliga (uso manual).
- **Som, quando vier:** os navegadores bloqueiam áudio automático, então a entrada passará a exigir um clique ("Começar"). Nada neste design impede isso, e o relógio da animação já é independente dos quadros, o que facilita sincronizar com uma trilha.

## 6. Roteiro

Duração total de partida: cerca de 70 segundos. Os tempos são fáceis de mudar e serão ajustados assistindo.

### 6.1 Os atos

| Ato | O que se vê | Contador | Frase | Duração |
|---|---|---|---|---|
| Pré-tela | Ponto de luz pulsando como batimento cardíaco, feito em CSS | — | Nome do site | Só o necessário |
| 1. Nuvem | O ponto se abre numa nuvem que gira devagar e começa a se concentrar | há 13,5 bilhões de anos | "No início, havia apenas nuvens de gás." | ~10 s |
| 2. Estrela | A nuvem colapsa e acende; a estrela pulsa e muda de cor | avança cerca de 10 milhões de anos | "Nasce uma estrela gigante. Dentro dela se formam carbono, oxigênio e ferro." | ~10 s |
| 3. Explosão | Clarão; a poeira se espalha; outras estrelas piscam ao fundo enquanto o tempo dispara | corre até 4,6 bilhões | "Ela explode e espalha esses elementos pelo espaço." | ~12 s |
| 4. Sol e Terra | A poeira forma um disco; o Sol acende; a Terra surge incandescente, esfria e fica azul | 4,6 → 3,5 bilhões | "Dessa poeira nascem o Sol e a Terra." | ~12 s |
| 5. Escada da vida | Seis formas, cada uma se desfazendo na seguinte (§6.2) | 3,5 bilhões → 300 mil anos | "A vida começa no mar e se transforma." | ~22 s |
| 6. Amanhecer | A figura humana de luz respira, o fundo clareia e o atlas aparece no lugar dela | Hoje | "Somos feitos de poeira de estrelas." | ~5 s |

### 6.2 A escada da vida

| Forma | Rótulo | Contador | Origem da forma |
|---|---|---|---|
| Célula | "Primeiras células" | há 3,5 bilhões de anos | `arte/abertura/1-celula.png` |
| Peixe | "Peixes" | há 520 milhões de anos | `arte/abertura/2-peixe.png` |
| Tetrápode | "Os primeiros a andar em terra" | há 375 milhões de anos | `arte/abertura/3-tetrapode.png` |
| Mamífero | "Mamíferos" | há 210 milhões de anos | `arte/abertura/4-mamifero.png` |
| Ancestral | "Ancestrais que andam em pé" | há 7 milhões de anos | `arte/abertura/5-primata.png` |
| Humano | "Homo sapiens" | há 300 mil anos → Hoje | Pele do atlas |

A passagem entre formas não é uma interpolação direta: a forma se desfaz num redemoinho e se recompõe na seguinte. Interpolar direto entre figuras muito diferentes tende a parecer bagunça.

### 6.3 Simplificações assumidas

- Foram **muitas gerações de estrelas**, não uma só. A animação mostra uma como representante e as outras piscando ao fundo.
- As formas da escada são **representações**, não espécies exatas. O peixe tem aparência moderna, por reconhecimento.
- A célula não tem núcleo destacado, porque as primeiras células não tinham.
- "Há 7 milhões de anos" para andar em pé é a data do candidato mais antigo; **não se sabe ao certo quem foi o primeiro**.

### 6.4 Regras do contador

- Formato: "há 13,5 bilhões de anos", "há 520 milhões de anos", "há 300 mil anos", "Hoje".
- A velocidade muda por ato; a ligação entre tempo de animação e anos é feita por trechos.
- **O contador nunca pode parecer parado enquanto algo acontece na tela.** No ato 2 o tempo avança só 10 milhões de anos, o que não mexe um número em bilhões. Proposta: nesse ato, uma segunda linha mostra a idade da estrela, de 0 a 10 milhões de anos. A forma final fica para o teste de aparência.

### 6.5 O amanhecer

As partículas brilham por mistura aditiva: somam luz ao que está atrás. Sobre fundo escuro isso funciona; sobre fundo claro a luz somada some. Por isso a figura de luz não pode simplesmente continuar na tela enquanto o fundo clareia, e uma dissolução direta da tela escura sobre o atlas claro passaria por um cinza sem graça.

Proposta: um **clarão que nasce na figura e cresce até quase branco**, e o atlas surge de dentro desse claro, com o corpo real no lugar onde a figura estava. No tema escuro o clarão é mais curto e recua para o fundo escuro do atlas.

Este é o momento menos comprovado do roteiro e entra no teste de aparência (§8).

## 7. Arquitetura

### 7.1 Peças

| Peça | Responsabilidade | Depende de |
|---|---|---|
| `src/intro/timeline.ts` | Lógica pura: dado um instante, devolve ato, progresso no ato, anos, frase e rótulo | Nada |
| `src/intro/counter-format.ts` | Lógica pura: anos → texto em português | Nada |
| `src/intro/palette.ts` | Todas as cores da abertura | Nada |
| `src/intro/shapes.ts` | Carrega as nuvens de pontos prontas e gera as formas por código | Arquivos de `public/intro/` |
| `src/intro/particles.ts` | Desenhista próprio (Three.js, WebGPU com reserva WebGL2) na tela de cima; partículas como pequenos discos luminosos com mistura aditiva; tudo em função do relógio | `shapes.ts`, `palette.ts` |
| `src/intro/intro-state.ts` | Lembrete de "já viu", leitura de `?abertura` e `?semabertura`, preferência por menos movimento | Armazenamento local |
| `src/intro/Intro.svelte` | Pré-tela, tela das partículas, contador, frases, botão "Pular"; conduz a sequência e a entrega ao atlas | Todas as acima |
| `tools/intro/bake-shapes.ts` | Converte as cinco imagens em nuvens de pontos: sorteia pontos na proporção do brilho e dá espessura a partir do sombreado e da distância à borda | `arte/abertura/*.png` |
| `tools/intro/bake-human.ts` | Gera a nuvem de pontos da figura humana a partir da pele do atlas, nas mesmas coordenadas | Modelos do atlas |

As nuvens de pontos são geradas uma vez por comando (como `npm run assets`) e gravadas em `public/intro/`. O sorteio usa semente fixa, para o resultado ser sempre o mesmo.

### 7.2 Fluxo na primeira visita

1. A página abre com a pré-tela (CSS). O atlas começa a ligar na tela de baixo, escondido.
2. Quando as partículas estão prontas, o ponto da pré-tela vira o primeiro grão da nuvem e o relógio começa.
3. Os atos 1 a 5 correm pelo relógio. O atlas termina de carregar e de se preparar em segundo plano.
4. No ato 6, a câmera da abertura coincide com a câmera inicial do atlas, e a figura humana de luz ocupa o lugar do corpo real.
5. Atlas pronto: o clarão de §6.5 cobre a troca, o atlas volta a desenhar e a interface dele aparece. Atlas ainda não pronto: a figura respira até ele ficar pronto.
6. O desenhista da abertura é desligado e libera a memória da placa de vídeo.

### 7.3 Outros caminhos

- **Visita seguinte, "Pular" e menos movimento:** pré-tela, depois o ato 6 direto (a figura se forma de um redemoinho curto), depois o passo 5 acima.
- **"Rever a abertura":** o atlas para de desenhar, a abertura completa toca por cima e a entrega se repete.
- **Abertura desligada** (`?semabertura` ou o valor de teste de §7.6): nada da abertura é carregado; o atlas abre como hoje.

### 7.4 Pontos de contato com o código existente

São quatro, todos pequenos:

1. **`src/App.svelte`:** monta `Intro.svelte` por cima, esconde a interface do atlas até a entrega e troca o "Iniciando…" pela pré-tela.
2. **`src/engine/engine.ts`, sinal de pronto:** hoje o motor começa a carregar e a desenhar assim que liga, sem avisar quando está fluido. Precisa de `whenReady()`: blocos das camadas iniciais carregados e programas de GPU compilados.
3. **`src/engine/engine.ts`, pausa do desenho:** precisa de um modo de não desenhar enquanto está escondido, sem parar o carregamento. Hoje ele desenharia a cena inteira, com superamostragem, sem ninguém ver.

   Os itens 2 e 3 têm uma ordem obrigatória, porque os programas de GPU só são compilados quando algo é desenhado: **carregar → desenhar alguns quadros de aquecimento, escondido, num momento que disfarça → pausar → voltar a desenhar na entrega.** "Pronto" significa que o aquecimento terminou. O Three.js instalado tem `compileAsync`, que compila sem desenhar, mas o motor desenha por uma cadeia com vários alvos e pós-processamento, e não verifiquei se `compileAsync` cobre essa cadeia. O aquecimento por quadros reais é o caminho garantido; `compileAsync` é uma melhoria a testar.
4. **Câmera inicial:** `TARGET`, `DISTANCE` e `CAMERA_Y` (e o campo de visão de 35°) são privados do motor. Precisam ser exportados, para a abertura terminar exatamente no enquadramento do atlas.

Também entra um botão "Rever a abertura" no painel do atlas.

### 7.5 Proteções contra engasgo

- **Relógio, não quadros:** se um quadro atrasar, o movimento e o contador não ficam em câmera lenta.
- **Preparação pesada do atlas nos momentos que disfarçam:** a poeira lenta do ato 1 e o clarão do ato 3. As transformações do ato 5 não disfarçam.
- **Qualidade adaptável:** a abertura mede a fluidez no início e reduz a quantidade de partículas se necessário. A reserva WebGL2 já começa num nível menor.

Meta na máquina do dono, a medir no Edge com WebGPU: depois da pré-tela, 95% dos quadros em até 16,7 ms e nenhum acima de 50 ms. Se a medição mostrar que os dois desenhistas não convivem dentro dessa meta, a preparação do atlas é concentrada na pré-tela e no ato 1, e o número é registrado em `docs/DECISIONS.md`.

### 7.6 Testes

- **Lógica (Vitest):** linha do tempo (ato, anos e frase em instantes conhecidos; continuidade nas trocas de ato), formato do contador, conversão das imagens (mesma semente → mesmos pontos; nenhum ponto fora da figura).
- **Navegador (Edge):** primeira visita toca a abertura e entrega o atlas; "Pular" funciona; o lembrete é gravado; a segunda visita toca só o trecho final; `?abertura` força; `?semabertura` desliga; depois da entrega, o gancho de teste do atlas responde como hoje.
- **Suíte existente:** continua passando, com uma única mudança compartilhada em `playwright.config.ts`. Os testes atuais abrem `/`, `/?webgl` e `/` com outras consultas, então um parâmetro no endereço base não sobreviveria. O lembrete de "já viu" também não serve, porque ainda toca a versão curta. A saída é um valor próprio no armazenamento local que **desliga a abertura por completo**, injetado pela configuração (`storageState`) nos projetos `e2e` e `perf`. Os testes da própria abertura trocam esse valor.
- **Capturas por ato:** como cada quadro depende só do relógio, um gancho de teste posiciona a abertura num instante exato e gera uma imagem de cada ato, para a aprovação visual do dono.
- **Medição de fluidez** durante a abertura, com os números em `docs/DECISIONS.md`.

## 8. Ordem de construção

1. **Teste descartável de aparência.** Antes de qualquer outra coisa, numa página à parte, três trechos: (a) nuvem → estrela; (b) uma figura em partículas (o peixe); (c) o amanhecer de §6.5, com a figura humana de luz se abrindo em clarão sobre uma captura de tela do atlas no tema claro, o que também prova o encaixe de pose. O dono aprova o visual. Esse código é jogado fora.
2. Com o visual aprovado: o plano de implementação completo (`docs/superpowers/plans/`), executado nesta ordem geral: lógica pura e conversão das formas → desenhista de partículas → sequência e textos → contato com o atlas e entrega → caminhos alternativos → medições e capturas.

O teste de aparência pode mudar este design (por exemplo, a quantidade de partículas, a forma do contador ou o estilo das figuras). Se mudar, o documento é atualizado antes do plano.

## 9. Riscos

| Risco | Como é tratado |
|---|---|
| **As figuras ficarem feias em partículas.** É o maior risco. | Teste de aparência primeiro; imagens com volume e contraste já aprovados; variações novas no ChatGPT se preciso |
| **O amanhecer ficar feio**: luz aditiva some sobre fundo claro, e a troca passa por um cinza | Clarão em vez de dissolução (§6.5); provado no teste de aparência antes do plano |
| Os dois desenhistas disputarem a placa de vídeo | Medição com meta explícita (§7.5); plano B definido |
| A compilação do atlas engasgar a animação | Preparação nos momentos que disfarçam; pausa do desenho do atlas |
| A transformação entre figuras muito diferentes parecer bagunça | Desfazer em redemoinho e recompor, em vez de interpolar direto |
| A figura humana não coincidir com o corpo do atlas | Mesmas coordenadas e mesma câmera; gerada a partir da pele do próprio atlas |
| A pele do atlas é feita de cerca de 256 retalhos | A conversão sorteia pontos pela área dos triângulos, e as emendas não aparecem numa nuvem de pontos |
| Frases e contador ilegíveis na passagem do escuro para o claro | A cor do texto acompanha o fundo; conferir nas capturas do ato 6 |
| A reserva WebGL2 se comportar diferente | A abordagem por relógio não usa cálculo na GPU fora do desenho; teste de navegador com `?webgl` |
| Os testes do atlas quebrarem por causa da abertura | Valor de desligar no armazenamento local, injetado numa única mudança na configuração dos testes (§7.6) |

## 10. Deixado para quem constrói

- Quantidade de partículas por nível de qualidade e o critério exato de redução.
- Funções de turbulência, curvas de aceleração e tamanhos das partículas.
- Cores de cada ato (em `palette.ts`), tipografia e posição do contador e das frases.
- Como a Terra ganha continentes e oceanos por código.
- Tempos exatos de cada ato e de cada forma.
- Formato dos arquivos de nuvens de pontos.
- Como a preparação do atlas é distribuída ao longo da abertura, dentro da meta de §7.5.
- A forma exata de `whenReady()` e da pausa do desenho no motor.

## 11. Datas e fontes

Levantadas por busca na web em 20/11/2026. **Li os resumos dos resultados, não cada página.** Os valores do roteiro são arredondamentos destes. Antes de os textos irem para a tela, vale abrir as páginas marcadas com "conferir".

| Fato | Valor usado | Fonte e observação |
|---|---|---|
| Idade do Universo | ~13,8 bilhões de anos | [Universe Today](https://www.universetoday.com/articles/when-did-the-first-stars-form) |
| Primeiras estrelas | ~13,5 bilhões de anos atrás | Estimativas entre 180 e 350 milhões de anos após o início; as fontes não concordam entre si. [Sky & Telescope](https://skyandtelescope.org/astronomy-news/early-star-formation-presents-new-cosmic-mystery/), [Science News](https://sciencenews.org/?p=24366) |
| Vida de uma estrela massiva | ~10 milhões de anos | De poucos milhões a dezenas de milhões, conforme a massa. [AMNH](https://amnh.org/exhibitions/permanent/the-universe/stars/high-mass-stars), [arXiv 2502.06614](https://www.arxiv.org/pdf/2502.06614) |
| Sistema Solar | ~4,6 bilhões de anos (4,567) | [Universidade de Münster](https://www.uni-muenster.de/news/view.php?cmdid=11372&lang=en), [Nature Geoscience 2010](https://ui.adsabs.harvard.edu/abs/2010NatGe...3..637B/abstract) |
| Terra | ~4,54 bilhões de anos | Wikipedia, "History of Earth", segundo o resumo da busca. Conferir: não tenho o endereço exato da página. Não aparece no roteiro; o ato 4 usa a data do Sistema Solar |
| Primeiras evidências de vida | ~3,5 bilhões de anos | Evidência mais antiga sem contestação; há indícios disputados mais antigos. [Wikipedia, Earliest known life forms](https://en.wikipedia.org/wiki/Earliest_known_life_forms), [NCSE](https://ncse.ngo/earliest-evidence-life) |
| Primeiros peixes | ~520 milhões de anos (518) | [Museu de História Natural de Londres](https://www.nhm.ac.uk/discover/prehistoric-fish-timeline.html) |
| Primeiros a andar em terra | ~375 milhões de anos | [Universidade Estadual do Arizona](https://askanexpert.asu.edu/anthropology/vertebrates), [Museu de História Natural de Londres](https://www.nhm.ac.uk/discover/prehistoric-fish-timeline.html) |
| Primeiros mamíferos | ~210 milhões de anos | Entre 205 e 225 milhões, conforme a definição de "mamífero". [Wikipedia, Morganucodon](https://en.wikipedia.org/wiki/Morganucodon), [Scientific American](https://www.scientificamerican.com/article/the-ascent-of-mammals/) |
| Ancestrais que andam em pé | ~7 milhões de anos | Candidato mais antigo (Sahelanthropus); o primeiro bípede não é conhecido com certeza. Live Science, segundo o resumo da busca. Conferir: o endereço devolvido é [uma página de seção](https://www.livescience.com/archaeology/human-evolution), não o artigo |
| Homo sapiens | ~300 mil anos | Entre 280 e 350 mil. [Museu de História Natural de Londres](https://www.nhm.ac.uk/discover/news/2017/june/oldest-known-homo-sapiens-fossils-discovered-in-morocco.html), [Smithsonian](https://www.smithsonianmag.com/science-nature/an-evolutionary-timeline-of-homo-sapiens-180976807/) |

Primeiros primatas (~66 milhões de anos, [Universidade de Washington](https://washington.edu/news/2021/02/24/earliest-primate-fossils)) não entram no roteiro; ficam registrados por causa da mudança descrita em §5.2.

## 12. O que o teste de aparência mostrou (20/11/2026)

O teste descartável (`spike/abertura/`) cobriu três trechos isolados: nuvem → estrela, as cinco figuras em partículas e o amanhecer sobre uma captura do atlas. Não cobriu a explosão, o Sol, a Terra nem a passagem direta de uma figura para a outra.

### 12.1 Veredito do dono

- Gostou do visual e da animação; achou as transições "ótimas" e o amanhecer "fenomenal".
- Na primeira versão (300 mil partículas) achou que **faltava resolução**. Com 600 mil e a passada de nitidez: "melhorou demais e ficou boa".
- Confirmou que quer **uma sequência única e contínua** no produto, e não trechos isolados.
- **Cor das figuras: azul**, escolha do dono ("a melhor de todas, disparado").
- **Se o site for publicado**, quer um aviso sobre as simplificações científicas e as datas, ou uma conferência mais cuidadosa antes (§11 diz o que falta conferir).

### 12.2 O que passa a valer no design

- **600 mil partículas** no nível máximo de qualidade.
- **Partícula com núcleo nítido**, não disco macio. Disco macio só para o gás.
- **Superamostragem** até 1,5×, com teto de **6 milhões de pixels**. Com teto de 9 milhões a nuvem caiu para cerca de 30 quadros por segundo.
- **O gás é o limite de desempenho**, não a quantidade de partículas: partículas grandes preenchem muita tela. Mistura que funcionou: 25% de nuvens grandes e macias (6× o tamanho do grão) e 75% de grãos finos.
- **A força de cada partícula segue o brilho da imagem**, com o brilho esticado por figura (percentis 4 a 98). Sem isso as figuras viram manchas brancas chapadas.
- **A figura humana não recebe reforço de brilho pela normal da superfície**: ele acendia as emendas dos retalhos da pele. O contorno já brilha sozinho.
- **O clarão do amanhecer funciona** como proposto em §6.5, e a figura humana coincide com o corpo do atlas (conferido com o atlas por baixo).

### 12.3 Medições (Edge, WebGPU, 2560 × 1440, tocando, só a abertura)

| Trecho | Média por quadro | Pior quadro |
|---|---|---|
| Nuvem → estrela | até 14,9 ms | 20 ms |
| Figuras | até 5,8 ms | 11 ms |
| Amanhecer | até 10,4 ms | 17 ms |

No primeiro segundo depois de abrir a página houve quadros de 350 a 400 ms. É o tempo de preparação que a pré-tela existe para cobrir (§6.1).

### 12.4 O que o teste não provou

- A reserva WebGL2 (`?webgl`) nunca foi aberta.
- Os dois desenhistas ao mesmo tempo (abertura + atlas carregando) nunca foram medidos.
- O teste troca de forma reenviando 600 mil pontos para a placa de vídeo. A sequência completa tem onze formas; o custo dessa troca no meio da animação não foi medido.
- Cada nuvem de pontos pronta pesa 9,6 MB. Seis figuras somariam 58 MB, mais que os 42,7 MB do atlas. O produto não pode carregar isso: as figuras passam a ser geradas no navegador a partir das próprias imagens (cerca de 1 MB no total), fora do fio principal.

Esses quatro pontos são as primeiras tarefas do plano.

### 12.5 Ajustes meus ao roteiro, ainda não vistos pelo dono

- **No ato 1 o contador corre de 13,8 para 13,5 bilhões de anos**, em vez de ficar parado em 13,5. É a regra de §6.4: o contador não pode parecer parado.
- **Tempos da escada da vida:** cada forma leva cerca de 1,6 s para se formar e fica cerca de 2 s na tela.

## 13. O que mudou na construção (20/11/2026)

O que foi construído difere deste documento nos pontos abaixo. Medições em `docs/abertura/MEDICOES.md`; decisões e pendências em `docs/DECISIONS.md`, seção "Abertura cósmica".

### 13.1 Decididas pelo dono durante a construção

- **Pré-tela de cerca de 5 s, também para quem volta** (§6.1 e §7.2 falavam em 1 s ou menos). O atlas carregando por baixo travava a animação por 0,3 a 2,3 s de cada vez; por isso ele se prepara inteiro durante a pré-tela e fica parado enquanto a animação toca. O dono aceitou: "ele piscando mostra que está trabalhando e não travado". Medido com o atlas de verdade: 5,5 s.
- **O que sobra da explosão** é uma bolha quase redonda coberta por uma rede de filamentos, não a casca ondulada da primeira versão. O dono comparou as duas e ficou com a nova.
- **Som:** fora do escopo neste documento (§2); o dono pediu um botão "Ativar som". A abertura continua muda por padrão, porque os navegadores só deixam tocar som depois de um gesto da pessoa. A música escolhida por ele é um trecho de uma faixa gerada no Gemini; o encaixe final e a licença ficaram para depois (pendência).
- **Cor das figuras:** azul.

### 13.2 Decisões minhas, ainda não confirmadas item a item pelo dono

- **Ordem na primeira visita de todas: abertura primeiro, aviso geral depois.** O aviso do site ("Antes de explorar") aparece quando o atlas é entregue, não antes da abertura.
- **"Rever a abertura" fica no rodapé**, ao lado de "Créditos", e não no painel: no painel ele empurrava o conteúdo para baixo do rodapé em janelas de 1024 × 768.
- **A figura humana do final é a do corpo que o atlas vai mostrar** (masculino ou feminino). O corpo feminino não existia quando este documento foi escrito.
- **"Pular" toca a versão curta** (poeira → figura → clarão, cerca de 4 s) em vez de cortar direto para o atlas.
- **Com a figura humana na tela, o contador e a frase vão para o lado esquerdo**, para não cobrir as pernas dela.
- **A passagem entre as figuras da escada da vida tem um redemoinho mais forte** que o do teste de aparência; com os valores antigos a forma quase não se desfazia.
- **Quem pede menos movimento ao sistema** (preferência de acessibilidade) recebe a versão curta mesmo na primeira visita.

### 13.3 Diferenças de arquitetura em relação a §7

- O motor do atlas não começa pausado. Ele liga normalmente, escondido atrás da pré-tela, porque a preparação dos materiais depende de ele estar desenhando; quando termina, a página o pausa e a animação começa. Os ganchos novos do motor são `whenLoaded`, `warmUp`, `setRendering`/`rendering` e `snapHome` (o nome `resetView` já existia, com outro comportamento).
- A vista inicial do atlas (alvo, altura, distância e campo de visão da câmera) fica em `src/engine/home-view.ts`, usada pelo motor e pela abertura; é isso que faz a figura humana pousar sobre o corpo.
- A camada do clarão existe desde o começo com um degradê transparente; criada só na hora, custava um quadro de 54 ms no instante mais visível.
- A interface do atlas (painel, cartões, rodapé) não existe enquanto a abertura cobre a tela; ela é montada quando o clarão começa a recuar.
- O plano B de §7.5 não foi necessário: a meta de fluidez foi atingida.

### 13.4 Pendências antes de uma publicação

- **Conexão lenta:** se o atlas não ficar pronto em 8 s, a animação começa assim mesmo e pode travar quando os arquivos chegarem. Resolver direito exige separar "baixar" de "processar" no motor do atlas.
- **Datas (§11):** continuam vindas de resumos de busca, não da leitura de cada página. Os créditos do site dizem que a abertura é uma encenação com datas aproximadas.
- **Licenças** das imagens geradas e da música: ver `docs/ASSETS_LICENSES.md`.
- **Celular:** a abertura não foi testada em telas pequenas nem em toque.
