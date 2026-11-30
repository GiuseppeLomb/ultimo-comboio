# PROGRESSO — Último Comboio

Jogar: https://giuseppelomb.github.io/ultimo-comboio/ · Modo de teste: `?debug=1`
Fonte de verdade da história, estilo e mecânicas: **GUIAO.md** (manda sobre o enunciado original).
Testes da lógica: `node --test tests/logic.test.mjs`. Calibração de personagens: `tests/actors.html`.
Depois de pôr imagens em `assets/imagens/<id>.png`: `node tools/listar-imagens.mjs` (atualiza `existentes.json`; o jogo só pede as imagens listadas, as outras dão placeholder sem erros na consola) e `node tools/pipeline/imagens.mjs <id>` (o WebP que o jogo descarrega; o `npm test` avisa se faltar).

## Estado
| Fase | Estado |
|---|---|
| 1 Prova de estilo | feita e aprovada |
| 1b Correções do GUIÃO §1 | feita e aprovada |
| 1c Correções pós-1b (retrato, abertura, áudio iOS) | feita |
| Montagens do IMAGENS.md (33 imagens CC0/PDM) | feita |
| 2 Motor (interação completa, inventário, caderno, fósforos, voltas, morte, gravação, pausa/definições, áudio) | **feita** |
| 3 Comboio | **feita** |
| 4 Conteúdo V1–V6 | **feita** |
| 5 Finais, título, créditos (incluir `assets/CREDITOS_AUDIO.md` no ecrã de créditos) | **feita** |
| 6 Polimento, telemóvel, desempenho, acessibilidade | **feita** |
| 7 Testes e versão final | **feita** (versão 1.0, agora o protótipo em `/prototipo/`) |
| Produto P1 Pipeline | **feita** (KTX2 ativo desde a cena de teste) |
| Produto P2 Look L3 | **feita** (o protótipo continua em `?look=L1`) |
| Produto: cena de teste | **aprovada** |
| Produto P3 Personagens | **feita** (A01–A08 fechados; teste das mãos e dos pés verde) |
| Produto P4 Comboio | **feita** (B02–B05 e C01–C03 fechados; nenhum clicável do comboio sem nada à vista) |
| Produto P5 Estação | **feita** (B01, B06–B12 e C04 fechados; teste de vizinhos verde) |
| Produto P6 Câmara e transições | **feita** (D01, D02, D05–D07 fechados; auditoria fotograma a fotograma sem cortes para preto nem fotogramas isolados) |
| Produto P7 Gore 3D | **feita** (cada momento capturado com e sem Gore reduzido; sem flashes brancos) |
| Produto P8 Polimento e versão 2.0 | **feita** no que se pode medir aqui (falta o teste em telemóveis reais e no Firefox) |

## Feito na fase 1b
- **Personagens CC0 animadas** (Quaternius): Nuno (casaco cinzento, ganga), Custódio deitado no banco (pose de "Death", de costas, um braço de fora com a chave triangular, jornais por cima), alma de teste (fato, jornal amarrotado colado à cara, anda aos solavancos: a animação só avança a cada passo). Animações: Idle, Walk, Run, HitRecieve (susto), Death, Interact. Shader PS1 com skinning, normais suaves (Gouraud), texturas pintadas por código (tecido gasto com sujidade, pele com manchas, cabelo).
- **Câmara ~30% mais perto** (7,4 m; em retrato até 14 m).
- **Abertura no motor** (~24 s, sem controlo): plano lateral baixo, plano de frente a recuar, grua por trás com o nevoeiro a abrir e as luzes da estação a aparecer, passagem suave para a câmara de jogo à entrada da plataforma. Barras de cinema, legendas à máquina de escrever ("23:56." / "Perdeste o último autocarro." / "O último comboio sai de Santa Luzia às 23:59."), cães ao longe, corrida e respiração. "Saltar" (botão, Esc, Enter, Espaço) depois da primeira vez. Morrer volta à abertura.
- **Linha férrea**: carris com perfil (patim, alma, boleto), juntas a cada 18 m com talas e 4 parafusos por lado, travessas de betão (com fixações) e de madeira (com placas) misturadas, banqueta de balastro com taludes e 900 pedras soltas, ferrugem escorrida, ervas, sinal mecânico (semáforo com escada e luz vermelha), marco quilométrico 48,3, caixa de agulha e alavanca de manobra. Bitola ibérica 1668 mm.
- **Interface**: botão "?" sempre visível (e tecla H/?) com os comandos (teclado ou toque); tutorial de 3 dicas na primeira vez, uma de cada vez, à máquina de escrever, cada uma fecha quando a ação é feita; HUD discreto: relógio 23:59 (dois pontos a piscar), VOLTA 1, 4 fósforos, barra de gás.
- **Clicáveis**: 14 objetos da estação (secção 7 do GUIÃO, versão V1) com caixa de clique, brilho leve ao aproximar (< 2,8 m) e mais forte com o cursor por cima, cursor próprio. Clicar leva o Nuno até ao objeto e abre a **camada de imagem**: imagem em ecrã inteiro com zoom lento e grão, texto à máquina de escrever (~40 car./s, sem som), clicar completa/fecha, **Ler mais** no jornal de 1983 e na TV. TV de tubo nova em cima da secretária.
- **Imagens**: `assets/imagens/<id>.png`; em falta → placeholder escuro com o id em letra pequena. O mesmo filtro (gradação verde-azulada, pretos esmagados, 15 bits + Bayer) passa pelo 3D (shader final) e pelas imagens (canvas 2D, mesma fórmula `GRADE_K`). "Gore reduzido" já pixeliza e escurece as imagens de choque (a opção no menu vem na fase 2).
- **Áudio** (substitui o `sound.js` provisório): `src/audio/engine.js` (barramentos música 60% / ambiente 70% / efeitos 100%, DynamicsCompressor no fim, reverb por zona com respostas geradas — aberto, interior, carruagem, WC, túnel —, PannerNode HRTF, passa-baixo a 800 Hz atrás das paredes da bilheteira, variações _01/_02 ao acaso sem repetir seguido com ±4% de tom e ±10% de volume) e `src/audio/music.js` (etapas do `musica.json`: fundo alinhado à grelha de compassos, camada variável gerada ao vivo com células por acorde, silêncios, humanização ±7 ms, velocidade 0,85±0,1, fade-out 0,35 s, troca no início de compasso com crossfade de 2 compassos; voltas 3–4 sobe de grau; drone + clarinete solto; choque baixa a música para 20% durante 6 s). Ligado já: abertura, estação V1–V2 (tema + piano), vento, zumbido posicional dos 4 candeeiros e falhas, tique do relógio, cães ao acaso, passos por superfície (betão/terra), isqueiro (acender + chama), sussurros e corações por distância da alma, `alma_aproxima`, susto, morte.
- 0 erros na consola (Edge/Chromium, 1280×720 e 390×844 com toque). 11 testes de lógica a passar.

## Correções pós-1b (1c)
- **Retrato**: câmara rodada −28°, mais alta (60°) e mais afastada (até 12,5 m), a olhar 1,3 m à frente → a plataforma sobe em diagonal pelo ecrã acima do Nuno (fachada, banco, grafitos à vista); luz ambiente ×1,45 e menos vinheta; nevoeiro +8 m. Mistura contínua por proporção do ecrã (paisagem não muda). Joystick/WASD seguem a rotação.
- **Abertura**: placa de estrada "SANTA LUZIA → APEADEIRO 1 km" no primeiro plano (tinta refletora), luar do lado da câmara; plano de frente afastado (8,6 m) e em contraluz (cara na sombra); grua baixa por trás com o Nuno no terço de baixo; letreiro SANTA LUZIA da plataforma refletor e candeeiro 1 mais perto da entrada.
- **Áudio no iPhone**: comparados *oggmented* (MIT, mas parado desde 2022, descodifica Vorbis em WASM no fio principal — lento para 8 MB e mais código a carregar em todos os aparelhos) e cópias **.m4a (AAC)** geradas com ffmpeg (descodificação nativa do Safari). Escolhido **.m4a**: `tools/converter-audio.mjs` (ffmpeg via `ffmpeg-static`, só como ferramenta; os .ogg ficam). O motor escolhe com `canPlayType` e, se um .ogg falhar a descodificar, passa a .m4a. Testado: em Edge com `?audio=m4a` os 217 ficheiros descodificam, o loop `tema_fundo` mede 17,454 s (sem atraso do codificador, loops sem emenda). Emulação iPhone (WebKit do Playwright): o jogo corre sem erros e escolhe .m4a; esse WebKit para Windows não tem Web Audio, por isso **falta confirmar o som num iPhone real**. Lembrete iOS: o interruptor de silêncio do iPhone cala o Web Audio.
- `?audio=m4a` ou `?audio=ogg` força o formato (testes).

## Montagens do IMAGENS.md
- **33 imagens montadas** (1600×900 PNG, ~400 KB cada) + as 3 referências aprovadas copiadas para os ids `ret_custodio_jornais`, `img_cabine_vazia`, `ret_alma_maria`. Faltam só as 12 do Higgsfield (placeholder até chegarem).
- Fotografias só **CC0/PDM** do Openverse (API sem chave), nenhuma pessoa reconhecível (só mãos, vultos e silhuetas). Créditos em `assets/imagens/CREDITOS_IMAGENS.md`. Originais em `assets/imagens/_fontes/` (fora do git).
- Ferramentas (Node + `@napi-rs/canvas`, MIT, só para desenvolvimento: `npm install`):
  - `tools/openverse.mjs procurar "<termos>" <etiqueta>` / `obter <etiqueta> <n>`; `tools/folhas.mjs` faz folhas de contacto para escolher; escolhas em `tools/escolha.json`.
  - `tools/filtro_imagens.mjs`: pretos esmagados (ponto preto 12%, gama 1,15), níveis automáticos, paleta verde-azulada do jogo, só luzes fortes ficam âmbar, 6 níveis com Bayer 4×4, grão, vinheta, mediana 3 px.
  - `tools/montagens.mjs [ids]`: compõe cada imagem (texto com Special Elite, Permanent Marker, Nothing You Could Do e VT323 — Apache 2.0/OFL, em `fonts/`) e aplica o filtro; `tools/creditos-imagens.mjs` gera os créditos; `tools/listar-imagens.mjs` atualiza `existentes.json`.
- Quando chegarem `face_custodio_novo.png`, `face_nuno.png` e `vitimas_1983.png`: trocar as silhuetas em `img_fotografia_custodio`, `img_cartao_maquinista`, `img_tv_3` e `img_jornal_lista` (função `silhueta` em `tools/montagens.mjs`) e correr de novo.
- No jogo, as imagens reais já não levam a gradação outra vez (só 15 bits + Bayer); a proporção vem da própria imagem (as referências 16:9 aparecem inteiras).

## Fase 2 — motor
- **Lógica pura** (`src/logic/`): `run.js` (tentativa: voltas com espera inicial 35 s → chegada 7 s → portas 45 s → partida 5 s → viagem 175 s; máx. 6 voltas → final 1; relógio do Nuno 23:59 a cada chegada; 4 fósforos por volta + bónus; inventário; combinações; variantes por volta), `meta.js` (caderno: pistas, factos, frases; finais; definições; abertura/tutorial; serialização), `interact.js` (o que se vê de cada objeto, ações disponíveis, efeito de cada ação, usar item em objeto). **18 testes** a passar (`node --test tests/logic.test.mjs`).
- **Dados**: `src/data/objects.js` (ações com custo, flags, `after` para trocar texto, factos e frases), `items.js`, `notebook.js` (frases e os 4 finais; pista só nos finais 2 e 3).
- **Interação**: ações por baixo do texto (as que gastam fósforo têm o fósforo desenhado); código do cofre em 4 rodas de dígitos (toque ▲▼, ou teclado 0–9/Enter), cada rodar faz `cofre_rodar`; código errado gasta o fósforo; cancelar não gasta. Estação V1: tirar a chave ao Custódio (decisão moral: flag `roubou_chave`), giz e chave quadrada da gaveta, cofre 1411 → livro de serviço e fotografia (cada um 1 fósforo).
- **Fósforos**: sem fósforos → `fosforo_falha` + "As mãos já não me obedecem."; gastar → `fosforo_riscar`; nova volta → `caixa_fosforos`.
- **Inventário RE** (I / Tab / botão): grelha, item low-poly a rodar (canvas WebGL próprio, píxeis grandes), descrição, Usar (o Nuno fica em "modo usar": clicar/tocar no objeto; clique direito/Esc/clicar no chão cancela), Combinar (motor pronto, sem combinações na história por agora), Examinar (livro e fotografia abrem a imagem com Ler mais; o livro tem as páginas do GUIÃO).
- **Caderno** (C / botão): Pistas (reabrem a imagem), Frases (cinzento → branco com o sentido; aviso "Uma frase ganhou sentido."), Finais (4 lugares, o secreto ???; botão Pista só nos finais 2 e 3).
- **Pausa** (Esc / botão): Continuar, Recomeçar do início, Caderno, Definições (volume, sem som, gore reduzido, tamanho do texto 3 níveis, reduzir movimento — tira o rasgão da morte, o zoom e o grão animado), Menu (volta ao ecrã inicial).
- **Gravação** (`localStorage` `uc_meta`): caderno, finais, definições, abertura vista, tutorial feito. Morrer/recomeçar repõe a tentativa (voltas, inventário, flags, fósforos) e mantém o caderno.
- **Voltas no som** (o comboio visível vem na fase 3): chegada, portas a abrir/fechar, partida (posicionais na linha); música muda por volta (V1–2 tema+piano, V3–4 graus, V5–6 drone+clarinete); trovões raros nas voltas 4–6. Fim da V6 → final "O Maquinista" (versão simples; ecrãs de final na fase 5).
- `?debug=1` (recolhível): volta 1–6, +30 s, dar itens, +4 fósforos, ligar factos, forçar final, mais o que já havia.
- Limitação: no telemóvel usar um item é "escolher no inventário e tocar no objeto" (sem arrastar).

