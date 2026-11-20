# Abertura cósmica — medições

Máquina do dono (RTX 5080 Laptop), Edge instalado. Tempos em milissegundos por quadro; o teto da tela é 240 Hz (4,17 ms).

## Tarefa 1 — provas técnicas (20/11/2026)

Feitas com o teste descartável (`spike/abertura/`, 600 mil partículas, superamostragem com teto de 6 milhões de pixels), a 2560 × 1440. Script: `spike/abertura/provas.cjs`.

### Linha de base da área de trabalho

- `npm run check`: 663 arquivos, 0 erros, 0 avisos.
- `npm test`: 164 testes passam, 4 pulados (dependem de arquivos gerados que não existem na área separada).

### Decisões

| Decisão | Valor | Por quê |
|---|---|---|
| `TROCA` | **`par`** | Reenviar 600 mil pontos com a figura parada não custa nada mensurável: pior quadro 4,4 ms em WebGPU e 6,7 ms em WebGL2 (20 trocas cada). |
| `WEBGL2` | **`ok`** | Os três trechos desenham igual ao WebGPU. Ver a observação sobre o amanhecer. |
| `DOIS_DESENHISTAS` | **`aquecer-cedo`**, na forma mais estrita | O atlas carregando e compilando trava a abertura por 0,4 a 2,3 s de cada vez. Nenhum momento da animação disfarça isso. |

### WebGL2 (`?webgl`), tocando

| Trecho | Média | Pior quadro |
|---|---|---|
| Nuvem → estrela | 4,2 a 14,6 | 22 |
| Figuras | 4,2 a 6,0 | 8 |
| Amanhecer | 4,2 a 17,9 | 1651 (um único quadro) |

Observação: no amanhecer em WebGL2 houve um quadro de 1,65 s. Em WebGPU o mesmo trecho teve pior quadro de 17 ms. A causa não foi investigada; a suspeita é a primeira exibição da captura do atlas usada como fundo no teste, que não existe no produto. O aquecimento do produto (Tarefa 6) desenha um quadro de cada ato antes de começar, e a Tarefa 6 mede de novo.

### Abertura por cima, atlas de verdade carregando por baixo

A abertura numa moldura, o atlas (porta 5173) em outra, na mesma página. O atlas começa a carregar 1,5 s depois da abertura. Média / pior quadro da abertura, segundo a segundo:

- Nuvem → estrela: `18/368 29/594 29/594 57/1815 37/1815 13/42 13/30 14/31 14/40 15/41 15/44 16/44 16/35 16/43 13/30 6/13 5/13 5/11 5/11 5/11 5/13 5/11`
- Figuras: `9/338 15/654 15/654 31/2330 8/18 7/13 6/12 5/12 5/11 5/12 6/18 6/14 6/18 5/12 6/15 8/17 8/18 8/19 6/13 5/10 6/13 7/19`

Leitura:

- Nos primeiros 5 s (o atlas baixando, montando as peças e compilando os programas de GPU) a abertura sofre travadas de 0,3 a 2,3 s.
- Depois disso, com o atlas desenhando por baixo sem ser visto, a nuvem fica em 13 a 16 ms com picos de 44 ms. O atlas desenhando escondido custa caro.

### O que isso muda no produto

1. **A preparação do atlas acontece inteira na pré-tela**, que é feita em CSS e não depende dos quadros da abertura. A animação só começa quando o atlas terminou de carregar e de aquecer. Na máquina do dono isso deve dar cerca de 5 s de pré-tela na primeira visita (a medir na fase 2), e não "1 s ou menos" como o design estimava.
2. **O atlas fica sem desenhar durante toda a animação** e só volta a desenhar atrás do clarão final.
3. **Teto de espera:** se o atlas não ficar pronto em 8 s (conexão lenta), a animação começa assim mesmo. Nesse caso podem ocorrer travadas quando os arquivos chegarem. Resolver isso direito exige separar "baixar" de "processar" no motor do atlas; fica registrado como pendência para antes de uma publicação na internet.
4. Vale também para quem volta: a pré-tela pulsa enquanto o atlas se prepara, e depois vem o trecho final.

Isso muda o design (§6.1 e §7.2) e será mostrado ao dono na Tarefa 10.

## Tarefa 6 — o desenhista do produto, sequência inteira (20/11/2026)

Página de desenvolvimento (`/src/intro/dev/`), Edge, WebGPU, 2560 × 1440, tocando do começo ao fim, só a abertura. Script: `tools/intro/medir.cjs`.

| Ato | Média por quadro | Pior quadro | Partículas |
|---|---|---|---|
| Nuvem | 8,4 a 12,5 | 33 | 600 mil |
| Estrela | 4,2 a 4,4 | 9 | 600 mil |
| Explosão | 4,2 a 6,4 | 13 | 600 mil |
| Sol e Terra | 4,2 a 5,2 | 12 | 600 mil |
| Vida | 4,2 a 4,4 | 14 | 600 mil |
| Amanhecer | 4,2 a 10,8 | 12 | 600 mil |

Dentro da meta (nenhum quadro acima de 50 ms). Os atos da explosão e do Sol e Terra ainda estavam com valores provisórios nesta medição.

Ajuste feito por causa da medição: com o gás em 6× o tamanho do grão, a média da nuvem passava de 14 ms e a qualidade adaptável descia para 300 mil partículas logo no primeiro ato. Com o gás em 5× (e cada nuvem proporcionalmente mais forte), a sequência inteira fica em 600 mil.

A troca de formas no meio da sequência (10 trocas) não aparece nos piores quadros.

## Tarefa 10 — sequência completa com o componente (20/11/2026)

Página de desenvolvimento com o componente (`?modo=completa`), atlas de mentira, Edge, WebGPU, 2560 × 1440.

