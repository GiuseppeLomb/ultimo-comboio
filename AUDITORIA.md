# Auditoria gráfica do protótipo (v1.0)

Só diagnóstico: nada foi corrigido no protótipo. Feita sobre a versão publicada em `e5f952e`, que já inclui as 17 imagens novas.

## Como foi feita
- **Percurso com a câmara do jogo** (`tools/auditoria/aud_tour.cjs`), a 1280×720 e a 390×844. Cobre:
  - a abertura, em fotogramas a cada 2,5 s;
  - a estação na V1 e na V4: banco, bilheteira, estrada, fim da plataforma;
  - as carruagens 3, 2 e 1, o WC e a cabine, a bordo, na V2;
  - na V3, as almas e a Inês, a paragem no túnel e o túnel por fora;
  - na V4, as almas de pé e o Custódio na beira da plataforma;
  - na V5, a viagem e o apagão; na V6, a passagem entre carruagens e a cabine;
  - os 4 finais, primeiro diapositivo e cartão.
- **Grandes planos com câmara livre** (`tools/auditoria/aud_close.cjs`, 38 planos): personagens, poses, interseções, objetos e exterior do comboio.
- **Fotograma a fotograma** (`tools/auditoria/aud_frames.cjs`). Cada fotograma desenhado é lido na GPU: luminância, diferença para o anterior, cortes, pretos súbitos e fotogramas isolados (flash). Os fotogramas à volta de cada anomalia são guardados.
  - Segmentos medidos: título, abertura completa, estação, chegada, entrar, dentro, partida e viagem, túnel da V3, mudança de volta, sair, abrir um objeto, morte, final 4.
  - Total: cerca de 33 000 fotogramas a 1280×720.
  - Tempos de fotograma com CPU normal e com CPU 4× mais lenta (aproximação a um telemóvel médio), a 390×844.
- **Clicáveis contra a geometria visível** (`tools/auditoria/aud_hits.cjs`). Para cada caixa de clique ativa de `objects.js` e `train_objects.js`, em cada volta de V1 a V6, conta os triângulos visíveis que tocam na caixa e de que textura são.
  - Respeita a visibilidade, a transparência e os cortes do comboio por planos de altura.
  - Personagens contam pela caixa envolvente do esqueleto.
- **Medições numéricas** (`tools/auditoria/aud_num.cjs`): posição dos ossos das almas sentadas e alternâncias do corte do comboio ao andar até à borda e voltar.
- Ferramentas: Playwright (Apache 2.0) com o Edge. Os scripts estão em `tools/auditoria/` para o produto repetir as mesmas medições.
- Para isto o modo `?debug=1` passou a expor o renderizador, a câmara, a cena, os clicáveis, as texturas e os materiais. O jogo normal não muda.

Gravidade: **alta** (salta à vista em jogo normal e estraga a cena), **média** (vê-se com atenção ou em certos sítios), **baixa** (pormenor).

## Resumo
| Área | Alta | Média | Baixa |
|---|---|---|---|
| Personagens (A) | 2 | 4 | 2 |
| Cenário e objetos (B) | 1 | 7 | 3 |
| Clicáveis sem nada visível (C) | 0 | 3 | 1 |
| Fluidez e transições (D) | 1 | 3 | 3 |

O que mais estraga a imagem:
1. As animações do esqueleto masculino são aplicadas sem conversão aos modelos femininos (almas e Inês de braços para trás).
2. A pose sentada é feita à mão.
3. A transparência pontilhada continua na bilheteira.
4. Há cortes secos para preto nas mudanças estação/viagem.
5. Os objetos da cabine, da bilheteira e o exterior do comboio têm muito pouco desenho.

---

## A. Personagens e animação

**A01 — Braços para trás nas personagens femininas (alta)**
- **Onde:** carruagem 3 (Maria, Rita, Laura), sentadas na V3 e V5 e de pé na V4 e V6; também a Inês (A07).
- **Captura:** `docs/auditoria/a01_bracos_almas.jpg`
- **Medição:** com a alma sentada, as mãos ficam 0,31–0,34 m atrás da anca e 0,3–0,4 m acima dela (Maria: anca a y 0,87, mão a y 1,25 e z −0,34, com o corpo virado para +z). Nos homens (Joaquim, padre, Fernando) as mãos ficam ao lado da anca.
- **Causa:** `src/render/actors.js:17` junta num só conjunto as animações de `base_anim.glb`, feitas para o esqueleto do homem de fato, e `actors.js:88` aplica-as a qualquer modelo. O `woman.glb` tem os ossos dos braços orientados de outra forma em repouso, por isso as mesmas rotações levam os braços para trás.
- **Produto:** animações feitas para cada esqueleto (Universal Animation Library da Quaternius) ou conversão de cada animação com `SkeletonUtils.retargetClip`, mais um teste que mede a posição das mãos.

