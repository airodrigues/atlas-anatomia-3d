# Briefing das imagens da abertura

Este arquivo descreve, nos mínimos detalhes, as 5 imagens que precisam ser geradas para a abertura do Atlas Anatomia 3D. Cada imagem será convertida em uma nuvem de partículas de luz. As regras abaixo existem para essa conversão dar certo.

## 1. Resumo rápido

| # | Nome exato do arquivo | Figura | Vista | Formato | Tamanho |
|---|---|---|---|---|---|
| 1 | `1-celula.png` | Célula primitiva | De frente | Quadrado (1:1) | 1024 × 1024 px ou maior |
| 2 | `2-peixe.png` | Peixe primitivo | Perfil, olhando para a direita | Paisagem (3:2) | 1536 × 1024 px ou maior |
| 3 | `3-tetrapode.png` | Primeiro animal a andar em terra | Perfil, olhando para a direita | Paisagem (3:2) | 1536 × 1024 px ou maior |
| 4 | `4-mamifero.png` | Pequeno mamífero primitivo | Perfil, olhando para a direita | Paisagem (3:2) | 1536 × 1024 px ou maior |
| 5 | `5-primata.png` | Ancestral primata semiereto | Perfil, olhando para a direita | Paisagem (3:2) | 1536 × 1024 px ou maior |

- **Pasta onde salvar:** `D:\IA\projetos\Medicine\arte\abertura\` (a mesma deste arquivo).
- **Tipo de arquivo:** PNG.
- **Não é preciso desenhar:** nuvem, estrela, explosão, Sol, Terra e a figura humana final. Tudo isso é feito por código.

## 2. Regras que valem para todas as imagens

### 2.1 Cor e fundo

- Fundo **preto puro** (`#000000`) em toda a imagem, até as bordas.
- Figura **apenas em tons de branco e cinza**. Nenhuma cor.
- Nada de degradê, textura, estrelas ou vinheta no fundo.

### 2.2 Estilo da figura

- Aparência de **escultura branca fosca** iluminada por **luz frontal suave**.
- Sombreado delicado, que mostra o volume do corpo. As partes mais próximas de quem olha ficam mais claras; as bordas e reentrâncias ficam um pouco mais escuras.
- Os detalhes internos aparecem **em tons de cinza**, e não apenas como linhas de contorno. Exemplos: olho, guelras, nadadeiras, costelas sugeridas, dobras das patas.
- Estilo de ilustração científica limpa. Não é desenho animado, não é esboço a lápis, não é foto.
- Nos animais, o corpo deve parecer **arredondado, com volume de verdade**: centro do corpo claro, escurecendo aos poucos em direção às bordas. Não pode parecer um relevo plano nem uma placa.
- **Contraste amplo**: as partes mais claras quase brancas, as mais escuras em cinza bem escuro. Evite a figura inteira num cinza médio uniforme.
- Superfície **lisa**, com pouca textura granulada. A textura fina se perde na conversão; o que conta são as formas grandes.

Por que isso importa: cada região da imagem recebe partículas na proporção do seu brilho. Região clara vira muitas partículas; região escura vira poucas; preto vira nenhuma.

### 2.3 Enquadramento

- **Uma única figura** por imagem.
- **Corpo inteiro**, sem nenhuma parte cortada (cauda, patas, nadadeiras e orelhas completas).
- Figura **centralizada**, com este tamanho:
  - Peixe, tetrápode e mamífero (imagens 2, 3 e 4): cerca de **75% da largura** da imagem.
  - Célula e primata (imagens 1 e 5): cerca de **75% da altura** da imagem. O primata está semiereto, então a medida que manda é a altura.
- Os 75% são uma referência, não uma medida exata: **qualquer valor entre 65% e 85% serve**. Eu ajusto o tamanho na conversão.
- **Margem preta** em todos os lados.

### 2.4 Vista

- Imagens 2, 3, 4 e 5: **perfil exato** (vista lateral a 90°), com a cabeça **apontando para a direita**.
- Imagem 1 (célula): **vista frontal**.
- Nada de vista em ângulo (três quartos), de cima ou em perspectiva.

### 2.5 O que não pode aparecer

