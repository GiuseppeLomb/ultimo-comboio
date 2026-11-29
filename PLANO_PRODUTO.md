# Plano do produto — gráficos

**Aprovado com o look L3 e as alterações marcadas "Aprovado:" abaixo.** Ordem: P1, P2, cena de teste; P3–P5 só depois de aprovada a cena de teste.

Objetivo: gráficos melhores (não topo de gama) e o mais próximos possível das imagens do jogo (`assets/imagens`), mantendo a mecânica e a história do protótipo (tag `v1.0-prototipo`, jogável em `/prototipo/`). Ponto de partida: os 31 problemas da [AUDITORIA.md](AUDITORIA.md).

Regra para todas as escolhas: primeiro open-source e CC0, depois CC-BY com crédito. Nada de licenças fechadas (por exemplo Mixamo) nem geradores com termos que não permitam redistribuir.

---

## a) Direção de arte

Fiz três maquetes a partir do próprio jogo (mesma cena e mesma câmara, sem alterar o jogo), lado a lado com uma imagem de referência:
- `docs/plano/look_estacao.jpg`: estação junto ao banco, comparada com `img_poca_reflexo`.
- `docs/plano/look_carruagem.jpg`: carruagem 3 com as almas, comparada com `img_ines_levada`.

**Resultado do P2** (feito): comparações alvo | protótipo L1 | produto L3 em [`p2_estacao_v1.jpg`](docs/plano/p2_estacao_v1.jpg), [`p2_estacao_v4.jpg`](docs/plano/p2_estacao_v4.jpg), [`p2_carruagem_v3.jpg`](docs/plano/p2_carruagem_v3.jpg) e [`p2_jogo_v1.jpg`](docs/plano/p2_jogo_v1.jpg); o que bate e o que falta está no PROGRESSO.md (secção P2).

**Aprovado: imagens-alvo** em `docs/plano/`: `alvo_estacao_v1.png`, `alvo_carruagem_v3.png`, `alvo_estacao_v4.png`. São o alvo de P2 e da cena de teste, junto com as referências de `assets/imagens`; cada comparação diz o que já bate e o que falta. O letreiro delas diz outro nome; no jogo é SANTA LUZIA.

| | L1 "PS1 fiel" | L2 "PS1 HD" | L3 "Pintura fotográfica" |
|---|---|---|---|
| Render | 400×225, como agora | 960×540 | 1280×720 internos |
| Luz | candeeiros verdes, isqueiro | uma luz âmbar dominante por cena, as outras frias e fracas | igual a L2 |
| Atmosfera | nevoeiro por distância e placas de nevoeiro | brilho e névoa à volta das luzes, névoa baixa | igual a L2 |
| Grão e cor | dithering de 15 bits | grão de película | o filtro das imagens (`tools/filtro_imagens.mjs`) passado a shader: paleta verde-água, âmbar só nas luzes, posterização de cerca de 6 níveis, Bayer, grão, mediana de 3 px |
| Texturas | 32–64 px geradas por código | fotográficas CC0 a 128–256 px | fotográficas CC0 a 256–512 px |
| Perto das imagens? | longe | a meio | o mais perto: o tom e a textura já batem com as imagens |

**O que as maquetes mostram:**
- A pós-produção sozinha não chega. Mesmo com o filtro das imagens (L3), a distância para as referências está no conteúdo: superfícies molhadas e reflexos, sujidade e ferrugem fotográficas, sangue, formas credíveis e luz âmbar a recortar volumes.
- A L3 acerta o tom. A L1 mostra o que temos.
- **Aprovado (correção):** a maquete L3 perdeu o âmbar e ficou lavada, porque a paleta foi aplicada por igual a toda a imagem e os pretos subiram. O alvo é **verde-água + UMA luz âmbar forte + pretos esmagados**, como nas imagens-alvo.