**A02 — Pose sentada feita à mão (alta)**
- **Onde:** almas sentadas (V3, V5), Custódio no banco (V2–V3) e Inês sentada.
- **Captura:** `a02_pose_sentada.jpg`
- **O que se vê:** pernas dobradas a 90° de forma rígida; braços sem pose, caídos ou para trás (A01); mãos e pernas a atravessar o assento e o encosto; o padre de lado parece meio dentro do banco.
- **Causa:** `src/render/characters.js:99` (`sitPose`): roda só coxas e canelas a partir de um fotograma do "Idle", repõe os pés (ossos IK presos à raiz) e assenta a anca a uma altura fixa de 0,52 m. Não há animação de sentar nem ajuste ao banco.
- **Produto:** animações "sentar", "sentado parado" e "levantar-se" a sério, com mistura suave, e mãos no colo.

**A03 — Almas de pé congeladas a meio de um passo e umas dentro das outras (média)**
- **Onde:** corredor da carruagem 3 (V4) e passagem para a carruagem 2 (V6).
- **Captura:** `a03_almas_de_pe.jpg`
- **Causa:** `src/game/story.js:84` (`soulStand`) usa um fotograma fixo do "Walk" (a meio do passo, braços para trás). Na V6 as posições estão fixas a 0,55 m umas das outras (`story.js:97`), sem colisão entre almas.
- **Produto:** pose de pé própria (zombie idle) com respiração; solavancos animados; espaçamento com colisão entre personagens.

**A04 — Custódio deitado atravessa o banco; jornais suspensos no ar (média)**
- **Onde:** banco da plataforma, V1.
- **Captura:** `a04_custodio_deitado.jpg`
- **Causa:** `characters.js:50–52` (`makeHomeless`) usa o último fotograma do "Death" e coloca o corpo pela caixa envolvente. Os jornais têm posições e ângulos fixos, um deles na vertical.
- **Produto:** pose de deitado (animação "dormir no banco" ou pose ajustada no Blender) e jornais pousados sobre o corpo.

**A05 — Nuno segura a lanterna "no ar" (média)**
- **Onde:** com a lanterna na mão (V2–V6); a Inês na Troca tem o mesmo problema.
- **Captura:** `a05_lanterna_nuno.jpg`
- **O que se vê:** a lanterna fica 28 cm abaixo do pulso, à altura da coxa, atravessa a perna e a mão fica vazia.
- **Causa:** `story.js:236–237` copia a posição do pulso menos 0,28 m. Não está presa ao osso e não há pose de segurar.
- **Produto:** prender a lanterna ao osso da mão (`Actor.attach`) e criar uma camada de animação de braço a segurar.

**A06 — Jornal na cara das almas parece uma caixa branca (baixa)**
- **Captura:** `a02_pose_sentada.jpg` e `a03_almas_de_pe.jpg`
- **Causa:** `characters.js:16` (`newspaperFace`): 4 quadriláteros planos com a textura de jornal muito clara.
- **Produto:** jornal amarrotado com volume e mais escuro (tinta, humidade, sangue).

**A07 — Inês com o braço esticado de lado (média)**
- **Captura:** `a07_ines_braco.jpg`
- **Causa:** a mesma do A01 (modelo feminino com as animações do masculino).
- **Produto:** a mesma do A01.

**A08 — Custódio de pé com pernas afastadas e pose sem peso (baixa)**
- **Onde:** beira da plataforma (V4–V6) e banco (V2).
- **Captura:** `a08_custodio_de_pe.jpg`
- **Causa:** `story.js:153` usa `standPose(a, 0.15)`, um fotograma do "Idle"; no banco usa a pose à mão do A02.
- **Produto:** pose de pé virado para a via (ombros caídos) e animação de virar-se para o choque do rosto.

## B. Cenário e objetos

**B01 — Grelha de pontinhos nas paredes da bilheteira (alta)**
- **Onde:** ao entrar na bilheteira ou ao passar atrás dela, em todas as voltas.
- **Captura:** `b01_pontinhos_bilheteira.jpg`
- **Causa:** `src/main.js:1009` deixa a fachada a 14% (`fB = 0.14`), e o shader faz a transparência com dithering Bayer. É o mesmo defeito que já foi corrigido no comboio.
- **Produto:** o mesmo corte por planos de altura usado no comboio (paredes baixas e limpas).