## Fase 3 — comboio
- **Composição** (`src/data/train.js`, `src/render/train.js`): 3 carruagens + cabine em corte (o tejadilho e a parede do lado da câmara desaparecem quando estás dentro; de fora ficam em dithering se taparem o Nuno). Exterior pintado (vermelho gasto, faixa creme, sujidade), janelas, rodados, foles entre carruagens, farolins; interior com bancos 2+2 de tecido dos anos 80, bagageiros, tubos de luz, chão de borracha. Carruagem 2: WC (espelho, lavatório, sanita), alavanca de emergência, mala no bagageiro. Carruagem 1: mapa da linha. Cabine: consola com mostradores, lugar vazio, manípulo, rádio, suporte do horário, cordão do apito, suporte da lanterna, rolo de destino e gancho do farol na frente. Âncoras desses objetos já guardadas para a fase 4.
- **Linha encostada à plataforma**: eixo da via a 2,85 m (era 4,2); o comboio fica a 0,2 m da borda. Via e terreno prolongados para ±200 m para a chegada e a partida.
- **Movimento ligado à volta** (`src/logic/train.js`, puro): chega e trava (7 s), portas abertas 45 s (só abrem as que ficam ao lado da plataforma), parte a acelerar, viagem de 175 s numa zona à parte (x = 420, para lá do nevoeiro) com a paisagem a passar (via em ciclo, postes), faixas de luz a varrer o interior pelas janelas, abanão ligeiro (desliga com "reduzir movimento"). Túnel a meio da viagem; na V3 pára 60 s no túnel com as luzes apagadas (`travagem_interior`).
- **Entrar e sair**: andar contra o comboio numa porta aberta (ou clicar/tocar no comboio → o Nuno vai à porta e entra); para sair, andar para a plataforma na porta, ou clicar na plataforma. Portas fechadas: "As portas estão fechadas." Dentro há uma grelha própria (corredor, vestíbulos, passagens, WC); a porta da cabine está trancada (abre-se na fase 4 com a chave triangular, flag `cabine_aberta`).
- **Transições**: estação ↔ viagem acontecem fora de vista (o comboio está a 140 m), com um escurecer curto se estiveres dentro.
- **Som e música**: `interior_em_andamento_loop` com a velocidade, `rangido_metal` ao acaso, `porta_entre_carruagens_bate` ao mudar de carruagem, passos em metal, reverb de carruagem / WC / túnel; música `comboio_em_viagem` a bordo nas voltas 1–2, graus nas 3–4, drone+clarinete nas 5–6 e no túnel.
- 21 testes de lógica (3 novos: chegada/portas/partida, paragem no túnel da V3, portas utilizáveis e cabine trancada).

## Pós-fase 3
- **Chegada e partida no enquadramento**: a câmara recua e desliza (2,5 s) para caberem a cabeça do Nuno em cima e o comboio inteiro em baixo (`frameSolve`, puro e testado), segura até as portas abrirem e volta; na partida abre enquanto as portas fecham e desliza um pouco atrás do comboio. Botão/teclas Saltar (Esc, Espaço, Enter); com "reduzir movimento" corta direto. Com o comboio parado, de qualquer ponto da plataforma vê-se o tejadilho e a luz das portas abertas derramada no chão. Testado em 1280×720 e 390×844.
- **Faróis**: brilho nos dois faróis, feixe no chão à frente e uma luz que vai 6 m à frente da cabine e varre a plataforma antes de o comboio aparecer.
- **Pontinhos e painéis dentro da carruagem (não eram intencionais)**: os pontinhos eram a parede do lado da câmara e o tejadilho desenhados a 12–35% de opacidade com dithering; os painéis vermelhos e brancos eram os topos das carruagens e os tabiques do WC em altura total, vistos em perspetiva sem a parede da frente. Agora o corte é por planos de altura no shader (`uClip`), sem transparência: dentro, sem tejadilho, parede do lado da câmara a 0,55 m, tabiques/topos/bancos a 1,05 m e a parede da plataforma inteira ao fundo; de fora, se o comboio tapar o Nuno junto à borda, o comboio todo fica cortado a 0,95 m. Também corrigido: o tejadilho estava virado para baixo (de fora o comboio parecia aberto); a mala e o bagageiro do lado da plataforma já não desaparecem com o tejadilho.
- **Imagens a não mexer** (vão ser substituídas por imagens geradas): `img_poca_reflexo`, `img_gaveta`, `img_gancho_farol`, `img_final_alvorada_2`, `img_sinal_giz`.
- 23 testes de lógica (novos: plano da chegada/partida, enquadramento).

## Pós-fase 2
- Passo 0: imagens do Higgsfield `face_custodio_novo`, `face_nuno`, `vitimas_1983` (só fontes para montagens) e `img_morte` (usada tal como está, substitui a montagem) em `assets/imagens/`, registadas em `referencias.json` e `CREDITOS_IMAGENS.md`.

- Passo 1: `img_fotografia_custodio` (retrato em vinheta oval sobre a locomotiva), `img_cartao_maquinista` (cara do Custódio), `img_tv_3` (Nuno como desaparecido) e `img_jornal_lista` (6 fotos recortadas da grelha 3x2, com nomes e lugares) refeitas com as caras e o filtro. O recorte por cor não separava a pele do fundo azul; a vinheta resolve sem recortar.

- Passo 2: refeitas `img_titulo` (linha de noite com nevoeiro e luz ao longe, mais clara), `img_poca_reflexo` (poça na plataforma com o candeeiro e o letreiro SANTA LUZIA invertidos), `img_final_alvorada_2` (banco vazio junto a campos com nevoeiro, sol baixo, lanterna apagada em cima do banco), `img_espelho_wc` (frase inteira, cara em falta dentro do espelho), `img_sinal_giz` (só o signo e pó de giz), `img_gancho_farol` (farol antigo pendurado num gancho de ferro na frente da locomotiva), `img_gaveta` (vista de cima com tudo dentro e sombras), `img_cofre` (cofre com o mostrador e a frase na porta), `img_rolo_destino` (rolo de destino com tela escura, letras brancas e 8 casas). Folha antes/depois em `folhas/antes-depois.jpg` (fora do git). Limitação: não há no Openverse foto CC0 de um gancho de farol em grande plano; o farol é uma ilustração CC0 (Index of American Design) e o gancho é desenhado.

- Passo 3 (jogo): Espaço/Enter/Esc saltam a abertura (o botão Entrar ficava com o foco e recomeçava-a); painel de debug passou para cima à esquerda; escuro sem preto puro: luar mínimo mais alto, gradação com piso verde-azulado (`GRADE_K.lift`), contorno subtil no Nuno (rim por vértice, `uRim`), beira da plataforma com tinta refletora e brilho mínimo dos clicáveis até 9 m; ecrã inicial com a fase atual; Nuno com o modelo de fato recolorido como em `face_nuno.png` (gabardina cinzenta, camisola escura, ganga, cabelo escuro curto).

## Decisões
- **Personagens: Quaternius** (pacote "Ultimate Animated Characters", 2022, via Poly Pizza, cada página diz "Public Domain (CC0)"). Comparação: *KayKit* (CC0, mas cabeçudos de fantasia, tom errado); *Kenney Animated Characters* (CC0, peles UV fáceis de pintar, mas só idle/salto/corrida, sem andar, e só FBX). Quaternius: adultos com proporções normais, mesmo esqueleto (62 ossos) e 24 animações partilhadas entre todos os modelos (homem de fato, mulher, rapaz de capuz, aventureiro) → servem para Nuno, Custódio, as 6 almas e a Inês. Reduzidos de 13–20 mil para ~1 000 vértices com glTF-Transform + meshoptimizer (MIT), animações só no `base_anim.glb`. Licença registada em `assets/modelos/LICENCA.md` e no README.
- `GLTFLoader` e `SkeletonUtils` do three.js (MIT) em `vendor/three/addons/`.
- Nomes dos ossos ficam sem pontos (o GLTFLoader limpa "Wrist.R" → "WristR").
- Imagens só são pedidas se estiverem em `existentes.json` (evita 404 na consola).
- O som segue o LEIA-ME à letra; nada em `assets/audio` foi alterado.

## Falta (depois da versão 1.0)
- Confirmar em aparelhos reais: Firefox, Safari no iPhone (incluindo o som), Chrome no Android, fluidez num telemóvel médio.
- Produto (gráficos): AUDITORIA.md e PLANO_PRODUTO.md prontos; começa só depois de aprovado.

## Bugs / limitações conhecidas
- Som no iPhone: a confirmar num aparelho real (ver 1c).
- Antivírus local (proxy AVG) corta o servidor local em browsers automáticos; as capturas usam rotas do Playwright.