**Recomendação: L3 "Pintura fotográfica", com estes parâmetros:**
- **Resolução de render:** 640×360 no telemóvel e até 960×540 no computador, adaptativa pelo tempo de fotograma. Píxeis inteiros e quadrados como agora; o "PS1" fica no grão, no dither e na posterização, não na resolução minúscula.
- **Texturas fotográficas CC0** (ambientCG e Poly Haven), reduzidas e graduadas pela paleta do jogo antes de entrar (betão molhado, ferrugem, tinta descascada, azulejo, gravilha, tecido de banco dos anos 80).
- **Uma luz âmbar por cena** (candeeiro de sódio, isqueiro, lanterna) e o resto em verde-água frio.
- **Superfícies molhadas:** brilho especular por vértice e poças com reflexo simples (cena espelhada a baixa resolução, só onde há poças).
- **Nevoeiro em três camadas:** nevoeiro de altura no shader, placas de nevoeiro com ruído a deslizar, e cones de luz nos candeeiros e faróis.
- **Pós-produção num só passe:** paleta, posterização com Bayer, grão de película, vinheta e aberração cromática leve. Sem flashes brancos.
  - **Aprovado:** o passe preserva o âmbar nas fontes de luz e no que elas tocam: os tons quentes e saturados acima de um limiar de luminância não passam pela paleta verde-água (máscara por matiz e luminância, com transição suave), e o resto vai para verde-água.
  - **Aprovado:** pretos esmagados (cerca de 12%): curva com o ponto negro em 12% de luminância, para as sombras ficarem pretas e não cinzento-esverdeadas.
- **Low-poly mas credível:** silhuetas corretas (bancos com pés, carruagens com portas, frisos, engates), chanfros simples e oclusão ambiente nos vértices.

