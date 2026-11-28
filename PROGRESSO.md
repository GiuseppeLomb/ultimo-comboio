# PROGRESSO — Último Comboio

Jogar: https://giuseppelomb.github.io/ultimo-comboio/ · Modo de teste: `?debug=1`
Fonte de verdade da história, estilo e mecânicas: **GUIAO.md** (manda sobre o enunciado original).
Testes da lógica: `node --test tests/logic.test.mjs`. Calibração de personagens: `tests/actors.html`.
Depois de pôr imagens em `assets/imagens/<id>.png`: `node tools/listar-imagens.mjs` (atualiza `existentes.json`; o jogo só pede as imagens listadas, as outras dão placeholder sem erros na consola).

## Estado
| Fase | Estado |
|---|---|
| 1 Prova de estilo | feita e aprovada |
| 1b Correções do GUIÃO §1 | **feita — à espera do OK** |
| 2 Motor (interação completa, inventário, caderno, fósforos, voltas, morte, gravação, pausa/definições, áudio todo) | por fazer |
| 3 Comboio | por fazer |
| 4 Conteúdo V1–V6 | por fazer |
| 5 Finais, título, créditos (incluir `assets/CREDITOS_AUDIO.md` no ecrã de créditos) | por fazer |
| 6 Polimento, telemóvel, desempenho, acessibilidade | por fazer |
| 7 Testes e versão final | por fazer |

## Feito na fase 1b
- **Personagens CC0 animadas** (Quaternius): Nuno (casaco cinzento, ganga), Abílio deitado no banco (pose de "Death", de costas, um braço de fora com a chave triangular, jornais por cima), alma de teste (fato, jornal amarrotado colado à cara, anda aos solavancos: a animação só avança a cada passo). Animações: Idle, Walk, Run, HitRecieve (susto), Death, Interact. Shader PS1 com skinning, normais suaves (Gouraud), texturas pintadas por código (tecido gasto com sujidade, pele com manchas, cabelo).
- **Câmara ~30% mais perto** (7,4 m; em retrato até 14 m).
- **Abertura no motor** (~24 s, sem controlo): plano lateral baixo, plano de frente a recuar, grua por trás com o nevoeiro a abrir e as luzes da estação a aparecer, passagem suave para a câmara de jogo à entrada da plataforma. Barras de cinema, legendas à máquina de escrever ("23:56." / "Perdeste o último autocarro." / "O último comboio sai da Ermida às 23:59."), cães ao longe, corrida e respiração. "Saltar" (botão, Esc, Enter, Espaço) depois da primeira vez. Morrer volta à abertura.
- **Linha férrea**: carris com perfil (patim, alma, boleto), juntas a cada 18 m com talas e 4 parafusos por lado, travessas de betão (com fixações) e de madeira (com placas) misturadas, banqueta de balastro com taludes e 900 pedras soltas, ferrugem escorrida, ervas, sinal mecânico (semáforo com escada e luz vermelha), marco quilométrico 48,3, caixa de agulha e alavanca de manobra. Bitola ibérica 1668 mm.
- **Interface**: botão "?" sempre visível (e tecla H/?) com os comandos (teclado ou toque); tutorial de 3 dicas na primeira vez, uma de cada vez, à máquina de escrever, cada uma fecha quando a ação é feita; HUD discreto: relógio 23:59 (dois pontos a piscar), VOLTA 1, 4 fósforos, barra de gás.
- **Clicáveis**: 14 objetos da estação (secção 7 do GUIÃO, versão V1) com caixa de clique, brilho leve ao aproximar (< 2,8 m) e mais forte com o cursor por cima, cursor próprio. Clicar leva o Nuno até ao objeto e abre a **camada de imagem**: imagem em ecrã inteiro com zoom lento e grão, texto à máquina de escrever (~40 car./s, sem som), clicar completa/fecha, **Ler mais** no jornal de 1983 e na TV. TV de tubo nova em cima da secretária.
- **Imagens**: `assets/imagens/<id>.png`; em falta → placeholder escuro com o id em letra pequena. O mesmo filtro (gradação verde-azulada, pretos esmagados, 15 bits + Bayer) passa pelo 3D (shader final) e pelas imagens (canvas 2D, mesma fórmula `GRADE_K`). "Gore reduzido" já pixeliza e escurece as imagens de choque (a opção no menu vem na fase 2).
- **Áudio** (substitui o `sound.js` provisório): `src/audio/engine.js` (barramentos música 60% / ambiente 70% / efeitos 100%, DynamicsCompressor no fim, reverb por zona com respostas geradas — aberto, interior, carruagem, WC, túnel —, PannerNode HRTF, passa-baixo a 800 Hz atrás das paredes da bilheteira, variações _01/_02 ao acaso sem repetir seguido com ±4% de tom e ±10% de volume) e `src/audio/music.js` (etapas do `musica.json`: fundo alinhado à grelha de compassos, camada variável gerada ao vivo com células por acorde, silêncios, humanização ±7 ms, velocidade 0,85±0,1, fade-out 0,35 s, troca no início de compasso com crossfade de 2 compassos; voltas 3–4 sobe de grau; drone + clarinete solto; choque baixa a música para 20% durante 6 s). Ligado já: abertura, estação V1–V2 (tema + piano), vento, zumbido posicional dos 4 candeeiros e falhas, tique do relógio, cães ao acaso, passos por superfície (betão/terra), isqueiro (acender + chama), sussurros e corações por distância da alma, `alma_aproxima`, susto, morte.
- 0 erros na consola (Edge/Chromium, 1280×720 e 390×844 com toque). 11 testes de lógica a passar.