## Fase 4 — conteúdo V1–V6
- **Ligação** em `src/game/story.js` (desenho, som e eventos); regras puras em `src/logic/story.js` e `src/logic/saimao.js`; dados em `src/data/train_objects.js` (objetos 17–33, usos de itens, falas da Inês) e `src/data/souls.js`.
- **Estação por volta**: V1 Custódio deitado com a chave; V2 sentado no banco, cabeça caída, e o candeeiro 1 a piscar ALVORADA em Morse quando ficas na estação (o caderno guarda só os pontos e traços); V3 o telefone da bilheteira toca até atenderes ("Não pegues na luz."), TV 2; V4–V6 o Custódio de pé na beira da plataforma, de costas; com o isqueiro perto e examinado vira-se (choque `ret_custodio_rosto`, "Eu sei o que me tiraste." se lhe tiraste a chave), cartão no casaco, tapar-lhe a cara dá 5 fósforos na volta seguinte ("Alguém te agradece."); poças, letreiro com letras caídas, relógio a andar para trás; V5 horário com ALVORADA ténue, TV 3.
- **Comboio por volta**: V2 jornais nos bancos, luzes a falhar, passos na carruagem 3, mão de sangue na porta da cabine; V3 seis almas sentadas nos lugares 4, 9, 10, 13, 15 e 21 com jornal na cara, a Inês chega a correr pela estrada e entra, paragem de 60 s no túnel às escuras; V4 almas de pé, sangue, bancos rasgados, espelho do WC "Quem recusa perde o rosto."; V5 vidros partidos, carruagem inclinada na viagem, bilhetes legíveis com luz (ler acelera essa alma), apagão de 20 s; intercomunicador "Próxima paragem: Santa Luzia."; V6 apitos sozinhos, lanterna a brilhar na cabine, almas a fechar a passagem para trás, "Próxima paragem: tu."
- **Almas**: só se mexem no escuro, aos solavancos; sentadas, levantam-se para o corredor quando o Nuno está a menos de 8 m e não há luz; toque = morte (testado na paragem do túnel). Param dentro do signo.
- **Inês** (V3+): segue o Nuno dentro do comboio (até 8 m), senão volta ao lugar e senta-se; falas do GUIÃO; "Dar-lhe luz" no apagão (1 fósforo); se ficar 6 s às escuras sem luz perto, as almas levam-na (choque `img_ines_levada`, flag `ines_morta`); sai contigo para o túnel se estiver perto.
- **Objetos do comboio**: jornal com a lista, lugar 13, janela, intercomunicador, espelho (página e frase), alavanca (chave quadrada: fora do túnel "Não pára. Nunca pára."; no túnel parado da V3 abre as portas), mala (+2 fósforos), mapa (giz → decalque ALVORADA), porta da cabine (chave triangular), cabine vazia, lanterna, gancho, rolo de destino (8 rodas de letras), apito, rádio ("um... quatro... um... um..."), vidro riscado, suporte do horário (fotografia).
- **Lanterna**: pegar começa a contagem (apitos aos 20, 40, 60 s); pousar no suporte pára; dá luz (as almas param nela).
- **Finais ligados** (ecrãs completos na fase 5): 1 lanterna na mão ao terceiro apito ou fim da V6; 2 "Segura isto um segundo." com a lanterna e a Inês (V3+); 3 alavanca no túnel da V3, sair, desenhar o signo (círculo e estrela de 5 pontas, rato ou dedo, validação tolerante) e ficar dentro dele quando o comboio parte (com a Inês: "Saímos dois."); 4 Alvorada na V5/V6 com os 6 nomes, fotografia no suporte, lanterna no gancho, ALVORADA no rolo e apito: exatamente 4 fósforos (se faltar uma peça, "A luz apaga-se. Volta a acender-se na tua mão.").
- **Testado no browser** (computador e retrato, consola sem erros): finais 2, 3 e 4 do princípio ao fim, morte no túnel, apagão com a Inês, bilhete, Morse, volta 6. 34 testes no `npm test` (lógica + sintaxe/imports).
- A alma de teste da plataforma só aparece com "Alma para perto" no debug.
- **Limitações**: imagens ainda em falta aparecem como marcador com o nome (`ret_custodio_sentado`, `ret_custodio_rosto`, `ret_ines`, `ret_ines_medo`, 5 retratos de almas, `img_ines_levada`, `img_final_troca`, `img_final_alvorada_1`); a pose sentada é feita à mão a partir dos ossos (aproximada).

## Fase 5 — finais, título, créditos
- **Ecrãs** (`src/ui/screens.js`): aviso de conteúdo (o primeiro clique liga o som) → título "ÚLTIMO COMBOIO" sobre `img_titulo` com nevoeiro a mexer e dois faróis ao fundo (parados com "reduzir movimento"), música `menu`; **Continuar** (só aparece se já houver progresso), **Novo jogo**, **Definições** (o mesmo painel da pausa, sozinho), **Créditos**; por baixo, os finais encontrados (N de 4, os que faltam como ???).
- **Novo jogo com progresso** pede confirmação ("apaga o caderno e os finais encontrados; as definições ficam"). **Continuar** começa uma tentativa nova com o caderno e os finais (a abertura já se pode saltar).
- **Créditos**: "Último Comboio — um jogo de Giuseppe Teles Lombardo", bibliotecas e licenças (three.js MIT, Quaternius CC0, VT323 OFL, ferramentas) e o conteúdo de `assets/imagens/CREDITOS_IMAGENS.md` e `assets/CREDITOS_AUDIO.md` (lidos dos ficheiros, mostrados como texto).
- **Finais** (`TXT.endingSlides`): cena em diapositivos (imagem com o filtro, texto à máquina, clique/Espaço avança) e cartão com o título do final, "Final N de 4", finais encontrados, Créditos / Voltar ao título. Final 3 com a Inês acrescenta "Saímos dois. Às 23:59 ela ainda acorda a gritar." Final 4: luz branca, almas com rosto, os seis nomes um a um, o Custódio com rosto ("Obrigado. Sai na próxima."), amanhecer em Santa Luzia com o comboio normal e o maquinista a acenar, "Às 23:59, nenhum comboio voltou a parar em Santa Luzia." Música `final_alvorada` no 4, `final_desfazer` nos outros.
- Testado no browser (1280×720 e 390×844, consola sem erros): aviso, título com e sem progresso, confirmação, créditos até ao fim, Definições a partir do título, finais 3 (com Inês) e 4 até ao cartão e de volta ao título com o final marcado, final 2 a partir do jogo.
- Limitação: `img_final_troca` e `img_final_alvorada_1` ainda não existem (aparecem o marcador escuro e, no 4, a luz branca).

## Produto — P8: polimento e versão 2.0
- **Desempenho** (`perf.cjs`, 390×844 com toque, CPU 4× mais lenta): as peças do comboio passaram a ser cortadas pela câmara quando estão fora do ecrã (estavam marcadas para se desenharem sempre) e as árvores ficaram com 1 300–1 500 triângulos. Estação 150 fps (52 chamadas de desenho, 133 mil triângulos), chegada e portas 81 fps (135 chamadas, 179 mil), a bordo 82 fps (132 chamadas, 168 mil), viagem 103 fps (105 chamadas, 84 mil); p95 entre 8,7 e 15,6 ms, abaixo dos 16,6 ms dos 60 fps. Na chegada ficam 179 mil triângulos, acima dos 150 mil do plano, mas com folga de tempo.
- **D03** (pico ao abrir o primeiro objeto): o Worker das imagens arranca em tempo livre com a primeira imagem da volta, em vez de no clique.
- **Motores:** WebKit (o do Safari, via Playwright) arranca em 3 s, carrega tudo, WebGL2, sem erros. O Firefox do Playwright não abre neste computador (o Windows não deixa correr o executável): fica para testares.
- **Acessibilidade:** as definições já existentes (volume, sem som, Gore reduzido, tamanho do texto, reduzir movimento) cobrem o gore novo: com reduzir movimento não há salpicos na câmara nem rasgão; a camada de salpicos fica escondida dos leitores de ecrã.
- **Créditos:** todos os modelos (Sketchfab CC BY com autor, link e alterações; Poly Haven, Quaternius, Higgsfield, peças próprias), texturas (ambientCG, Poly Haven, desenhadas por código), bibliotecas (three.js, Basis Universal, zstddec, SMAA, meshopt), letra, som e imagens.
- **Versão 2.0** no título. O protótipo continua em `/prototipo/`.
- **Auditoria repetida:** `aud_tour.cjs` em 1280×720 e 390×844 (42 capturas cada, sem erros), `aud_close.cjs` (39 planos, sem erros), `aud_hits.cjs` (nenhum clicável a zero), `aud_frames.cjs` (sem cortes para preto nem fotogramas isolados). O protótipo em `/prototipo/` carrega sem erros.
- **Gore (acerto):** os rastos de arrasto (morte e Inês) são um só, que estica desde onde o corpo foi agarrado, com a textura a repetir ao longo do comprimento.
- **Orçamento de download:** arranque 14,5 MB (máx. 15), total 32,3 MB (máx. 60).

## Produto — P7: gore no 3D
- **Módulo** `src/render/gore.js`: o sangue da cena de teste aprovada (salpicos com raios e gotículas, escorridos de largura variável com gota no fim, mãos com falhas de pressão, poça com lóbulos e regos), mais rasto de arrasto, marcas de unhas, pele sem rosto a rasgar; jatos de gotas com gravidade que deixam manchas ao cair; poças que crescem; salpicos na câmara numa camada por cima do jogo. Só vermelho escuro e preto: nunca branco.
- **Morte por uma alma:** jato de sangue do pescoço e um primeiro esguicho no chão, a câmara aproxima-se, salpicos na câmara, o corpo cai e é arrastado 1,3 m para o escuro a deixar rasto, e a poça cresce; só então vem o rasgão e o corte seco para `img_morte` (a morte passou de 1,3 s para 1,6 s para o gore se ver primeiro).
- **Inês levada (V5):** enquanto as almas a puxam fica o rasto, com as unhas a riscar o chão no início, e uma poça onde some; ficam até a volta mudar.
- **Rosto do Custódio (V4):** quando se vira, a cara é pele esticada sem rosto, a rasgar ao meio, com sangue escuro pela farda abaixo.
- **Estação a apodrecer (V4):** sangue a escorrer da fachada (junto ao azulejo e à porta) e do muro, mãos ensanguentadas no assento e no encosto do banco, uma poça a crescer junto ao banco (25 s), poças de água negra-avermelhada.
- **Acidente (V5):** poças e manchas de sangue nos bancos e no chão das carruagens, três ferros dobrados a atravessar os bancos, as almas com feridas no peito.
- **Túnel (V3):** mãos ensanguentadas nas paredes de tijolo.
- **Gore reduzido:** sem jatos, sem salpicos na câmara, sem mãos nem feridas, sangue escuro (quase preto) e pouco, poças pequenas, o Custódio sem rosto mas sem rasgão; na morte a câmara afasta-se em vez de se aproximar.
- **O sangue de cada volta** sai quando a volta muda ou quando se recomeça (como pede o plano).
- **Teste:** capturas de cada momento com e sem Gore reduzido; auditoria fotograma a fotograma sem fotogramas isolados nem flashes.
- **Limitações:** sem desmembramento (o plano pede peças cortadas no Blender por personagem; fica para quando houver os modelos finais das almas). Os finais continuam a ser imagens (o gore deles já está nas imagens).

## Produto — P6: câmara e transições
- **D01** (título a cortar para preto): a estação por trás do título escurece durante 1 s ao mesmo tempo que o título desvanece, e a abertura nasce do preto.
- **D02** (corte seco ao passar da estação para a viagem e de volta, a bordo): fade de saída de 0,8 s antes do salto, preto mantido até ao salto (um fotograma depois de a etapa mudar) e fade de entrada depois.
- **D05/D06** (abertura): os quatro planos fixos passam a uma câmara contínua em curva (Catmull-Rom por pontos de controlo em dados, `src/game/intro.js`), com uma versão própria para retrato e mistura contínua pela proporção do ecrã; o plano de frente está mais perto (o Nuno já não fica minúsculo) e a grua acaba com o Nuno inteiro no terço de baixo; em retrato o Nuno nunca sai do quadro; as legendas ficam acima do botão Saltar em retrato e em ecrãs estreitos.
- **D07** (tejadilho a sumir num fotograma): corta-se pela mesma altura que as paredes e desce com elas.
- **B08** (P5) também ajuda aqui: com o comboio parado a câmara só recua com o Nuno junto à borda.
- **Nuno** (mesmo defeito de rig da Inês): malha rodada −90° para o esqueleto, ossos e pesos dos braços e das pernas refeitos pela malha, sapatos no pé; a corrida já não abre as pernas para os lados nem os braços como asas. Teste das mãos e dos pés: 56 animações, todas OK.
- **Auditoria** (`aud_frames.cjs`, 1280×720, fotograma a fotograma): sem cortes para preto nem fotogramas isolados (ver a linha da P6 no estado); o único "corte" que fica é o de abrir uma imagem de objeto, que é intencional e não é para preto.