**B02 — Janelas do comboio com um "X" branco (média)**
- **Onde:** todas as janelas, por dentro e por fora.
- **Captura:** `b02_janelas_x.jpg`
- **Causa:** `src/render/textures.js:538`: o reflexo do vidro é uma risca diagonal (`|x − y| < 3`) numa textura de 32 px, esticada a cada janela inteira.
- **Produto:** vidro com reflexo suave e diferente em cada janela, sujidade, gotas e o interior a ver-se.

**B03 — Vidros partidos da V5 em blocos enormes (média)**
- **Captura:** `b03_vidro_partido.jpg`
- **Causa:** `textures.js:543` desenha a estrela de rachas em 32×32 px.
- **Produto:** decalques de rachas em alta resolução, com variações e alguns vidros a faltar.

**B04 — Exterior do comboio quase liso (média)**
- **Onde:** comboio parado ou a chegar.
- **Captura:** `b04_exterior_comboio.jpg`
- **O que se vê:** vermelho uniforme; as portas do lado da câmara não se distinguem; não há engates, degraus, frisos nem números; os faróis são dois quadrados brancos.
- **Causa:** `src/render/train.js:20` (`sideWall`) e o resto da caixa são caixas com uma só textura; os faróis são `M.tube`.
- **Produto:** composição modelada (Kenney Train Kit como base, ou modelação própria), com variações por carruagem, desgaste e decalques.

**B05 — Cabine ilegível (média)**
- **Onde:** cabine, V2–V6.
- **Captura:** `b05_cabine.jpg`
- **O que se vê:** consola, lugar e rádio são caixas escuras; o para-brisas desaparece acima de 1,05 m quando estás dentro (C01); o suporte da lanterna parece a flutuar.
- **Causa:** `train.js` (cabine em caixas) e o corte por planos, que também se aplica à frente da cabine.
- **Produto:** cabine modelada com mostradores, manípulo e rádio legíveis; a parede da frente fica de fora do corte.

**B06 — Objetos da bilheteira são caixas sem desenho (média)**
- **Onde:** TV, mesa, cofre, telefone e gaveta.
- **Captura:** `b06_bilheteira_objetos.jpg`
- **Causa:** `src/render/station.js`: caixas com texturas de 32 px.
- **Produto:** modelos low-poly próprios (CC0) para TV de tubo, cofre, telefone de disco e secretária com gaveta.

**B07 — Linha escura diagonal atravessa o ecrã dentro do comboio parado (média)**
- **Onde:** carruagens 3 e 2 com o comboio na estação, em todas as voltas.
- **Captura:** `b07_linha_diagonal.jpg`
- **Causa:** é a árvore em (−24; 6,5) e são os postes telegráficos em z 10,5 (`src/data/station.js:59`, `src/render/station.js:263`), do lado da câmara. Com o Nuno dentro, a câmara fica por cima deles e nada os corta.
- **Produto:** esconder ou cortar o que fica entre a câmara e o Nuno (o mesmo corte por planos) e afastar a vegetação alta da via do lado da câmara.

**B08 — Perto do banco, o tejadilho do comboio ocupa meio ecrã (média)**
- **Onde:** comboio parado e o Nuno junto ao banco ou ao meio da plataforma.
- **Captura:** `b08_tejadilho_tapa.jpg`
- **Causa:** `main.js:1102`: o enquadramento puxa a câmara até mostrar metade do tejadilho, mesmo quando o Nuno está a olhar para outra coisa.
- **Produto:** enquadramento que dá prioridade ao que está perto do Nuno; o comboio entra só na chegada e na partida, ou como silhueta.

**B09 — Poças de luz das portas com forma de quadrado ou oval (baixa)**
- **Onde:** plataforma com as portas abertas.
- **Causa:** `train.js`: quadrilátero aditivo com textura radial.
- **Produto:** luz real (luzes pontuais ou projeção) com a forma da porta e bordas suaves.

**B10 — Túnel por fora quase preto e sem forma (média)**
- **Onde:** saída na paragem da V3.
- **Captura:** `b10_tunel.jpg`
- **Causa:** `train.js` (`buildTravel`): paredes cortadas, sem abóbada nem detalhe, e luzes apagadas.
- **Produto:** túnel modelado (tijolo, nichos, cabos, água), luz de lanterna e de fósforo, e o signo de giz a brilhar.