- Cenário: chão, água, bolhas, plantas, pedras, céu.
- Sombra projetada no chão.
- Brilho, névoa, fumaça ou halo em volta da figura. A borda deve ser nítida.
- Texto, legenda, números, setas, moldura, assinatura ou marca-d'água.
- Mais de uma figura, ou figuras repetidas em tamanhos diferentes.
- Traços muito finos e soltos, como bigodes e pelos isolados. Eles se perdem na conversão.

### 2.6 Arquivo

- **PNG**, baixado direto do gerador. Não use captura de tela.
- Tamanho mínimo: **1024 px no lado menor**. Maior é melhor.
- Não redimensione, não recorte e não edite depois de baixar.
- Se o gerador só entregar JPG ou WebP, salve assim mesmo, com a qualidade máxima, e mantenha o nome (por exemplo `2-peixe.jpg`). Eu converto.
- Se o fundo vier transparente em vez de preto, também serve.

### 2.7 Consistência entre as cinco

- Gere as cinco **na mesma conversa** do gerador.
- Depois da primeira aprovada, peça nas seguintes: "no mesmo estilo, mesma iluminação e mesmo nível de detalhe da imagem anterior".

## 3. Os cinco pedidos, prontos para colar

Cada bloco abaixo é o pedido completo de uma imagem. Copie o bloco inteiro.

### 3.1 `1-celula.png`

```text
Ilustração científica em tons de cinza sobre fundo preto puro (#000000). Uma única célula primitiva, vista frontal, centralizada, ocupando cerca de 75% da altura da imagem, com margem preta em todos os lados. Forma arredondada, levemente irregular, com membrana externa bem definida. Interior granulado, com pequenas estruturas e filamentos em tons de cinza, sem núcleo destacado. Aparência de escultura branca fosca iluminada por luz frontal suave, com sombreado delicado que mostra o volume. Borda nítida, sem brilho nem névoa em volta. Sem cor, sem cenário, sem texto, sem setas, sem moldura, sem marca-d'água. Formato quadrado.
```

### 3.2 `2-peixe.png`

```text
Ilustração científica em tons de cinza sobre fundo preto puro (#000000). Um único peixe primitivo, corpo inteiro, vista de perfil exato, cabeça apontando para a direita, centralizado, ocupando cerca de 75% da largura da imagem, com margem preta em todos os lados. Corpo alongado, olho bem marcado, guelras sugeridas, nadadeira dorsal, nadadeiras peitorais e cauda bem visíveis e completas. Peixe genérico e antigo: não é tubarão nem peixe de aquário. Aparência de escultura branca fosca iluminada por luz frontal suave, com sombreado delicado que mostra o volume e os detalhes anatômicos em tons de cinza. Borda nítida, sem brilho nem névoa em volta. Sem cor, sem água, sem bolhas, sem cenário, sem sombra projetada, sem texto, sem moldura, sem marca-d'água. Formato paisagem 3:2.
```

### 3.3 `3-tetrapode.png`

```text
Ilustração científica em tons de cinza sobre fundo preto puro (#000000). Um único tetrápode primitivo, um dos primeiros animais a andar em terra, parecido com uma salamandra robusta. Corpo inteiro, vista de perfil exato, cabeça apontando para a direita, centralizado, ocupando cerca de 75% da largura da imagem, com margem preta em todos os lados. Cabeça larga e achatada, olho bem marcado, corpo baixo e alongado, quatro patas curtas e fortes em posição de caminhada, cauda longa e completa. Aparência de escultura branca fosca iluminada por luz frontal suave, com sombreado delicado que mostra o volume e os detalhes anatômicos em tons de cinza. Borda nítida, sem brilho nem névoa em volta. Sem cor, sem chão, sem água, sem cenário, sem sombra projetada, sem texto, sem moldura, sem marca-d'água. Formato paisagem 3:2.
```

### 3.4 `4-mamifero.png`