## Produto — P5: estação e ambiente
- **As tuas correções:** as ervas passam a erva seca e ervas daninhas de novembro (quatro variantes desenhadas: tufo de palha partida, espigas secas, labaça castanho-avermelhada com sementes ferrugem, roseta de inverno verde-acinzentada com hastes secas), nunca a mesma duas vezes seguidas; a fachada passa à fotografia de tinta branca a cair sobre o estuque e o tijolo (PaintedPlaster016, CC0) com sujidade, salpicos de terra na base, linha de humidade com sal, escorridos do beiral e do peitoril, ferrugem dos pregos e bolor nos cantos por cima (na V4 mais humidade, bolor e uma mancha de água); o painel de azulejo é azul e branco, pintado à mão, com SANTA LUZIA, moldura e cantos com flor (na V4 caem azulejos de duas letras e há fissuras e escorridos); o rodapé alto é azulejo de padrão azul e branco.
- **B01** (pontinhos na bilheteira): corte por planos como no comboio. Dentro ou atrás do edifício, a fachada e as paredes do lado descem até 1,05 m e o telhado sai; o alpendre novo (telha, tabeira, caleira e três mãos-francesas) corta-se na linha da parede quando tapa o Nuno.
- **B06** (objetos da bilheteira em caixas): secretária metálica com a TV de tubo (o ecrã continua a mudar nas voltas), telefone de disco, cofre de ferro, arquivo ferrugento, cadeira pintada e um cinzeiro com beatas no balcão; luz de parede sobre a porta.
- **B07** (linha escura dentro do comboio): os postes, os fios, a vedação e as árvores do lado da câmara desaparecem com o Nuno dentro do comboio.
- **B08** (tejadilho a ocupar meio ecrã): com o comboio parado a câmara só recua se o Nuno estiver junto à borda; na chegada e na partida, como antes.
- **B09** (luz das portas em quadrado): a luz no chão tem a forma da porta, a abrir para fora, com bordas suaves.
- **B10** (túnel preto e sem forma): hasteal e abóbada de tijolo fotografado (Bricks059, CC0), nichos de abrigo com luzes de serviço, cabos com suportes, caleira com água, poças e escorridos; o signo de giz brilha com um halo.
- **B11** (tejadilho repetido): fechado na P4. **B12** (texturas repetidas): juntas a cada 2 m e uma fissura por laje com a variante escolhida pela regra dos vizinhos; cartazes, ervas e árvores com variantes.
- **C04** (jornal de 1983 a partir da V2): o jornal fica no chão em todas as voltas.
- **Adereços** (assets/modelos/estacao/, 1,0 MB, carregam depois do título): árvores secas das duas espécies alternadas, vedação de arame farpado, armário de sinalização ferrugento, sinais luminosos no fim poente, marco quilométrico de betão; oito cartazes dos anos 80 (baile, vende-se com tiras arrancadas, participação de falecimento da Maria do Céu Lopes, circo, aviso de proibido atravessar a via, feira do gado, vacinação, desaparecido) gastos, rasgados e agrafados.
- **Regra dos vizinhos** (`src/logic/variacao.js`): variante pelo hash da posição; se for igual à do vizinho já escolhido, passa à seguinte. Teste `tests/variacao.test.mjs`: nenhuma laje igual às do lado, nenhuma fila com duas iguais seguidas, escolha estável.
- **Auditoria:** `aud_hits.cjs` sem clicáveis a zero; `aud_close.cjs` sem erros (39 planos).
- **Limitações:** a erva é desenhada em planos cruzados (leve e com variantes); vista muito de perto lê-se como recorte. Os modelos da estação carregam durante o título; numa ligação muito lenta, os primeiros segundos da abertura podem mostrar as peças antigas.

## Produto — Inês (modelo definitivo)
- **Modelo:** o teu GLB do Higgsfield (`fontes/ines_rig.glb`, imagem `docs/plano/fontes_3d/ines_corpo.png`), 1,65 m, 8 000 triângulos, textura KTX2; carrega depois do título (`comboio/ines_rig.glb`, 1,1 MB fora do arranque), porque só entra na V3. Troca o corpo provisório em todas as voltas (a cena dos finais com a Inês é imagem, não 3D).
- **Rig** (`blender_limpar.py`, opções novas): `--rodar-malha -90` (a malha estava rodada 90° em relação ao esqueleto: os braços da malha abriam em z e os ossos das mãos estavam em x); `--bracos-malha` (os pesos dos braços estavam no peito do casaco: 275 vértices da "mão esquerda" à frente da anca, 3 na direita; os ossos braço–antebraço–mão passam para dentro dos braços da malha, medidos na própria malha, e os pesos refazem-se ao longo deles); `--pernas-malha` (as ancas estavam a 3 e 9 cm do meio e o pé rodava pela biqueira: anca, joelho, tornozelo e dedos dentro das pernas; a bainha das calças segue a canela; cada perna só segue os ossos do seu lado, o que tirava a folha entre as pernas na passada); `--mochila` (a mochila segue só o tronco). Depois o `--religar` de sempre limpa o resto.
- **Animações** (UAL, com ajustes por osso e amplitude em `clipsProprios`, `blender_animar.py`): parada com medo (braços cruzados, ombros encolhidos, joelhos dobrados; é o parado dela), andar, correr direita (a "pose de voo" vinha da própria corrida da UAL: o antebraço de trás abre 45° para fora; braços mais junto ao corpo, passada mais curta, bacia direita), sentada no banco do comboio (V3–V4, pés no chão), encolhida no chão abraçada aos joelhos (V5, no corredor ao lado do lugar dela), lanterna, interagir, susto e levada (V5).
- **V5, as almas levam-na:** no apagão, se ficar 6 s às escuras, duas almas surgem atrás dela, agarram-na e puxam-na de costas 2,2 m para o escuro da carruagem (2,6 s), com ela de braços estendidos para o Nuno; depois some e vem a imagem, como antes.
- **Teste das mãos e dos pés:** 56 animações de 6 personagens, todas OK (Inês: mãos até 25 cm atrás da anca, 35 a correr; a mochila fica acima da anca).
- **Limitação:** o Nuno tem o mesmo defeito de rig (malha rodada em relação ao esqueleto); a corrida dele abre os braços como a da Inês abria. As mesmas correções servem-lhe.

## Produto — P4: comboio
- **Estrutura:** o comboio continua a ser o do `train.js` (cortes por planos, portas, caixas de clique), mas com tudo à vista trocado: pintura, tejadilho, chão e paredes passam a fotografias da ambientCG (CC0) com a libré da automotora dos anos 80 pintada por cima (`texturas.mjs`, faixas vermelho escuro/vermelho/creme com a ferrugem por baixo), frisos de metal por baixo e por cima das janelas, molduras de borracha nas portas, números 9-4413-1/2/3 gastos, engates e para-choques nas pontas, faróis redondos.
- **Modelos** (pasta `assets/modelos/comboio/`, 1,8 MB, carregados depois do título, fora do arranque): bancos de napa (Old Train Seats), sanita, lavatório, espelho e porta-rolos no WC, alavanca de emergência numa caixa vermelha no pilar entre janelas, altifalante do intercomunicador, rádio (Poly Haven), mala esquecida (Poly Haven) e as peças feitas no Blender (`tools/pipeline/kit.mjs` + `blender_kit.py`, com texturas fotográficas, nunca caixas lisas): bagageiro, rolo de destino com os nomes, apito, gancho e suporte da lanterna. A lanterna de serviço é o farol de locomotiva CC0. Bancos e bagageiros juntam-se numa malha por carruagem (poucas chamadas de desenho).
- **B02** (vidros com "X"): vidro desenhado a 512 px em 4 variantes (reflexo do céu, sujidade em baixo, gotas pequenas e escorridos finos, borracha à volta); cada janela usa uma.
- **B03** (vidros partidos da V5 em blocos): rachas finas a partir do impacto, anéis, buraco recortado e uma janela quase sem vidro; sangue numa delas.
- **B04** (exterior liso) e **B05** (cabine ilegível): consola com painel de seis manómetros, interruptores e luzes; lugar do maquinista em napa; o WC tem parede cheia com um postigo no lado da plataforma.
- **C01** (vidro riscado): "Três apitos não são para ti." riscado no para-brisas, lido de dentro e fora do corte. **C02**: intercomunicador com altifalante e uma luz que acende enquanto fala. **C03**: rádio numa prateleira abaixo da janela, sempre à vista.
- **Cabines pedidas (1930s Train Cabin, Train Cabin, Simple train cabin):** confirmei licença e aspeto: as três são compartimentos de passageiros (de luxo e de dormir), não cabines de maquinista; não serviam para a consola. A consola e a cadeira ficaram feitas como acima.
- **Auditoria:** `aud_hits.cjs`: nenhum clicável a zero (vidro 4, alavanca 676, rádio 2462, intercomunicador 1157 triângulos à vista); `aud_close.cjs` sem erros (39 planos).
- **Créditos:** os modelos CC BY usados no jogo estão no ecrã de Créditos (autor, licença, link e o que foi alterado) e em `assets/modelos/LICENCA.md`.

## Produto — P3: personagens
- **Assets:** 30 modelos do Sketchfab descarregados pela API com o teu token (`tools/pipeline/sketchfab.mjs`: lê o token do ficheiro fora do repositório, só o põe no cabeçalho do download, nunca o grava). Antes de cada um a API confirmou a licença (todos CC Attribution, o farol CC0) e o autor e o link ficaram em `assets/modelos/fontes/sketchfab/creditos.json`. Os originais ficam fora do git (voltam a descarregar-se com o script); os reduzidos entram em `assets/modelos/` quando usados.
- **Personagens novas no jogo:** Nuno e Custódio (os GLB com rig da cena de teste) e as almas e a Inês provisória (as personagens CC0 da Quaternius que já estavam no projeto), todas com a Universal Animation Library (CC0) convertida para o esqueleto de cada uma (`blender_animar.py`). Para as da Quaternius, `blender_limpar.py --quaternius` renomeia os ossos, prende os pés às pernas (eram ossos de IK soltos, a causa dos pés no ar do A02) e cria os dedos. Animações novas: lanterna, interagir, apanhar, abrir, agachar, susto, morte, telefone, empurrar, andar e agarrar de zombie, medo. Cada personagem só leva as que usa (`clips` em `modelos.json`).
- **A01 e A07** (braços para trás nas mulheres e na Inês): fechados; cada esqueleto tem as suas animações.
- **A02** (sentado à mão): a animação "Sentado" da UAL, com as nádegas medidas na malha e postas no assento e as mãos no colo; as almas não atravessam o assento (0 vértices). O Custódio (casaco comprido) senta-se com os pés no chão e o casaco que pende por baixo do assento fica dentro do banco, escondido por um recorte por caixa no shader (`characters.js recorte`).
- **A03** (almas congeladas a meio do passo, umas dentro das outras): de pé balançam como zombies (Zombie_Idle, cada uma noutro instante) e andam aos solavancos com o andar de zombie; na V6 ficam a 75–84 cm umas das outras.
- **A04** (Custódio a atravessar o banco, jornais no ar): deitado de lado no banco, com os jornais em tecido simulados no Blender sobre a pose e presos ao corpo, e a chave na mão de baixo.
- **A05** (lanterna no ar): pendurada pela asa na mão que a segura, com o braço da animação "Lanterna" (Idle_Lantern da UAL2) por cima do andar e do correr (camada de braço feita na carga: as pistas do ombro à mão vêm da lanterna). O mesmo para o isqueiro aceso, que agora é o Vintage Lighter da Poly Haven (CC0).
- **A06** (jornal na cara como caixa branca): folha amarrotada com volume, dobrada à volta da cabeça, mais escura.
- **A08** (Custódio de pé sem peso): balança de ombros caídos na beira da plataforma; sentado de cabeça caída na V2–V3.
- **Teste das mãos e dos pés** (`tools/pipeline/validar_poses.cjs`, agora com as almas): 47 animações de 5 personagens, todas OK. Regras: mãos até 30 cm atrás da anca (35 a correr, 50 no golpe de zombie, que leva os braços atrás antes de agarrar); pés entre −6 e +5 cm (sentado até +10; a morte cai, sem teste de pés); sentado e deitado sem atravessar o assento.
- **Auditoria:** `aud_close.cjs` sem erros (39 planos); `aud_hits.cjs`: os clicáveis baixos são todos do comboio (vidro 0, rádio 4, intercomunicador 9), para a P4.
- **Limitações:** as Universal Base Characters (itch.io, versão gratuita, 129 MB) só trazem dois corpos "Superhero" (musculados, de fato colante) e penteados, sem roupa; para passageiros de 1983 ficavam piores do que as personagens da Quaternius com roupa, por isso as almas e a Inês provisória ficam nestas (low-poly, roupa por paleta), já com as animações certas. A Inês definitiva espera os teus links GLB. O Custódio sentado fica uns 10 cm acima do assento (a animação pede um assento mais alto), tapado pelo casaco.