**B11 — Tejadilho com as mesmas manchas repetidas em todo o comprimento (baixa)**
- **Captura:** `b08_tejadilho_tapa.jpg`
- **Causa:** `src/render/materials.js:62` usa `T.metal`, com padrão repetido de 1,5 em 1,5 m.
- **Produto:** texturas maiores e não repetidas, com variações por carruagem.

**B12 — Texturas repetidas em todo o lado (baixa)**
- **Onde:** betão, gravilha, paredes, bancos.
- **Captura:** várias (`b07`, `b08`).
- **Causa:** uma textura de 32–64 px por material, repetida.
- **Produto:** variações e regras de vizinhos diferentes (ver o PLANO_PRODUTO).

## C. Clicáveis sem nada visível (script `aud_hits.cjs`)
Resultado completo em cada volta (triângulos visíveis dentro da caixa):

| Clicável | V1 | V2 | V3 | V4 | V5 | V6 | O que tem |
|---|---|---|---|---|---|---|---|
| **vidro** (cabine) | 0 | 0 | 0 | 0 | 0 | 0 | nada |
| radio | 4 | 32 | 4 | 4 | 4 | 32 | restos de caixa |
| intercom | 9 | 9 | 9 | 9 | 9 | 9 | bagageiro e parede, sem intercomunicador |
| jornal (1983) | 61 | 59 | 59 | 59 | 59 | 59 | V1: jornal no chão; V2+: chão vazio e a chave do Custódio |
| calendario, espelho, janela, grafitos, rolo, apito | 5–14 | | | | | | decalques ou peças pequenas, mas existem |
| restantes (banco, mala, mapa, gancho, suporte, cofre, TV, telefone, gaveta, caixote, lanterna, almas, Custódio) | ≥ 16 | | | | | | geometria visível |

**C01 — "Vidro riscado" sem nada (média)**
- **Causa:** o para-brisas (`train.js:154`) fica acima do corte de 1,05 m quando estás dentro e desaparece; o risco "Três apitos não são para ti." nunca foi desenhado (`train_objects.js:92`).
- **Produto:** para-brisas fora do corte e risco como decalque.

**C02 — "Intercomunicador" sem modelo (média)**
- **Causa:** `train_objects.js:21` só define a caixa de clique.
- **Produto:** altifalante na parede, com luz quando fala.

**C03 — "Rádio" quase invisível (baixa)**
- **Causa:** a caixa (`train_objects.js:88`) fica quase toda acima do corte de 1,05 m.
- **Produto:** rádio abaixo do corte ou fora dele.

**C04 — "Jornal" de 1983 no chão vazio a partir da V2 (média)**
- **Causa:** `story.js:151` e `156` escondem os jornais quando o Custódio se senta ou se levanta, mas o clicável (`objects.js:33`) continua ativo.
- **Produto:** o jornal fica no chão em todas as voltas (ou o clicável acompanha-o).

## D. Fluidez, cortes e flashes

Tempos de fotograma a 390×844 com a CPU 4× mais lenta e sem limite de fotogramas:

| Segmento | p50 (ms) | p95 (ms) | máx. (ms) | > 33 ms | > 50 ms |
|---|---|---|---|---|---|
| título | 5,4 | 6,2 | 19,5 | 0 | 0 |
| abertura | 5,6 | 6,5 | 43,8 | 1 | 0 |
| estação | 5,5 | 6,4 | 9,3 | 0 | 0 |
| chegada | 5,6 | 6,7 | 13,2 | 0 | 0 |
| entrar / dentro | 5,5 | 6,6 | 12,7 | 0 | 0 |
| partida e viagem | 5,6 | 6,6 | 12,6 | 0 | 0 |
| túnel V3 | 5,6 | 6,6 | 40,8 | 1 | 0 |
| mudança de volta | 7,6 | 10,1 | 18,2 | 0 | 0 |
| abrir um objeto | 7,5 | 10,1 | **139,7** | 2 | 1 |
| morte | 7,3 | 9,3 | 16,2 | 0 | 0 |
| final 4 | 6,4 | 8,7 | **139,1** | 2 | 1 |

**D01 — Corte seco do título para preto (média)**
- **Onde:** ao carregar em Novo jogo ou Continuar.
- **Captura:** `d01_titulo_para_preto.jpg`
- **Medição:** luminância 37 → 0 de um fotograma para o seguinte; a estação está desenhada por trás do título e passa a preto enquanto o título ainda desvanece.
- **Causa:** `main.js:305` (`beginIntro`) põe `game.fadeIn = 1` (preto) no mesmo instante em que o título começa a desvanecer em CSS (1,2 s).
- **Produto:** o título desvanece para preto e a abertura nasce de preto, ou a abertura já desenhada por trás.