## Decisões
- **Personagens: Quaternius** (pacote "Ultimate Animated Characters", 2022, via Poly Pizza, cada página diz "Public Domain (CC0)"). Comparação: *KayKit* (CC0, mas cabeçudos de fantasia, tom errado); *Kenney Animated Characters* (CC0, peles UV fáceis de pintar, mas só idle/salto/corrida, sem andar, e só FBX). Quaternius: adultos com proporções normais, mesmo esqueleto (62 ossos) e 24 animações partilhadas entre todos os modelos (homem de fato, mulher, rapaz de capuz, aventureiro) → servem para Nuno, Abílio, as 6 almas e a Inês. Reduzidos de 13–20 mil para ~1 000 vértices com glTF-Transform + meshoptimizer (MIT), animações só no `base_anim.glb`. Licença registada em `assets/modelos/LICENCA.md` e no README.
- `GLTFLoader` e `SkeletonUtils` do three.js (MIT) em `vendor/three/addons/`.
- Nomes dos ossos ficam sem pontos (o GLTFLoader limpa "Wrist.R" → "WristR").
- Imagens só são pedidas se estiverem em `existentes.json` (evita 404 na consola).
- O som segue o LEIA-ME à letra; nada em `assets/audio` foi alterado.

## Falta (próximas fases)
- Fase 2: pegar/usar/combinar, fósforos a gastar (4 por volta, sons `fosforo_riscar`/`fosforo_falha`), inventário RE, caderno, voltas e relógio a andar, gravação, pausa e definições (volume, gore reduzido, tamanho do texto, reduzir movimento), resto do áudio.
- Fase 3: comboio, chegada/portas/partida/viagem/túnel.
- Fase 4: conteúdo V1–V6, almas (6, com retratos), Inês, telejornais 2 e 3, decisões morais, choques.
- Fase 5: finais, título, créditos com `CREDITOS_AUDIO.md`.

## Bugs / limitações conhecidas
- O áudio entregue é só OGG: o Safari em iPhones antigos pode não o tocar (a confirmar num iPhone).
- Fósforos e relógio do HUD ainda são fixos (4 e 23:59) até à fase 2; o comboio ainda não aparece (fase 3).
- Os objetos só se examinam (pegar e usar vêm na fase 2).
- A alma de teste continua na ponta nascente da plataforma (só para testar o escuro).
- Antivírus local (proxy AVG) corta o servidor local em browsers automáticos; as capturas usam rotas do Playwright.