## Produto — cena de teste: definição (buracos, manchas, cor)
- **Efeitos do PS1 só no L1 e no `/prototipo/`.** No L3: sem salto de vértices (`uSnap` a 0), texturas com perspetiva correta (`uAfim` 0), sem median9, e a cena desenhada à resolução do ecrã (DPR até 2 no computador; no telemóvel a escala adapta-se entre 0,75 e 1 pelo tempo de fotograma), em meia precisão.
- **Antialiasing:** comparei SMAA e FXAA (passes da three.js 0.187, MIT, em `vendor/three/addons/`): o SMAA limpa as bordas sem desfocar o grão nem as texturas; o FXAA amacia o pormenor e, nesta montagem, lavou a cor. Custo igual (1,2–1,5 ms a 1344×752). Fica o **SMAA**; `?aa=fxaa` ou `?aa=nenhum` para comparar.
- **Cor:** o passe final já não repinta tudo pela luminância. O tone mapping, o ponto preto e a gama aplicam-se à luminância e escalam a cor por igual (mantêm o tom e a saturação de cada material); depois, gradação por zonas (sombras e meios-tons para o verde-água, altas luzes quase neutras, levantamento das sombras para verde-água escuro, menos saturação nas sombras). O âmbar fica onde a luz é quente; o sangue mantém a rampa de vermelho escuro de antes. Posterização subtil a 32 níveis com o ruído azul como dither, e grão de ruído azul a mudar por fotograma.
- **Texturas:** filtragem anisotrópica no máximo da GPU (cena e jogo). Personagens e objetos principais (Nuno, Custódio, banco, candeeiro, caixote, placa, porta, janela) em **UASTC** com RDO a 1024 px (`uastc`/`maxtex` em `modelos.json`); 2048 px dava 3,8 MB por textura e passava o orçamento de 15 MB. Fachada, plataforma e telhado a 1024 px em WebP (no GPU ficam RGBA sem compressão, mais fiéis do que UASTC). ETC1S só nas ervas. Arranque: 13,5 MB (máx. 15).
- **Buracos:** o corte do telhado é limpo (o troço à frente da parede some inteiro, a parede sobe até ao telhado); a parede tem os vãos da porta e da janela abertos na própria geometria (a parede é gerada pela cena, por isso o vão corta-se direto nela: o mesmo resultado de um booleano); a janela perdeu o telhadinho e os suportes no Blender (`--cortar-acima`, `--tirar-saliencias`) e fica recolhida no vão, com o peitoril à frente; atrás da porta e da janela há uma sala escura modelada (chão de tábuas, estuque, teto, banco e caixote). Faces de um só lado: `--normais` no Blender verificou os seis objetos gerados: 0 faces viradas para dentro e 0 bordas abertas.
- **Pretos:** luz ambiente verde-água fraca, nevoeiro verde-água escuro e vinheta. Ervas, poças, azulejo e Custódio deixaram de ser aclarados à força (era para a rampa antiga).

  | imagem | âmbar | verde-água | escuro/neutro | pretos profundos |
  |---|---|---|---|---|
  | alvo_estacao_v1 | 9,4% | 60,8% | 29,8% | 18,9% |
  | anterior V1 | 12,3% | 56,5% | 31,2% | 49,8% |
  | **nova V1** | **10,2%** | **58,7%** | **31,1%** | **22,8%** |
  | alvo_estacao_v4 | 10,9% | 54,8% | 34,3% | 30,1% |
  | anterior V4 | 8,6% | 59,8% | 31,7% | 49,9% |
  | **nova V4** | **7,0%** | **59,6%** | **33,4%** | **22,6%** |

- **Definição** (`tools/pipeline/medir_nitidez.py`: variância do Laplaciano depois de uma mediana 3×3, que tira o grão de um píxel): a meia resolução (onde os píxeis de 2×2 e o dither da versão anterior se anulam) alvo 360 / anterior 111 / **nova 122** (V1) e alvo 370 / anterior 98 / **nova 131** (V4); tons de cinzento distintos: alvo 252 / anterior 132 / **nova 182**. **Atenção:** à resolução inteira o Laplaciano dá mais à versão anterior (192 contra 122), porque conta como pormenor os degraus da posterização a 8 níveis e as arestas dos píxeis ampliados; os recortes a 100% mostram o contrário. Comparações: [`cena_teste_v1.jpg`](docs/plano/cena_teste_v1.jpg), [`cena_teste_v4.jpg`](docs/plano/cena_teste_v4.jpg), recortes a 100% [`cena_teste_recortes_v1.jpg`](docs/plano/cena_teste_recortes_v1.jpg), [`cena_teste_recortes_v4.jpg`](docs/plano/cena_teste_recortes_v4.jpg).
- **Limitações:** os alvos continuam com muito mais textura (são pintura: 360 contra 122), o que só sobe com mais modelos e decalques (P3–P5). O jogo publicado, ainda com o cenário do protótipo, fica mais claro no L3 (o nevoeiro claro de `CONFIG.l3` foi afinado para a rampa antiga); não mexi na luz, afino em P3–P5.

## Produto — cena de teste, passo C: lista de assets (só pesquisa)
- [`ASSETS_LISTA.md`](ASSETS_LISTA.md): tudo o que falta para a estação (exterior e bilheteira), o comboio (exterior, interior, WC, cabine), o túnel e os finais, com 2–3 candidatos grátis por peça (link, licença, autor, triângulos antes e depois de reduzir, tamanho estimado, se encaixa no L3) e folhas de capturas numeradas em `docs/plano/assets/`. Só CC0 e CC-BY (pesquisa pela API pública do Sketchfab e pelo catálogo da Poly Haven; Quaternius, Kenney e OpenGameArt vistos e postos de lado).
- **Descarregados** (sem conta): 19 modelos da Poly Haven e três céus de amanhecer em `assets/candidatos/` (fora do git até escolheres; `polyhaven.mjs --pasta`).
- **Para descarregares tu** (Sketchfab, com conta): 23 modelos, com link direto, formato glTF e o nome do ficheiro para `assets/modelos/fontes/sketchfab/`.
- **Gerar no Higgsfield** (não há grátis com qualidade): 12 peças, com a descrição da imagem de origem (mão-francesa, marco quilométrico, chaves, giz, bagageiro, alavanca de emergência, consola e cadeira do maquinista, rolo de destino, apito e ganchos, espelho do WC; banco duplo só se os candidatos não servirem).
- **Limitações:** nenhum candidato é uma automotora portuguesa (a mais próxima é italiana e precisa de pintura nova); não há cabine de maquinista grátis com qualidade; tamanhos depois de reduzir estimados, confirmo no pipeline.

## Produto — cena de teste, passo B: correções
- **Reflexos:** só as poças espelham as luzes (opção `poca` do material): o reflexo é curto, a ondular e partido em traços (as rugas da água); o resto do chão molhado tem um brilho largo e fraco, sem riscos. A poça da frente do Nuno está onde a câmara de três quartos vê a imagem do candeeiro.
- **Telhado:** telha de barro velha fotografada (Poly Haven "Roof 09", CC0, 4 m por repetição, `tools/pipeline/texturas.mjs` passa a aceitar a Poly Haven) com o relevo do mapa de altura em geometria (11 000 triângulos; a luz é por vértice). O candeeiro já não ilumina o topo do telhado (opção `semLuz` do material: está abaixo do beiral).
- **Corte do beiral** (como o corte do comboio): quando a câmara está à frente da fachada e o jogador perto dela, o beiral, as mãos-francesas e a parte do telhado à frente da parede desfazem-se em ruído ao longo de 0,45 m (com transição), e veem-se o azulejo, a porta e o banco. A parede sobe até ao telhado para não abrir uma fresta. `?telhado=1` mostra o telhado inteiro.
- **Pretos:** nevoeiro verde-água quase preto, mais denso com a altura e a distância (de 4 a 20 m), vinheta mais forte; para compensar, mais luar e luz ambiente perto. Medido (`tools/pipeline/medir_cor.py`, agora também com a percentagem de pretos profundos, valor < 0,1):

  | imagem | âmbar | verde-água | escuro/neutro | pretos profundos |
  |---|---|---|---|---|
  | alvo_estacao_v1 | 9,4% | 60,8% | 29,8% | 18,9% |
  | cena V1 antes | 8,9% | 86,1% | 5,0% | — |
  | **cena V1 agora** | **12,3%** | **56,5%** | **31,2%** | 49,8% |
  | alvo_estacao_v4 | 10,9% | 54,8% | 34,3% | 30,1% |
  | cena V4 antes | 7,4% | 85,1% | 7,5% | — |
  | **cena V4 agora** | **8,6%** | **59,8%** | **31,7%** | 49,9% |

  Os escuros batem com os alvos (30–34%). **Limitação:** nos alvos os escuros são pretos fundos em poucas zonas e os meios-tons (nevoeiro e parede) são mais claros; na cena há mais píxeis muito escuros (50% contra 19–30%). Fica para afinar com a cena completa de P5 (mais nevoeiro iluminado ao fundo).
- **Sangue (V4):** decalques com máscara desenhados no jogo: salpicos (mancha irregular, raios finos com gota na ponta, gotículas) e escorridos de largura variável que afinam e acabam numa gota, na fachada, no azulejo, na placa (dentro do painel) e na face da plataforma; mãos de sangue com dedos e falhas de pressão, e uma arrastada, no assento e no encosto do banco (a posição mede-se no modelo); poça grande e brilhante entre o Custódio e o Nuno, a crescer, que espelha o candeeiro e tem lustro largo.
- **Câmara do produto** (`CONFIG.camProduto`): na estação a três quartos, 35° de inclinação e mais perto, a seguir o jogador (o Nuno ocupa cerca de 1/4 da altura do ecrã, 7,6 m); dentro do comboio 50°; transição suave entre as duas em 1,4 s (início e fim lentos). Na cena: ligações "estação", "comboio" e "transição" (ou tecla C). O jogo passa a usá-la em P3–P5, com o cenário novo; até lá fica a câmara do protótipo.
- Comparações: [`cena_teste_v1.jpg`](docs/plano/cena_teste_v1.jpg), [`cena_teste_v4.jpg`](docs/plano/cena_teste_v4.jpg), [`cena_teste_pormenores.jpg`](docs/plano/cena_teste_pormenores.jpg).

## Produto — cena de teste, passo A: objetos 3D novos
- **Cinco objetos gerados no Higgsfield (Tripo H3.1)** em `assets/modelos/fontes/` (imagens de origem em `docs/plano/fontes_3d/`), passados pelo pipeline (`tools/pipeline/modelos.json`): escala real, origem na base, maior medida horizontal em X (opção nova `--eixo-x`; `--rodar` para virar a janela), redução e textura de cor em KTX2. Candeeiro 3,8 m (3 000 triângulos), caixote de rede 0,75 m (2 500), placa 1,9 m de largura (2 000), porta dupla 2,4 m (2 000), janela 1,55 m (2 200).
- **Na cena trocam os feitos por código:** o candeeiro (a posição da cúpula e da luz âmbar mede-se no modelo), o caixote (sai o da Poly Haven), a placa (o SANTA LUZIA é um decalque pintado por cima do painel em branco; na V4 com o A e o I caídos), a porta e a janela. A parede da fachada tem agora uma abertura onde entra o reboco da janela, para a moldura recolhida se ver. **O telhadinho da janela fica:** está 0,8 m abaixo do beiral e não toca nas mãos-francesas.
- Créditos em `assets/modelos/LICENCA.md`, nos Créditos do jogo e no README ("gerado no Higgsfield").

## Produto — cena de teste, 2.ª versão (direção aprovada)
- **Cor, medida** (`tools/pipeline/medir_cor.py`: âmbar = matiz 15–55°, saturação ≥ 0,35; verde-água = matiz 140–210°):

  | imagem | âmbar | verde-água | escuro/neutro | só dos píxeis com cor (verde-água / âmbar) |
  |---|---|---|---|---|
  | alvo_estacao_v1 | 9,4% | 60,8% | 29,8% | 87 / 13 |
  | cena V1 antes | 32,1% | 48,5% | 19,4% | 60 / 40 |
  | **cena V1 agora** | **8,9%** | **86,1%** | 5,0% | **91 / 9** |
  | alvo_estacao_v4 | 10,9% | 54,8% | 34,3% | 83 / 17 |
  | cena V4 antes | 33,9% | 45,6% | 20,5% | 57 / 43 |
  | **cena V4 agora** | **7,4%** | **85,1%** | 7,5% | **92 / 8** |

  O âmbar decide-se pela **quantidade** de luz quente (não pela proporção) e o candeeiro de sódio alcança 5 m (intensidade 4): âmbar na poça à volta do candeeiro (cerca de 3 m, a cair suavemente) e nas faces viradas para ele. **Tone mapping** (Reinhard estendido) e teto dos brilhos antes da posterização (sem discos estourados). **Reflexo molhado no chão em riscos alongados** na direção da câmara (a imagem espelhada da luz), não em disco. **Brilho da cabeça do candeeiro pequeno** (0,55 m) e cone ténue. Falta contraste nos escuros: os alvos têm 30–34% de pretos profundos e a cena 5–8% (o nevoeiro claro levanta-os).