**D02 — Corte seco para preto ao passar da estação para a viagem e da viagem para a estação, a bordo (alta)**
- **Onde:** fim da partida e chegada seguinte, em todas as voltas.
- **Captura:** `d02_viagem_corte_preto.jpg`
- **Medição:** luminância 27 → 2 e 43 → 2 num fotograma, depois aclara em cerca de 1 s.
- **Causa:** `main.js:639`: o comboio é teletransportado para a zona da viagem (`travelX`) e esconde-se o salto com `fadeIn = 0.9`, que começa já escuro.
- **Produto:** viagem contínua (o mundo desliza à volta do comboio) ou um fade de saída antes do salto, sem corte.

**D03 — Congelamentos de cerca de 140 ms ao abrir um objeto e ao mudar de imagem num final (média)**
- **Onde:** primeira vez que se abre cada imagem.
- **Causa:** `src/ui/imagefx.js:39` (`filteredImage`) descodifica a imagem e aplica o filtro píxel a píxel no fio principal.
- **Produto:** imagens já filtradas e comprimidas (WebP/AVIF), pré-carregadas antes da cena e descodificadas num Worker.

**D04 — Picos de cerca de 40 ms no início da abertura e ao mudar de volta (baixa)**
- **Causa:** primeira compilação de shaders de materiais novos; troca de texturas por volta (`story.js:165` e seguintes: `swapTex` reenvia a textura); 6 poses de almas calculadas no mesmo fotograma.
- **Produto:** `renderer.compile` e pré-aquecimento das cenas; texturas de cada volta já na GPU.

**D05 — Abertura em retrato perde o Nuno; legendas por baixo do "Saltar" (média)**
- **Captura:** `d05_abertura_retrato.jpg`
- **O que se vê:** o plano lateral (2,5–5 s) mostra só a placa e a estrada; no plano da grua (17,5–20 s) o Nuno sai pelo fundo do ecrã; as legendas ficam por baixo do botão Saltar.
- **Causa:** `src/game/intro.js`: câmaras pensadas para 16:9, sem versão para retrato.
- **Produto:** planos com enquadramento próprio para retrato e legendas acima do botão.

**D06 — Abertura no computador: Nuno minúsculo no plano de frente e cortado na grua (baixa)**
- **Captura:** `d06_abertura_computador.jpg`
- **O que se vê:** entre 7,5 e 12,5 s o Nuno ocupa poucos píxeis no meio do escuro; entre 17,5 e 20 s a grua corta-lhe a cabeça no fundo; a passagem entre planos é por corte.
- **Causa:** `intro.js` (planos fixos e distâncias da câmara).
- **Produto:** câmara em curvas suaves que segue o Nuno, sem cortes, com distâncias definidas para cada formato.

**D07 — Tejadilho desaparece num fotograma ao entrar e sair do comboio (baixa)**
- **Causa:** `main.js:1027` (`game.roofA` passa logo a 0 ou 1), enquanto as paredes descem em cerca de 0,15 s.
- **Produto:** o tejadilho também desce pelo corte de altura, ou faz uma transição curta.

**D08 — O que não se encontrou, com os limites da medição**
- **Fotogramas isolados (flashes):** zero em cerca de 33 000 fotogramas, entre aviso, título, abertura, estação, comboio, túnel, morte e finais.
- **Corte do comboio na borda:** não pisca; liga uma vez ao aproximar e desliga uma vez ao afastar, com folga.
- **Z-fighting e plano próximo:** não se viram nas capturas. Os decalques estão a 3–15 mm das superfícies e a câmara de jogo fica sempre a mais de 7 m.
- **Limites:** medido a 240 Hz no Edge sem GPU abrandada. Um flash de 1 fotograma a 60 Hz apareceria como 4 fotogramas aqui; foi procurado como salto e regresso de luminância, mas um flash muito pequeno no ecrã pode escapar à média. As cintilações dos candeeiros são intencionais.

**D09 — Desempenho geral (informação)**
- Com a CPU 4× mais lenta: estação a cerca de 143 fps e comboio a 81–91 fps (fase 6).
- Fora os picos dos D03 e D04, os 60 fps têm folga; falta medir num telemóvel real.

## Capturas
Todas em [`docs/auditoria/`](docs/auditoria/): `a01`–`a08` (personagens), `b01`–`b10` (cenário), `d01`–`d06` (transições). As restantes capturas do percurso (cerca de 80) e os fotogramas das anomalias ficam fora do repositório, mas os scripts voltam a gerá-las.