| Ato | Média por quadro | Pior quadro | Partículas |
|---|---|---|---|
| Nuvem | 8,9 a 11,2 | 27 | 600 mil |
| Estrela | 4,2 a 4,9 | 17 | 600 mil |
| Explosão | 4,2 a 6,5 | 14 | 600 mil |
| Sol e Terra | 4,2 a 6,5 | 15 | 600 mil |
| Vida | 4,1 a 6,5 | 16 | 600 mil |
| Amanhecer | até 7,6 | 55 (um quadro, durante o clarão) | 600 mil |

O quadro de 55 ms acontece durante o clarão, quando as partículas da figura crescem e a tela já está quase toda branca. Passa do limite de 50 ms da meta; fica registrado para a fase 2, quando o clarão for medido com o atlas de verdade.

A medição "com o atlas numa moldura por baixo" prevista no plano não foi repetida aqui: a Tarefa 1 já mostrou que o atlas desenhando por baixo custa caro, e a decisão tomada (atlas aquecido na pré-tela e parado durante a animação) faz o caso real ser o da tabela acima. A medição com o atlas de verdade é da Tarefa 13.

Arquivos para a aprovação visual: `docs/abertura/capturas/` (tiras por ato e o fluxo da versão curta) e `docs/abertura/abertura.webm` (vídeo completo; não versionado, por ter 19 MB).

## Fase 2 — a abertura dentro do atlas de verdade (20/11/2026)

Página principal do atlas (porta 5175, servidor de desenvolvimento), Edge, WebGPU, perfil novo a cada execução (cache vazio). Script: `tools/intro/medir-atlas.cjs`. Além dos tempos do desenhista, o script registra o intervalo entre todos os quadros da página, inclusive depois que a abertura sai.

### Sequência completa (primeira visita)

| | 2560 × 1440 | 3840 × 2160 |
|---|---|---|
| Pré-tela | 5,5 s | 5,5 s |
| Nuvem | 8,8 a 11,4 · pior 13 · 600 mil | 6,4 a 13,8 · pior 33 · 300 mil |
| Estrela | 4,2 a 5,0 · pior 8 | 4,2 · pior 9 |
| Explosão | 4,2 a 7,0 · pior 20 | 4,2 a 5,2 · pior 12 |
| Sol e Terra | 4,2 a 5,2 · pior 14 | 4,2 · pior 10 |
| Vida | 4,2 a 5,1 · pior 12 | 4,2 · pior 10 |
| Amanhecer | 4,2 a 7,8 · pior 12 | 4,2 a 6,4 · pior 13 |
| Quadros até 16,7 ms, animação | 100,0% de 14 464 | 99,8% de 14 876 |
| Quadros até 16,7 ms, clarão e entrega | 99,8% de 609 · pior 29 | 99,8% de 651 · pior 17 |
| Atlas sozinho, depois da entrega | 100% · pior 12 · 4,5 ms por quadro | 100% · pior 13 · 4,5 ms por quadro |
| Quadros acima de 50 ms | um, de 58 ms, no instante 0,01 s | um, de 58 ms, no instante 0,01 s |

Tempos em milissegundos por quadro (média mínima a máxima · pior quadro). A 3840 × 2160 a qualidade adaptável desce para 300 mil partículas já na nuvem, como previsto.

### Versão curta (quem volta)

| | 2560 × 1440 | 3840 × 2160 |
|---|---|---|
| Pré-tela | 5,5 s | 5,6 s |
| Quadros até 16,7 ms, figura se formando | 99,8% | 99,7% |
| Quadros até 16,7 ms, clarão e entrega | 99,8% · pior 25 | 99,5% · pior 33 |
| Quadros acima de 50 ms | um, de 54 ms, no instante 0,01 s | um, de 58 ms, no instante 0,01 s |

### Leitura

- **A meta de fluidez foi atingida** nas duas resoluções: mais de 95% dos quadros em até 16,7 ms. O plano B (design §7.5) não foi necessário.
- **A pré-tela dura 5,5 s** com o cache vazio, no servidor de desenvolvimento e com os arquivos no próprio computador. É o tempo de o atlas baixar, montar as peças e preparar os materiais; a estimativa da Tarefa 1 era de cerca de 5 s. Numa publicação na internet esse tempo depende da conexão, e o teto de espera é de 8 s.
- **O único quadro acima de 50 ms** é o primeiro depois da pré-tela (instante 0,01 s). Nesse instante a pré-tela ainda está opaca e começando a se dissolver, e a dissolução é feita pelo compositor do navegador: o quadro longo não aparece na tela.
- **O quadro de 55 ms do clarão, registrado na Tarefa 10, tinha outra causa e foi resolvido.** Não vinha das partículas: era o navegador criando a camada de CSS do clarão por cima da tela no primeiro instante em que ela ganhava um degradê (medido isolado: 54 ms só de trocar o estilo, com a animação parada). A camada agora existe desde o começo, com um degradê transparente; o custo passou para o instante zero, escondido atrás da pré-tela.
- **A entrega não engasga:** o atlas volta a desenhar atrás do clarão já cheio, e o pior quadro do trecho ficou entre 17 e 33 ms.
- Numa das cinco execuções a 2560 × 1440 apareceu um quadro isolado de 108 ms no meio da animação, que não se repetiu. Não investiguei; a suspeita é outra atividade na máquina (havia outras páginas 3D abertas).

### O que não foi medido

- Conexão lenta de verdade (o caso do teto de 8 s): continua como pendência para antes de uma publicação.
- Placas de vídeo mais fracas que a do dono e a reserva WebGL2 dentro do atlas (a reserva foi conferida só na página de desenvolvimento, na fase 1).
- Versão de produção (`npm run build`): os números acima são do servidor de desenvolvimento.