- **Dither** ([`cena_teste_dither.png`](docs/plano/cena_teste_dither.png), recortes a 100% em PC 1920×1080 e telemóvel 390×844 a 3×): a grelha que se via no site era o Bayer 4×4 aplicado à resolução interna e ampliado. Agora o passe final corre à resolução do ecrã (até 2×) e o dither usa **ruído azul** 64×64 gerado no projeto (`tools/pipeline/ruido_azul.mjs`, void-and-cluster, sem licenças de terceiros), com 8 níveis e amplitude 0,9: grão sim, grelha não. A cena 3D continua à resolução interna. Na comparação: Bayer à resolução interna (grelha em xadrez), Bayer no ecrã (grelha fina e regular), ruído azul (grão irregular, sem padrão). Desempenho com a CPU 4×: p95 de 8,4–12,6 ms (limite 16,6).
- **Câmaras** ([`cena_teste_camaras.jpg`](docs/plano/cena_teste_camaras.jpg)): **três quartos como nos alvos**, com 52° de rotação em relação à fachada e 35° de inclinação (com 50–55° de *inclinação* o beiral tapa a fachada, por isso li os teus 50–55° como rotação); a mesma a **50° de inclinação**; e a **câmara do jogo atual** (58°, de frente para a fachada). Tu escolhes; a cena aceita `?pitch=&yaw=&dist=` para experimentar.
- **Cena completa** (`teste/cena.html`): fachada de estuque com porta e janela gradeada, telhado de telha com beiral, tabeira, viga e mãos-francesas, empena, painel de azulejo SANTA LUZIA; plataforma de 15 m com rebordo e linha amarela gasta; via a sumir no nevoeiro com carris de brilho metálico; candeeiro de ferro com braço curvo e cúpula; placa do apeadeiro em dois postes; vedação de postes e arame; árvores despidas no nevoeiro; poças de água a refletir; jornais e beatas no chão. **CC0:** caixote do lixo e três ervas da Poly Haven (`tools/pipeline/polyhaven.mjs`, reduzidos para 1 200–2 500 triângulos) e as texturas da ambientCG; o resto por código (geometria simples com texturas fotográficas ou desenhadas).
- **Personagens:** luz de recorte verde-água a separá-las do fundo, e de enchimento do candeeiro e do isqueiro. **Nuno com o isqueiro aceso na mão levantada** (animação Idle_Torch_Loop da UAL1, gratuita). **Custódio deitado de lado, virado para a plataforma, com o braço caído e a chave na mão** (pose "DeitadoLado", criada no `blender_animar.py` a partir do deitado) e **jornais em malha a cair sobre o corpo** (`tools/pipeline/blender_jornais.py`: simulação de tecido do Blender com o corpo, o assento e o encosto como colisões, cozida numa malha de 4 folhas, 95 KB). Validação na cena: o corpo não atravessa o assento.
- **V4, gore (1.ª passagem):** sangue a escorrer da fachada, do azulejo e da placa (com letras caídas), mãos de sangue no banco (assento e encosto), poça escura e brilhante a crescer no chão, jornais encharcados. O resto fica para P7.
- **Comparações:** [`cena_teste_v1.jpg`](docs/plano/cena_teste_v1.jpg), [`cena_teste_v4.jpg`](docs/plano/cena_teste_v4.jpg), [`cena_teste_jornais.jpg`](docs/plano/cena_teste_jornais.jpg). **Bate:** a proporção de cor, a poça âmbar localizada com reflexos em riscos, o enquadramento a três quartos com fachada, telhado, candeeiro e linha à direita, o Custódio coberto de jornais no banco, o Nuno com o isqueiro, o sangue vermelho a escorrer na V4. **Falta:** textura da fachada com tinta a cair e manchas (decalques, P5), telhas com volume, mais contraste nos escuros, ervas com mais presença, o fundo (vedação, placa e árvores) ainda pouco visível no nevoeiro, sangue no chão mais extenso na V4 (P7).
- **Para gerares em 3D** (não há CC0 com qualidade parecida com os alvos): (1) candeeiro de plataforma de ferro com braço curvo e cúpula; (2) caixote do lixo redondo de rede metálica, ferrugento; (3) placa do apeadeiro com moldura de ferro em dois postes; (4) porta de madeira de duas folhas com bandeira; (5) janela de guilhotina com caixilho e grades; (6) mão-francesa de madeira recortada (suporte do beiral); (7) troço de vedação de postes de madeira com arame (2–3 m); (8) duas árvores despidas para o nevoeiro. Os da Poly Haven (caixote de chapa, ervas) ficam até lá.
- **Continua para P3** (como combinado): o Sentado (anca baixa, pés no ar, casaco a atravessar o assento) e o bico no pé da corrida.
- **No jogo (L3):** os mesmos valores de luz da cena (luz ambiente ×2, luar ×2,4, nevoeiro verde-água claro, em `CONFIG.l3`); sem eles, com o candeeiro mais curto, o jogo publicado ficava muito escuro. O jogo continua com o cenário do protótipo até P3–P5, por isso fica mais baço que a cena.