**Opções técnicas comparadas:**
- **Shader:** o shader próprio atual (PS1 com Gouraud), estendido, contra os materiais do three.js com `onBeforeCompile`. **Recomendo o próprio**: já tem os cortes, o snapping e o nevoeiro, e é leve no telemóvel.
- **Pós-produção:** [pmndrs/postprocessing](https://github.com/pmndrs/postprocessing) (Zlib) contra os passes próprios. **Recomendo os próprios**: um único passe, sem passo de build e sem dependência nova.
- **Nevoeiro volumétrico:** raymarching (exemplos do three.js) contra nevoeiro de altura com placas e cones. **Recomendo o segundo**: o raymarching não cabe em 60 fps num telemóvel médio.

**Limitações:**
- As maquetes só aproximam o look: L2 e L3 usam as mesmas texturas e modelos do protótipo e o filtro aplicado à captura.
- O reflexo das poças custa mais um render pequeno.
- A resolução adaptativa pode baixar em telemóveis fracos.

## b) Ambiente: muito mais assets, nada repetido

**Fontes comparadas:**

| Fonte | Licença | Bom para | Contras |
|---|---|---|---|
| [Kenney Train Kit](https://kenney.nl/assets/train-kit) | CC0, 45 peças | via, agulhas, para-choques | aspeto de brinquedo; não há regional português dos anos 80 |
| [Quaternius](https://quaternius.com) (packs de natureza e modulares) | CC0 | árvores, arbustos, ervas, pedras, adereços | estilo limpo e saturado: precisa de texturas novas e de graduação |
| [Poly Haven](https://polyhaven.com/license) | CC0 | texturas fotográficas (betão, ferrugem, gravilha), alguns modelos (bancos, barris, caixotes, vegetação) | modelos pesados: é preciso reduzir no Blender |
| [ambientCG](https://ambientcg.com) | CC0 | centenas de texturas fotográficas (tinta descascada, azulejo, alcatrão, tecido, metal) | só texturas |
| [OpenGameArt](https://opengameart.org) (filtro CC0) | CC0 ou mista | adereços low-poly, alguns packs ao estilo PS1 | qualidade e licença variam: verificar peça a peça |
| Sketchfab (filtro CC0/CC-BY) | CC0 ou CC-BY | peças específicas (telefone de disco, TV de tubo, cofre) | CC-BY obriga a crédito; qualidade e polígonos muito variáveis |

**Aprovado: origem dos assets**

| O quê | Origem | O que faço eu |
|---|---|---|
| Nuno, Inês e Custódio | GLB texturizados e com rig, fornecidos por ti | limpeza no Blender (escala, origem, redução de polígonos, materiais) e conversão das animações da Universal Animation Library para esse esqueleto. Plano B: Universal Base Characters |
| Almas | Universal Base Characters | roupa de 1983 por textura e malhas simples (casacos, saias, sotaina, farda) |
| Objetos principais: lanterna, banco do Custódio, telefone, TV, cofre, mala, rádio, intercomunicador, alavanca, rolo de destino | GLB fornecidos por ti | limpeza no Blender, materiais do jogo, compressão |
| Estrutura: carruagem, interiores do comboio, estação | primeiro modelos CC0/CC-BY existentes (Sketchfab, Poly Haven, OpenGameArt) de carruagem regional europeia e interiores de comboio; se não houver, kit modular no Blender | texturas fotográficas, chanfros e decalques. **Nunca caixas lisas** |

**Recomendação (resto):**
- **Comboio e cabine:** depois da procura acima, modelação própria no Blender só no que faltar, com base num regional dos anos 80 (Allan ou UTD português, sem copiar marcas nem números reais). Texturas da ambientCG; via e para-choques da Kenney.
- **Estação:** a mesma ordem: modelos existentes primeiro; senão kit modular próprio (paredes, cantos, portas, janelas, telhado, plataforma em troços, bordo amarelo) com texturas da ambientCG e da Poly Haven.
- **Vegetação:** Quaternius e Poly Haven, retexturizadas e reduzidas.
- **Adereços:** Poly Haven, reduzidos; OpenGameArt CC0; e Sketchfab só quando faltar algo, com crédito.
- **Blender (GPL, open-source):** é preciso, para modelar comboio, cabine e kit da estação, reduzir os modelos da Poly Haven, fazer atlas de UV, cozer oclusão ambiente nos vértices e exportar glTF. Depois, glTF-Transform (MIT) com meshopt e KTX2.

**Variações a criar (mínimo três de cada):**
- Carruagens: pintura gasta, grafitos, números, janelas partidas na V5.
- Bancos: tecido, rasgões, manchas.
- Chão: borracha, metal, sujo.
- Paredes interiores: limpas, com graffiti, com sangue.
- Plataforma: troços com fissuras, poças, ervas nas juntas.
- Edifício da bilheteira e muros.
- Plantas, árvores e ervas: quatro espécies, várias idades.
- Lixo: papel, latas, garrafas, beatas.
- Cartazes: oito ou mais, anos 80 e 90, sem marcas reais.
- Cabos e postes: catenária e cabos de sinalização.
- Sinalização: placas, marcos quilométricos, sinal luminoso.

**Regras de variação (dados, não à mão):**
- Vizinhos nunca iguais, com escolha por hash da posição e rejeição se o vizinho for igual.
- Rotação aleatória em 90° ou livre, conforme a peça.
- Tinta e desgaste por instância (cor de vértice e máscara de sujidade).
- Decalques espalhados: manchas, fissuras, ferrugem, grafitos.
- Mudanças por volta: na V4 tudo apodrece (ferrugem, água, letras caídas); na V5 o acidente (metal dobrado, vidros, inclinação).

**Limitações:**
- Modelar o comboio, a cabine e o kit da estação é o maior trabalho do produto.
- CC-BY obriga a manter créditos no ecrã de créditos.
- Um modelo CC0 de uma peça real pode copiar um desenho protegido (a Poly Haven retirou alguns por isso). Evitam-se logótipos e marcas.

## c) Personagens e animações

**O problema** (auditoria A01–A08): as animações de `base_anim.glb` são de um só esqueleto e aplicam-se sem conversão ao modelo feminino, e a pose sentada é feita à mão.

**Opções comparadas:**
1. **[Universal Base Characters](https://quaternius.com/packs/universalbasecharacters.html) com as [Universal Animation Library 1](https://quaternius.com/packs/universalanimationlibrary.html) e [2](https://quaternius.com/packs/universalanimationlibrary2.html)**, todas da Quaternius.
   - Tudo CC0, com um esqueleto humanoide único.
   - A biblioteca 1 tem mais de 120 animações: locomoção em 8 direções, rastejar, sentar, mortes.
   - A biblioteca 2 (janeiro de 2026) tem mais de 130: inclui locomoção de zombie. A versão gratuita traz cerca de 70%; a completa custa a partir de 14,99 USD.
   - As personagens base vêm em glTF, com o mesmo esqueleto (segundo o autor).
2. **Manter os modelos atuais e converter as animações da biblioteca** para o esqueleto deles (`SkeletonUtils.retargetClip` ou Blender). Funciona, mas os esqueletos são diferentes (62 ossos, com dedos e pés IK) e cada animação precisa de afinação.
3. Mixamo e semelhantes: excluídos (licença não aberta).

**Aprovado (substitui a recomendação anterior):**
- **Nuno, Inês e Custódio:** os teus GLB com rig. Limpo-os no Blender e converto para o esqueleto de cada um as animações da Universal Animation Library (opção 2 aplicada a modelos bons). Se um GLB não converter bem, plano B: Universal Base Characters vestidos no Blender (gabardina e ganga do Nuno, casaco de ganga da Inês, farda do maquinista).
- **Almas:** Universal Base Characters com o esqueleto da biblioteca (opção 1), roupa de 1983 por textura e malhas simples.
- Converter as animações uma vez no Blender e guardar só as usadas, num `.glb` por personagem.
- Validar com um teste que mede a posição das mãos e dos pés (o mesmo da auditoria).
- **Aprovado: Universal Animation Library 2 só na versão gratuita.** Se uma animação da lista abaixo só existir na versão paga, digo-te qual antes de a substituir.
- **Limitação:** cada esqueleto fornecido precisa de um mapa de ossos para a conversão; dedos e pés IK podem precisar de afinação. Se os GLB das personagens ainda não existirem quando chegar à cena de teste, aviso e paro.

**Animações novas, com transições suaves** (misturas de 0,2–0,4 s e máquina de estados por personagem):
- **Nuno:**
  - parado e cansado (respira);
  - andar, correr, corrida da abertura;
  - acender o isqueiro (braço levantado) e andar com o isqueiro aceso;
  - camada de braço a segurar a lanterna (presa à mão);
  - pegar, abrir, puxar alavanca, puxar cordão, escrever no rolo;
  - agachar a desenhar com giz;
  - susto e recuo;
  - morte: agarrado e puxado pelas almas;
  - subir e descer o degrau do comboio.
- **Almas:**
  - sentada parada (micro-movimentos, cabeça);
  - levantar-se, aos solavancos (`timeScale` 0 entre passos);
  - de pé em espera de zombie e andar de zombie aos solavancos;
  - rastejar (V5, acidente);
  - esticar o braço e agarrar (toque mortal);
  - voltar a sentar;
  - rodear em círculo (túnel do signo).
- **Inês:**
  - parada nervosa, andar, correr (chegada na V3);
  - sentar e sentada encolhida com medo (como `ret_ines_medo`);
  - segurar a lanterna e tapar a cara;
  - ser levada (arrastada para o escuro, V5);
  - seguir o Nuno.
- **Custódio:**
  - a dormir no banco (V1, com a mão de fora);
  - sentado com a cabeça caída (V2–V3);
  - de pé na beira da plataforma, a balançar (V4–V6);
  - virar-se devagar (choque do rosto);
  - estender a mão (chave);
  - final Alvorada: pegar na lanterna.

## d) Fluidez

- **Abertura:** câmara em curvas suaves (`CatmullRomCurve3` do three.js, com pontos de controlo em dados) e uma versão própria para retrato. Sem cortes nem flashes não intencionais; as legendas ficam acima do botão Saltar.
  - Comparado com o [Theatre.js](https://www.theatrejs.com) (núcleo Apache 2.0, editor AGPL): o editor é ótimo, mas acrescenta peso e passo de build. **Recomendo as curvas em dados.**
- **Transições sem preto seco:**
  - Viagem contínua: o mundo desliza à volta do comboio, que nunca é teletransportado. Se a continuidade não for possível, fade de saída antes do salto e de entrada depois (auditoria D01, D02).
  - O título desvanece para preto antes de a abertura nascer.
- **Pré-compilar e pré-carregar:**
  - `renderer.compileAsync` de cada cena antes de a mostrar (estação, comboio, túnel, finais).
  - Texturas e modelos da volta seguinte carregados durante a viagem.
  - Imagens já filtradas offline e descodificadas num Worker (D03, D04).
- **Orçamento por fotograma** (telemóvel médio, 16,6 ms):

| | Orçamento |
|---|---|
| CPU | até 8 ms |
| Desenho | até 150 chamadas e até 150 000 triângulos visíveis |
| Luzes | até 8 pontuais por vértice |
| Memória de texturas | até 64 MB na GPU |

  Repete-se a medição da auditoria (`tools/auditoria/`) com a CPU 4× mais lenta e num telemóvel real.
- **Orçamento de download** (hoje cerca de 81 MB, sobretudo PNG de 2 MB por imagem):
  - Arranque (aviso, título, estação): até 15 MB. Total: até 60 MB, carregado por partes.
  - Texturas em KTX2 (Basis ETC1S para cor, UASTC com zstd para normais e detalhe) com o `KTX2Loader` do three.js e os transcodificadores da mesma versão.
  - Modelos com meshopt (glTF-Transform, MIT).
  - Imagens das interações em WebP ou AVIF (cerca de 200 KB cada).
  - Som em Opus/OGG e AAC/m4a, como agora.
  - **Limitação:** ETC1S pode cair para descompressão em RGBA em alguns aparelhos antigos; é preciso testar em aparelhos reais.

## e) Gore no jogo 3D

**Princípios:**
- Muito gore onde faz sentido e, quando aparece, ultra exagerado.
- Nunca flashes brancos: o choque é vermelho, preto e som.
- **Gore reduzido** corta para o mínimo: sem desmembramento nem jatos, sangue escuro e pouco, e a câmara afasta-se.
- **Aprovado: morte.** O gore 3D acontece antes de `img_morte`: no pico, corte seco para a imagem. O sangue fica no chão até ao fim da volta (as poças e rastos só se limpam quando a volta recomeça).

**Momentos:**

| Momento | O que se vê no 3D |
|---|---|
| Morte por uma alma | as almas cercam e agarram; jato de sangue do pescoço, salpicos na câmara, o corpo arrastado para o escuro deixa um rasto e uma poça a crescer; no pico, corte seco para `img_morte`; o rasto e a poça ficam até ao fim da volta |
| Inês levada (V5) | puxada pelos tornozelos para debaixo dos bancos, unhas a riscar o chão (rasto), sangue nos bancos; fica o casaco numa poça |
| Rosto do Custódio (V4) | vira-se: pele esticada sem rosto que rasga; sangue escuro a escorrer pela farda; jornais encharcados |
| Estação a apodrecer (V4) | água negra-avermelhada nas poças, manchas a escorrer das paredes, moscas, carcaças pequenas, letras do letreiro caídas e manchadas |
| Acidente (V5) | carruagem inclinada, vidros partidos com sangue, metal dobrado a atravessar bancos, almas com ferimentos do descarrilamento, membros presos |
| Túnel (V3) | marcas de mãos ensanguentadas nas paredes; as almas a rodear o signo com feridas abertas |
| Finais | Maquinista: jornal colado à cara com sangue a escorrer. Troca: a mesma coisa na Inês. Fora da Linha: rasto pelo túnel. Alvorada: sem gore, para contrastar |

**Técnicas comparadas:**

| Técnica | Opções | Recomendação |
|---|---|---|
| Decalques de sangue | `DecalGeometry` (addons do three.js, MIT) contra quadriláteros próprios no chão | `DecalGeometry` nas paredes e nos bancos; quadriláteros no chão (mais baratos) |
| Poças a crescer | animação de escala e alfa de um decalque, com textura de bordo | própria |
| Jatos de partículas | [three.quarks](https://github.com/Alchemist0823/three.quarks) (MIT) contra sistema próprio em GPU | próprio (simples: gotas com gravidade, que deixam decalques ao cair), para manter o projeto sem passo de build |
| Desmembramento | peças pré-cortadas no Blender, trocadas na morte | Blender |
| Salpicos na câmara | camada no passe final (máscara animada), vermelho escuro | própria |
| Brilho molhado | especular por vértice e cor escura com reflexo | no shader atual |

**Limitações:** o gore exagerado aumenta o aviso de conteúdo. O desmembramento só funciona com as personagens novas (peças cortadas por modelo).

## f) Fases do produto, por ordem

Cada fase acaba com commit, push, PROGRESSO.md, `npm test`, o site publicado aberto e a repetição das ferramentas de `tools/auditoria/`.

| Fase | O quê | Feito quando |
|---|---|---|
| **P1 Pipeline** | Blender → glTF → glTF-Transform (meshopt, KTX2); `KTX2Loader`; imagens em WebP/AVIF já filtradas; carregamento por cena e pré-compilação; manifesto de assets; orçamentos como testes | o protótipo corre com os assets comprimidos sem mudar a imagem; download do arranque ≤ 15 MB; picos D03 e D04 abaixo de 33 ms com a CPU 4×; testes verdes |
| **P2 Look** | look L3: resolução adaptativa, luz âmbar única, nevoeiro de altura com placas e cones, passe final com paleta, posterização, Bayer e grão; texturas fotográficas CC0 nas superfícies que já existem; âmbar preservado nas luzes e pretos esmagados (~12%) | capturas lado a lado com as imagens-alvo e as referências, a dizer o que já bate e o que falta; 60 fps com a CPU 4× (p95 ≤ 16,6 ms) |
| **Cena de teste** (aprovado, depois de P2) | banco do Custódio, 10 m de plataforma, candeeiro, Nuno e Custódio, em V1 e V4; comparada lado a lado com `alvo_estacao_v1`, `alvo_estacao_v4` e `ret_custodio_jornais` | capturas com o que bate e o que falta; **paro para aprovação antes de P3–P5**; se faltarem os GLB das personagens, aviso e paro |
| **P3 Personagens** | personagens base com a biblioteca de animação, roupas, máquinas de estados, prender a lanterna à mão | A01–A08 fechados; teste das mãos e pés verde; nenhuma interseção visível nos grandes planos da auditoria |
| **P4 Comboio** | composição e cabine novas (exterior, interior, WC, cabine legível), variações por carruagem, vidros, versões V4 e V5 | B02–B05 e C01–C03 fechados; o script dos clicáveis sem zeros |
| **P5 Estação e ambiente** | kit modular, bilheteira nova, vegetação, adereços, cartazes, cabos, sinalização, regras de variação e corte por planos na bilheteira | B01 e B06–B12 e C04 fechados; nenhum vizinho igual (teste); B07 sem objetos entre a câmara e o Nuno |
| **P6 Câmara e transições** | abertura em curvas (computador e retrato), viagem contínua, fades, enquadramento perto do comboio | D01, D02, D05–D07 fechados; zero cortes para preto e zero fotogramas isolados no script fotograma a fotograma |
| **P7 Gore 3D** | os momentos e as técnicas da secção e), e "Gore reduzido" | cada momento capturado com e sem gore reduzido; sem flashes brancos (teste de luminância) |
| **P8 Polimento e versão 2.0** | telemóvel real (Android e iPhone, também o som), Firefox, acessibilidade, desempenho final, créditos de todos os assets | auditoria repetida sem problemas altos ou médios abertos; 60 fps num telemóvel médio real; protótipo mantido em `/prototipo/` |

## Fontes
- Quaternius: [Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html), [Universal Animation Library 2](https://quaternius.com/packs/universalanimationlibrary2.html) ([OpenGameArt](https://opengameart.org/content/universal-animation-library-2), [itch.io](https://quaternius.itch.io/universal-animation-library-2)), [Universal Base Characters](https://quaternius.com/packs/universalbasecharacters.html).
- [Kenney Train Kit](https://kenney.nl/assets/train-kit) ([OpenGameArt](https://opengameart.org/content/train-kit)).
- [Licença da Poly Haven](https://www.polyhaven.com/license) e [FAQ](https://docs.polyhaven.com/en/faq); [ambientCG](https://ambientcg.com).
- three.js: [KTX2Loader](https://threejs.org/docs/pages/KTX2Loader.html) e o [README do Basis](https://app.unpkg.com/three@0.185.0/files/examples/jsm/libs/basis/README.md); [KTX-Software](https://www.github.com/KhronosGroup/KTX-Software/wiki).