```text
Ilustração científica em tons de cinza sobre fundo preto puro (#000000). Um único pequeno mamífero primitivo, parecido com um musaranho. Corpo inteiro, vista de perfil exato, cabeça apontando para a direita, centralizado, ocupando cerca de 75% da largura da imagem, com margem preta em todos os lados. Focinho pontudo, olho pequeno bem marcado, orelha pequena arredondada, corpo compacto, quatro patas em posição de caminhada, cauda longa e fina, completa. Pelagem sugerida apenas pelo sombreado, sem pelos soltos e sem bigodes. Aparência de escultura branca fosca iluminada por luz frontal suave, com sombreado delicado que mostra o volume e os detalhes anatômicos em tons de cinza. Borda nítida, sem brilho nem névoa em volta. Sem cor, sem chão, sem cenário, sem sombra projetada, sem texto, sem moldura, sem marca-d'água. Formato paisagem 3:2.
```

### 3.5 `5-primata.png`

```text
Ilustração científica em tons de cinza sobre fundo preto puro (#000000). Um único primata ancestral do ser humano, em postura semiereta, começando a se levantar. Corpo inteiro, vista de perfil exato, olhando para a direita, centralizado, ocupando cerca de 75% da altura da imagem, com margem preta em todos os lados. Tronco inclinado para a frente, braços longos pendendo à frente do corpo, pernas levemente flexionadas, os dois pés apoiados, sem cauda. Cabeça com testa baixa e mandíbula projetada. Pelagem sugerida apenas pelo sombreado, sem pelos soltos. Aparência de escultura branca fosca iluminada por luz frontal suave, com sombreado delicado que mostra o volume e os detalhes anatômicos em tons de cinza. Borda nítida, sem brilho nem névoa em volta. Sem cor, sem chão, sem cenário, sem sombra projetada, sem texto, sem moldura, sem marca-d'água. Formato paisagem 3:2.
```

## 4. Conferência antes de salvar

Confira cada imagem com esta lista. Se algum item falhar, peça a correção ao gerador.

- [ ] O fundo é preto, sem cenário e sem degradê.
- [ ] A figura está só em branco e cinza, sem cor.
- [ ] Há uma única figura.
- [ ] O corpo está inteiro, sem nada cortado nas bordas.
- [ ] Há margem preta em todos os lados.
- [ ] Nos animais: a vista é de perfil exato e a cabeça aponta para a direita.
- [ ] Não há chão, sombra no chão, água, bolhas ou plantas.
- [ ] Não há brilho nem névoa em volta da figura.
- [ ] Não há texto, setas, moldura ou marca-d'água.
- [ ] O estilo combina com as outras imagens já aprovadas.
- [ ] O arquivo é PNG, baixado direto do gerador, com o nome exato da tabela.

### Pedidos de correção mais comuns

| Problema | O que pedir ao gerador |
|---|---|
| Apareceu chão ou sombra | "Remova o chão e a sombra projetada; deixe a figura flutuando no fundo preto." |
| Vista em ângulo | "Refaça em perfil exato, vista lateral a 90°, cabeça para a direita." |
| Olhando para a esquerda | "Espelhe horizontalmente; a cabeça deve apontar para a direita." (Se não der, salve assim: eu espelho.) |
| Parte do corpo cortada | "Reduza a figura para caber inteira, com margem preta em todos os lados." |
| Brilho em volta | "Remova o brilho e a névoa; a borda deve ser nítida contra o preto." |
| Veio colorida | "Refaça apenas em tons de branco e cinza." |
| Só contorno, sem volume | "Preencha a figura como uma escultura branca fosca, com sombreado suave." |

## 5. Variações

Vale gerar 2 ou 3 versões de cada figura. Nomeie com uma letra no final:

- `2-peixe-a.png`, `2-peixe-b.png`, `2-peixe-c.png`

Todas ficam na mesma pasta. Eu avalio quais convertem melhor.

## 6. O que eu consigo corrigir e o que não consigo

| Consigo corrigir | Não consigo corrigir |
|---|---|
| Recortar e centralizar | Parte do corpo cortada |
| Espelhar (esquerda ↔ direita) | Vista em ângulo ou em perspectiva |
| Limpar ruído leve do fundo | Cenário misturado à figura |
| Ajustar contraste e tamanho | Detalhe que só existe em cor |
| Converter JPG ou WebP em PNG | Figura só de contorno, sem preenchimento |

## 7. O que acontece depois

1. Você salva as imagens nesta pasta.
2. Eu olho cada uma e digo quais servem e quais precisam ser refeitas.
3. Com as imagens aprovadas, entra o teste descartável de aparência (nuvem → estrela e uma figura em partículas) para você aprovar o visual.