## Produto — cena de teste, passo 4: a cena (à espera de aprovação)
- **Cena:** [`teste/cena.html`](https://giuseppelomb.github.io/ultimo-comboio/teste/cena.html) (`?v=1` ou `?v=4`, `&cam=alvo|perto|jogo`), com o renderizador e o look L3 do jogo: 10 m de plataforma (betão fotográfico, rebordo, via com balastro, muro com o painel SANTA LUZIA), o candeeiro de sódio âmbar com cone, o banco do Custódio, o Nuno parado com o isqueiro e o Custódio — **V1** deitado no banco debaixo dos jornais, **V4** de pé na beira a balançar, com poças e sangue. As poses usam `src/render/poses.js`; a cena valida-as ao carregar (deitado sem atravessar o assento, pés no chão).
- **Ajustes ao L3 que saíram da cena** (também no jogo): o reflexo molhado ficou mais fino e mais fraco (estourava num disco), o âmbar decide-se pela cromaticidade da luz e o topo da rampa âmbar é laranja (não quase branco); o candeeiro de sódio desceu de 2,2 para 1,8.
- **Comparações** (em `docs/plano/`):
  - [`cena_teste_v1.jpg`](docs/plano/cena_teste_v1.jpg) (alvo_estacao_v1): **bate** o verde-água com uma só luz âmbar forte e a poça âmbar no chão molhado, os pretos e o grão, o muro de estuque a apanhar o âmbar, o painel de azulejo, o banco velho de madeira e ferro, e o Nuno e o Custódio com as texturas geradas e à escala (1,78 e 1,74 m). **Falta:** telhado com mãos-francesas e fachada com porta e janela (P5); o Custódio "debaixo dos jornais" ainda não convence (a pose deitada da UAL é de costas com um braço levantado, e os jornais são folhas soltas: precisa de uma pose de lado com o braço caído e de jornais em malha a cair sobre o corpo, P3); reflexos nítidos nas poças; caixote do lixo, placa, vegetação e vedação (P5); nevoeiro mais denso ao fundo; a chama do isqueiro do Nuno quase não se vê a esta distância.
  - [`cena_teste_v4.jpg`](docs/plano/cena_teste_v4.jpg) (alvo_estacao_v4): **bate** o Custódio de pé na beira, de farda e boné, a balançar, o sangue vermelho no chão e o tom. **Falta:** sangue e marcas de mãos nas paredes (P7), jornais espalhados e encharcados, telhado partido, poças com reflexo (P5), e o Custódio virado para o Nuno com o rosto à vista (P3).
  - [`cena_teste_jornais.jpg`](docs/plano/cena_teste_jornais.jpg) (ret_custodio_jornais): **bate** o corpo deitado ao comprido no assento do banco certo. **Falta:** a pose e os jornais a cobrir o corpo (como acima) e a mão caída com a chave.
  - [`cena_teste_jogo.jpg`](docs/plano/cena_teste_jogo.jpg): a mesma cena com a câmara do jogo; o Nuno lê-se bem à luz do candeeiro.
- **Próximo passo: parar para aprovação antes de P3–P5.**

## Produto — cena de teste, passo 3: animações e teste das mãos e dos pés
- **Universal Animation Library 1 e 2, versões gratuitas** (Quaternius, CC0, do OpenGameArt; em cache em `tools/pipeline/_cache/`, fora do git). As seis pedidas existem na gratuita: **Parado** (Idle_Loop), **Andar** (Walk_Loop), **Correr** (Jog_Fwd_Loop), **Sentado** (Sitting_Idle_Loop), **Deitado** (primeiro fotograma de LayToIdle, da UAL2) e **Balancar**, de pé a balançar (Zombie_Idle_Loop, da UAL2). Nenhuma precisou da versão paga.
- **Retarget no Blender** (`tools/pipeline/blender_animar.py`, configurado em `animacoes.json`, chamado pelo `modelos.mjs`): 22 ossos mapeados; rotação em mundo relativa ao repouso, com as direções de repouso alinhadas (pose T da biblioteca contra a pose das personagens); a anca leva a translação; os pés ficam no chão em cada fotograma, medidos na malha deformada.
- **O rig gerado tinha mais defeitos, tratados no `blender_limpar.py`:** as articulações da anca estão quase no mesmo ponto (a frente calcula-se pelos pés) e o osso da mão apanhava vértices longe do braço (no Nuno, à altura do joelho). Os vértices do braço a mais de 12 cm da cadeia braço–antebraço–mão copiam os pesos do vizinho; as faces-ponte entre mão/antebraço e anca/pernas são cortadas; ossos-folha e dedos dos pés não deformam. A tentativa anterior de recalcular os pesos de raiz foi pior (a malha gerada funde mãos e coxas) e foi abandonada.
- **Teste das mãos e dos pés** (`tools/pipeline/validar_poses.cjs`, com as regras de `src/render/poses.js`, as mesmas da cena de teste), em 10 instantes de cada animação:

  | | Parado | Andar | Correr | Sentado | Deitado | Balancar |
  |---|---|---|---|---|---|---|
  | Nuno | OK | OK | OK | **falha** | OK | OK |
  | Custódio | OK | OK | OK | **falha** | OK | OK |

  Mãos atrás da anca no máximo 19–24 cm (a correr 29–31, o balanço natural do braço; limite 30, e 35 a correr); pés entre −2 e +1 cm do chão; deitado no banco sem atravessar o assento.
- **Limitações:** o **Sentado** falha: a anca da animação da UAL fica baixa para este banco (para assentar, os pés sobem 25 cm) e o casaco comprido pende por baixo da anca e atravessa o assento (115–191 vértices). Fica para P3 (ossos para as abas do casaco ou outra animação de sentar). A correr, o Nuno ainda tem um bico raso no pé esquerdo. A cena de teste usa o Deitado (V1), o Balancar (V4) e o Parado (Nuno).

## Produto — cena de teste, passo 2: modelos limpos
- Nuno, Custódio e o banco do Custódio (gerados no Higgsfield) em `assets/modelos/fontes/` (originais) e as imagens de origem em `docs/plano/fontes_3d/`. Registados em `assets/modelos/LICENCA.md`, no README e nos créditos do jogo.
- `tools/pipeline/modelos.mjs` + `modelos.json`: Blender por linha de comandos (`blender_limpar.py`) e depois glTF-Transform. Resultado: Nuno 1,78 m, 8 000 triângulos, 240 KB; Custódio 1,74 m, 8 000 triângulos, 271 KB; banco 1,9 m, 2 000 triângulos, 217 KB. Só a textura de cor, a 1024 px em KTX2 (as de normais e metal/rugosidade não são usadas pelo shader); de frente para +Z; origem nos pés.
- **Problemas nos rigs gerados:** (corrigido no passo 3; a primeira leitura, de um esqueleto rodado 90°, estava errada) as articulações da anca estão quase no mesmo ponto e o osso da mão apanhava vértices longe do braço; ver o passo 3. O script também tira a "Icosphere" de 1 m que o rig traz (contava na altura) e, nas personagens, vira-as de frente para +Z pela posição dos pés.
- **Limitação:** pesos automáticos numa malha gerada não são perfeitos: o casaco comprido do Custódio estica quando o joelho dobra muito. Confere-se no teste das mãos e dos pés com as animações.

## Produto — cena de teste, passo 1: KTX2 ativo
- KTX-Software 4.4.2 encontrado no PATH (`ktx` e `toktx`). `tools/pipeline/modelos.mjs` passa as texturas dos modelos a KTX2: reduz para 1024 px ou menos (múltiplos de 4), passa a PNG e codifica em ETC1S (cor) ou UASTC (normais e máscaras), com mipmaps.
- No jogo: `KTX2Loader` e o transcodificador Basis em `vendor/three/addons/` e um carregador partilhado (`src/render/loaders.js`, meshopt + KTX2). Testado no browser: uma textura de 512 px com 10 mipmaps descodificada e transcodificada para o formato da GPU, sem erros.
- As texturas fotográficas do L3 (`assets/texturas/`, 88 KB) ficam em WebP: trocam a imagem das texturas geradas, que não podem passar a texturas comprimidas sem mexer em todos os materiais.

## Produto — cena de teste: parada à espera dos GLB
- Como combinado, parei antes de a montar: não há GLB das personagens no projeto nem em Transferências, Ambiente de trabalho ou Documentos.
- Para continuar preciso de: **Nuno** e **Custódio** em `.glb`, texturizados e com esqueleto humanoide (de preferência em pose T ou A, em metros, com nomes de ossos legíveis; com ou sem animações); e, para a mesma cena, o **banco do Custódio** em `.glb`. Basta pô-los em `assets/modelos/fontes/` (ou dizer-me onde estão).
- Com eles: limpeza no Blender (`tools/pipeline/blender_limpar.py`), conversão das animações da Universal Animation Library (versão gratuita) para o esqueleto de cada um, e a cena (banco, 10 m de plataforma, candeeiro, Nuno e Custódio, em V1 e V4) comparada com `alvo_estacao_v1`, `alvo_estacao_v4` e `ret_custodio_jornais`, para aprovação antes de P3–P5.

## Produto — P2: look L3 "Pintura fotográfica"
- **Passe final** (`src/render/ps1.js`): o filtro das imagens em shader: mediana 3 px, pretos esmagados a 12%, 6 níveis com Bayer numa rampa verde-água, grão de película, vinheta e aberração cromática leve nas bordas. **Âmbar preservado pela luz, não pela cor:** cada material escreve no alfa do alvo de render quanto da luz que lhe chega é quente; o passe final usa uma rampa âmbar aí (as luzes âmbar e o que tocam) e verde-água no resto, por isso texturas castanhas ou laranja (bancos, madeira, ferrugem) não ficam âmbar. **Sangue:** vermelho puro passa a uma rampa vermelho-escuro (para o gore aprovado). Sem flashes brancos.
- **Luz:** o candeeiro do banco do Custódio é a única luz âmbar forte (sódio), com cone de luz; os outros candeeiros ficam frios e fracos. O isqueiro e a lanterna continuam âmbar.
- **Superfícies molhadas:** brilho especular por píxel (plataforma, rebordo, poças, carris, terra, metal, madeira, sangue) a refletir as luzes, sobretudo a âmbar. **Nevoeiro de altura** no shader, mais denso junto ao chão.
- **Texturas fotográficas CC0** (ambientCG, `tools/pipeline/texturas.mjs` → `assets/texturas/`): Concrete036 (plataforma), Plaster007 (paredes exteriores), Gravel043 (balastro), Planks039 (madeira), RoofingTiles012A (telha); 88 KB no total, com mipmaps. Nos créditos.
- **Resolução:** 960×540 no computador e 640×360 no telemóvel, adaptativa (desce um degrau se a média dos fotogramas passar de 20 ms; sobe em ecrãs rápidos com folga). O salto de vértices fica numa grelha de ~640 px. `?look=L1` mostra o look do protótipo para comparar.
- **Desempenho com a CPU 4×** (critério ≤ 16,6 ms): p95 de 8,4 ms na estação e de 12,5 ms na carruagem (computador); picos D03/D04 continuam abaixo de 33 ms. Sessão completa em Edge sem erros na consola.
- **Comparações lado a lado** (alvo | protótipo L1 | produto L3), em `docs/plano/`:
  - [`p2_estacao_v1.jpg`](docs/plano/p2_estacao_v1.jpg): **bate** o verde-água dominante, a única luz âmbar forte com a poça no chão molhado, os pretos esmagados, o grão e a posterização, o betão fotográfico. **Falta** (P3–P5): telhado de telha com mãos-francesas, fachada com estuque e tinta a cair, painel de azulejo SANTA LUZIA, banco de madeira com pés de ferro, caixote do lixo, vegetação e vedação, via com travessas e balastro à vista, linha amarela na borda; o Custódio debaixo dos jornais e o Nuno com o fósforo (personagens novas); reflexos nítidos nas poças (por agora é um brilho difuso).
  - [`p2_estacao_v4.jpg`](docs/plano/p2_estacao_v4.jpg): **bate** o tom, o âmbar e as poças escuras; o vermelho já sobrevive à paleta. **Falta**: sangue e marcas de mãos nas paredes (P7), telhado partido e jornais encharcados (P5), o Custódio de pé, de farda (P3).
  - [`p2_carruagem_v3.jpg`](docs/plano/p2_carruagem_v3.jpg): **bate** o verde-água frio, os pretos e o grão. **Falta** (P4): bancos altos de xadrez, prateleiras de bagagem em rede, tubos fluorescentes, janelas sujas, chão molhado; almas sentadas com o jornal colado à cara e a Inês encolhida (P3); a luz âmbar do fósforo do Nuno não aparece nesta captura porque o isqueiro estava apagado.
  - [`p2_jogo_v1.jpg`](docs/plano/p2_jogo_v1.jpg): a câmara do jogo, protótipo e L3.
- **Limitações:** o conteúdo (modelos, adereços, personagens) é o do protótipo, por isso a distância para os alvos está agora sobretudo aí (P3–P5). Os reflexos são especulares por píxel, sem reflexo da cena. A cena 3D é mais escura que as fotografias: a exposição do passe final compensa, mas ainda não há controlo de brilho nas Definições (útil em ecrãs pouco brilhantes; proposta para P8).

## Produto — P1: pipeline
- **Ferramentas:** Blender 5.3 encontrado (`C:\Program Files\Blender Foundation\Blender 5.3\blender.exe`, fora do PATH; os scripts usam o caminho completo). **KTX-Software em falta:** a pasta `KTX-Software-5.0.0-rc2` é só o código-fonte, sem `toktx`/`ktx`. É preciso o instalador `KTX-Software-4.4.2-Windows-x64.exe` (versão estável) da página Releases do GitHub da Khronos, com "Add to PATH". Até lá, `modelos.mjs` avisa e deixa as texturas como estão (os modelos atuais não têm texturas).
- **Modelos** (`tools/pipeline/blender_limpar.py` + `tools/pipeline/modelos.mjs`): limpeza no Blender por linha de comandos (escala para a altura pedida, também nas animações, origem nos pés, redução de polígonos, materiais repetidos), testada com `base_anim.glb` (8 animações e esqueleto intactos); depois glTF-Transform e meshoptimizer (MIT). Fontes em `assets/modelos/fontes/`; no jogo, 464 KB → 295 KB, com o descodificador meshopt (`vendor/three/addons/libs/`). Personagens iguais antes e depois (capturas lado a lado).
- **Imagens** (`tools/pipeline/imagens.mjs`): os PNG mestres passam a WebP no tamanho do ecrã (960×540 ou 640×800), 57,5 MB → 6,4 MB. Depois do passo de 15 bits a diferença média é de 2–3 em 255 (um degrau de cor do jogo é 8) e não se distingue lado a lado a 1:1. O passo de 15 bits corre num Worker (`src/ui/imagefx.worker.js`, com a mesma função de `src/ui/dither.js`); sem Worker, corre no fio principal como antes.
- **Carregamento por cena:** as imagens que podem aparecer em cada volta são pré-carregadas em segundo plano (só os bytes); nos finais, todas as imagens do final são preparadas à entrada. Pré-aquecimento no carregamento: shaders de tudo (também do que só aparece noutras voltas), texturas na GPU, um render de tudo para um alvo pequeno e a camada de grão do overlay. As texturas por volta trocam de fonte em vez de serem redesenhadas e reenviadas. Os sons de ambiente arrancam um grupo por fotograma.
- **Picos (D03 e D04), maior fotograma com a CPU 4×, antes → depois:** entrar na abertura 50 → 29 ms; abrir o jornal pela 1.ª vez 129 → 21 ms; abrir o horário 121 → 17 ms; mudar para a V4 42 → 21 ms; 1.º diapositivo de um final 150 → 17 ms. Todos abaixo de 33 ms.
- **Orçamentos como testes** (`tests/orcamento.test.mjs`, `tools/pipeline/manifesto.mjs` → `assets/manifesto.json`): arranque 3,4 MB (máx. 15), total 17,3 MB (máx. 60; antes ~69 MB com os PNG); cada imagem tem WebP no tamanho certo e feito a partir do PNG atual; todos os modelos com meshopt e com fonte. 50 testes.
- **Limitações:** KTX2 por testar até o KTX-Software estar instalado. O three.js continua não minificado (o npm já não traz a versão minificada; o GitHub Pages serve-o com gzip). O protótipo em `/prototipo/` não mudou.

## Produto — passo 2: plano aprovado com alterações
- [PLANO_PRODUTO.md](PLANO_PRODUTO.md) marcado como aprovado (look L3), com as alterações em "Aprovado:": verde-água + uma luz âmbar forte + pretos esmagados (~12%), com o passe final a preservar o âmbar nas luzes e no que elas tocam; origem dos assets (GLB das personagens e dos objetos principais fornecidos por ti, almas com Universal Base Characters, estrutura de modelos CC0/CC-BY existentes ou kit modular, nunca caixas lisas); cena de teste depois de P2, com paragem para aprovação; gore na morte antes de `img_morte` e sangue no chão até ao fim da volta; Universal Animation Library 2 só na versão gratuita.

## Produto — passo 1: imagens-alvo
- Três imagens-alvo aprovadas em `docs/plano/`: `alvo_estacao_v1.png`, `alvo_carruagem_v3.png`, `alvo_estacao_v4.png` (1344×752, geradas no Higgsfield). O letreiro delas diz outro nome; no jogo é SANTA LUZIA.
- Servem, com as referências de `assets/imagens`, para as comparações lado a lado de P2 e da cena de teste.

## Produto — passo 0: nomes novos
- Apeadeiro da Ermida passa a **Apeadeiro de Santa Luzia** (letreiro "SANTA LUZIA") e Abílio Queirós passa a **Custódio Queirós** (iniciais "C.Q." no banco; "Para a Irene, que me espera sempre." fica). Mudou tudo o que o jogador vê: textos, caderno, notícias da TV, intercomunicador, finais, letreiro 3D (mais largo, 3 m, e na V4 com letras caídas "SANT LUZ A"), placa da estrada, painel de azulejo, cartaz da romaria (Santa Luzia, 13 de dezembro), mapa da linha e créditos.
- Ids e ficheiros: `ret_custodio_*`, `face_custodio_novo`, `img_fotografia_custodio`, cenas `custodio_sentado`/`custodio_de_pe`, facto `rosto_custodio`, som `susto_rosto_custodio` (só mudou o nome do ficheiro, o som é o mesmo). As gravações antigas são convertidas ao carregar (`migrateNames` em `src/logic/meta.js`, com teste).
- Montagens refeitas com `tools/montagens.mjs`: `img_jornal_1983`, `img_tv_1`, `img_tv_2`, `img_cartao_maquinista`, `img_banco_sinal_saimao`, `img_rolo_destino`, `img_mapa_linha`, `img_fotografia_custodio` (a legenda da TV encolhe para caber). Imagens do Higgsfield: nenhuma tem texto com os nomes antigos (as placas estão em branco, só ferrugem).
- Procura final em código, dados, ferramentas e documentos: zero ocorrências fora de `/prototipo/` (que fica com os nomes antigos) e da tabela de conversão das gravações.

## Protótipo — passo 3: plano do produto (só plano)
- [PLANO_PRODUTO.md](PLANO_PRODUTO.md):
  - a) direção de arte, com três looks em maquete lado a lado com as referências (`docs/plano/look_estacao.jpg`, `docs/plano/look_carruagem.jpg`); recomendado L3 "Pintura fotográfica";
  - b) ambiente: fontes CC0 comparadas, regras de variação, Blender necessário;
  - c) personagens Universal Base Characters com a Universal Animation Library 1 e 2 (CC0) e a lista de animações por personagem;
  - d) fluidez e orçamentos (60 fps, download até 15 MB no arranque e até 60 MB no total, KTX2/meshopt/WebP);
  - e) gore no 3D por momento e técnica, com "Gore reduzido" e sem flashes brancos;
  - f) fases P1–P8 com critérios de "feito".
- Nada construído: à espera de aprovação.

## Protótipo — passo 2: congelado
- Tag `v1.0-prototipo` e cópia jogável em `/prototipo/` (https://giuseppelomb.github.io/ultimo-comboio/prototipo/): página, estilos, código, bibliotecas, letra e assets versionados, tal como estão. Só mudam o título da página e a chave da gravação (`uc_meta_prototipo`), para o caderno e os finais do protótipo não se misturarem com os do produto. Ver `prototipo/LEIA-ME.md`.
- O ecrã inicial passa a dizer "Protótipo · versão 1.0" (na raiz até o produto começar).
- No git a cópia quase não pesa (os ficheiros iguais partilham o mesmo conteúdo); no site ocupa mais ~79 MB.

## Protótipo — passo 1: auditoria gráfica
- [AUDITORIA.md](AUDITORIA.md): só diagnóstico, nada corrigido. 31 problemas com id, onde, volta, captura, causa no código, gravidade e o que resolve no produto: personagens (A01–A08), cenário e objetos (B01–B12), clicáveis sem nada visível (C01–C04) e fluidez/transições (D01–D09). Capturas em `docs/auditoria/`.
- Principais causas: animações do esqueleto masculino aplicadas sem retarget aos modelos femininos (braços para trás), pose sentada feita à mão, transparência pontilhada na bilheteira, cortes secos para preto nas mudanças estação/viagem, congelamentos de ~140 ms ao filtrar imagens no fio principal.
- Ferramentas reutilizáveis em `tools/auditoria/` (Playwright): percurso, grandes planos, fotograma a fotograma, clicáveis contra a geometria, medições. O `?debug=1` passou a expor renderizador, câmara, cena, clicáveis, texturas e materiais (só para estas ferramentas).

## Protótipo — passo 0: imagens novas
- 17 imagens geradas no Higgsfield e aprovadas, em `assets/imagens/` com os ids do GUIÃO: `ret_custodio_sentado`, `ret_custodio_rosto`, `ret_ines`, `ret_ines_medo`, `ret_alma_joaquim`, `ret_alma_rita`, `ret_alma_padre`, `ret_alma_fernando`, `ret_alma_laura`, `img_ines_levada`, `img_final_troca`, `img_final_alvorada_1`, e substituem as montagens `img_poca_reflexo`, `img_gaveta`, `img_gancho_farol`, `img_final_alvorada_2`, `img_sinal_giz`. As três FLUX (`ret_custodio_rosto`, `img_ines_levada`, `img_sinal_giz`) passaram por `tools/filtro_imagens.mjs`; as outras estão como vieram.
- `existentes.json`, `referencias.json` (URL e nota de cada uma) e `CREDITOS_IMAGENS.md` atualizados (as cinco que substituem montagens saem da tabela de fotografias do Openverse). `tools/montagens.mjs` deixa de refazer qualquer imagem que esteja em `referencias.json`.
- Teste novo: todas as imagens que o jogo pede existem (já não há nenhum ecrã com marcador escuro). 47 testes.

## Fase 7 — testes e versão final (1.0)
- **Testes de percurso** (`tests/endings.test.mjs`, só lógica pura e os dados reais): cada final pelo caminho do GUIÃO — 1 (chave, cabine, lanterna na mão ao terceiro apito; e fim da V6), 2 (lanterna e "Segura isto um segundo." à Inês a partir da V3), 3 (giz e chave quadrada, alavanca no túnel parado da V3, signo no chão, comboio volta a andar), 4 (seis nomes, fotografia no suporte, lanterna no gancho, ALVORADA, apito, exatamente 4 fósforos). Bloqueios: sem nomes a lanterna volta à mão; apito fora de ordem não abre; na V4 não dá; com um fósforo gasto antes falha; lanterna pousada pára os apitos. Reinício: morrer repõe a tentativa e guarda o caderno e os finais; "Novo jogo" apaga caderno e finais mas não as definições. Fósforos: 4 por volta, 5 depois de tapar a cara do Custódio, mala +2. Pistas: todos os objetos têm texto em todas as voltas (com e sem luz); cada id de imagem do GUIÃO §11 é usado pelo jogo.
- O teste das imagens encontrou `img_tunel_portas` sem uso: passa a aparecer quando a alavanca abre as portas no túnel.
- **Consola** (sessão completa por script: aviso, título, créditos, definições, novo jogo, estação, objeto, inventário, caderno, pausa, comboio, viagem, túnel, morte, final, título): zero erros e zero avisos no Edge (motor Chromium, 1280×720) e na WebKit (motor do Safari, 390×844).
- A sessão mostrou um problema de uso: o Espaço que avançava a última imagem de um final carregava logo em "Voltar ao título" e saltava o cartão "Final N de 4". Os botões do cartão só aceitam toque/tecla passado 1,2 s.
- **Capturas** a 390×844, 768×1024 e 1440×900 (título, jogo, objeto, inventário, caderno, definições, rolo, final) e das duas sessões em `docs/capturas/`.
- **Versão 1.0**: ecrã inicial "Versão 1.0", README com controlo, testes e créditos.
- 46 testes no `npm test`.
- **Limitações**: Firefox não testado — o Windows bloqueou o Firefox do Playwright ("Permission denied", provavelmente o antivírus ou o controlo de aplicações; não mexi em definições de segurança); Chrome Android e Safari iOS só por emulação (motores Chromium e WebKit), não em aparelhos reais; som no iPhone por confirmar num aparelho.

## Fase 6 — telemóvel, desempenho, acessibilidade
- **Esquema 360–1920 px** (capturas a 360×640, 360×640 com texto "Muito grande", 640×360, 844×390, 768×1024, 1920×1080): em ecrãs estreitos o HUD passa para baixo dos botões do canto (antes os fósforos e o gás ficavam tapados) e o aviso "Usar: …" também desce; o HUD só cresce até 1,2× com o tamanho de texto; ecrãs com scroll quando não cabem (`justify-content: safe center`); título e menu compactos em paisagem baixa (menu em duas colunas); as 8 rodas do rolo cabem numa linha a 360 px; as opções de tamanho de texto quebram linha; inventário em duas colunas na paisagem e sem sair do painel com texto grande.
- **Desempenho** (Edge, 390×844, sem limite de fotogramas, CPU 4× mais lenta como aproximação a um telemóvel médio): antes, ~100 fps na estação e ~59 fps com o comboio (p95 32 ms); depois, ~143 fps na estação e 81–91 fps com o comboio e as almas (p95 ~14 ms). Causa: as personagens paradas recalculavam os ossos e reenviavam a textura dos ossos para a GPU a cada fotograma (~4800 envios por segundo); agora só quando a pose ou a posição mudam (`Actor.dirty`, `src/render/actors.js`). O relógio do HUD deixou de reescrever o DOM a cada fotograma.
- **Acessibilidade**: foco visível em todos os botões; Espaço e Enter ativam o botão focado (antes eram apanhados pelo jogo e uma ação escolhida com Tab não funcionava); o inventário já não fecha com Tab (Tab anda pelos botões), e o inventário e o caderno abrem com o foco no primeiro elemento; a camada de imagem recebe o foco e leva o texto inteiro para leitores de ecrã; **E** examina o objeto mais perto (jogar sem rato); contraste AA nas cores de texto (frases sem sentido do caderno e finais por encontrar passam de 3,4:1 para 5,4:1), com teste automático (`tests/contrast.test.mjs`).
- **Telemóvel**: usar um item num objeto arrastando — depois de "Usar" no inventário, o aviso "Usar: …" arrasta-se até ao objeto (o objeto por baixo do dedo brilha); tocar no objeto continua a funcionar.
- 35 testes no `npm test` (lógica, sintaxe/imports, contraste).
- **Limitações**: o desempenho foi medido com CPU emulada (a GPU não é abrandada); falta confirmar num telemóvel real, e o som no iPhone continua por confirmar num aparelho. O mundo 3D não é acessível a leitores de ecrã (menus, textos e imagens são). O som não mudou nesta fase (já estava ligado; os ficheiros não se alteram).

## Pós-fase 5
- Aviso de conteúdo: a linha das Definições passa ao tamanho mínimo do texto do jogo (`--fs-min`, 22 px × tamanho do texto) e a uma cor secundária legível (`--dim-text` #aab3a0, contraste 9,2:1 sobre #060807; WCAG AA pede 4,5:1). A lista de finais encontrados no título usa o mesmo. Visto em 1280×720 e 390×844.

## Solução dos 4 finais (passo a passo)
**1. O Maquinista** (falhar)
1. Arranjar a chave triangular: tirá-la da mão do Custódio no banco (V1–V2, 1 fósforo).
2. A partir da V2, entrar no comboio e abrir a porta da cabine com a chave triangular (1 fósforo).
3. Pegar na lanterna (1 fósforo) e não a largar: apitos aos 20, 40 e 60 s; ao terceiro, final 1. (Também acontece se a V6 acabar sem saíres.)

**2. A Troca**
1. Chave triangular (como no 1) e cabine aberta.
2. Na V3 a Inês entra no comboio; mantê-la viva (na V5 dar-lhe luz no apagão).
3. A partir da V3: pegar na lanterna (1 fósforo), ir ter com a Inês e escolher "Segura isto um segundo." (1 fósforo).
4. Esperar pelo terceiro apito com a lanterna na mão dela: final 2.

**3. Fora da Linha**
1. Na bilheteira, levar da gaveta o giz e a chave quadrada (1 fósforo cada).
2. Na V3, ficar no comboio até à paragem no túnel (a meio da viagem, luzes apagadas, almas a mexer: usar o isqueiro).
3. Usar a chave quadrada na alavanca de emergência da carruagem 2 (1 fósforo): as portas abrem-se para o túnel.
4. Sair por uma porta para o cascalho; no chão, "Desenhar o signo com o giz" (1 fósforo): um círculo e, lá dentro, uma estrela de cinco pontas.
5. Ficar dentro do signo até o comboio partir: final 3. Se a Inês estiver contigo e sair também, o texto final muda.

**4. Alvorada** (secreto; na V5 ou V6, na cabine, com exatamente 4 fósforos nessa volta)
1. Antes: cabine aberta numa volta anterior; a fotografia do cofre (cofre 1411: data no calendário da bilheteira, no rádio da cabine; 1 fósforo para abrir, 1 para levar a fotografia).
2. Saber os 6 nomes: na V5, com o isqueiro aceso perto de cada alma, ler o bilhete no colo (grátis, mas essa alma fica mais rápida no escuro).
3. Pistas para a ordem e a palavra: espelho do WC (fotografia no suporte do horário), página do caixote ("A luz vai à frente, não na mão." + gancho), ALVORADA no Morse do candeeiro 1 (ficar na estação na V2), no decalque a giz do mapa ou, muito ténue, no horário da V5.
4. Na cabine, por esta ordem: prender a fotografia no suporte do horário (1), "Pendurar a lanterna no gancho" (1), escrever ALVORADA no rolo de destino (1), "Puxar o apito três vezes" (1): final 4.
5. Se faltar alguma peça ao pendurar a lanterna: "A luz apaga-se. Volta a acender-se na tua mão." e a contagem dos apitos começa.

## Pós-fase 4
- Testados no browser os dois finais que só tinham teste de lógica: final 1 por tempo (lanterna na mão; apitos aos 20, 40 e 60 s reais; ao terceiro, "O Maquinista") e final 3 com a Inês (ela sai atrás do Nuno para o túnel, fica dentro do signo; aparece "Saímos dois. Às 23:59 ela ainda acorda a gritar.").
- Uma caixa de texto de cada vez: um acontecimento (ex.: "Uma rapariga entra a correr, sem fôlego.") esconde a dica do tutorial, que volta quando ele acaba; a dica "Clica no chão para andar" sai assim que o jogador anda.

## Correção urgente (28/29-11)
- O jogo publicado ficou em ecrã preto: quebras de linha reais dentro de strings em `src/data/texts.js` (finais 1–3). Corrigido num commit próprio e confirmado no site publicado (ecrã inicial e abertura, consola sem erros).
- `npm test` passa a incluir `tests/syntax.test.mjs`: `node --check` em todos os ficheiros de `src/` e verificação de que cada import relativo existe e exporta os nomes pedidos (os testes de lógica não importam o `main.js`). Testado com um ficheiro partido de propósito: falha.
- Antes de cada push: `npm test` e abrir o site publicado (script Playwright) para confirmar que arranca.
