# PROGRESSO — Último Comboio

Jogar: https://giuseppelomb.github.io/ultimo-comboio/ · Modo de teste: `?debug=1`
Fonte de verdade da história, estilo e mecânicas: **GUIAO.md** (manda sobre o enunciado original).
Testes da lógica: `node --test tests/logic.test.mjs`. Calibração de personagens: `tests/actors.html`.
Depois de pôr imagens em `assets/imagens/<id>.png`: `node tools/listar-imagens.mjs` (atualiza `existentes.json`; o jogo só pede as imagens listadas, as outras dão placeholder sem erros na consola).

## Estado
| Fase | Estado |
|---|---|
| 1 Prova de estilo | feita e aprovada |
| 1b Correções do GUIÃO §1 | feita e aprovada |
| 1c Correções pós-1b (retrato, abertura, áudio iOS) | feita |
| Montagens do IMAGENS.md (33 imagens CC0/PDM) | feita |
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

## Correções pós-1b (1c)
- **Retrato**: câmara rodada −28°, mais alta (60°) e mais afastada (até 12,5 m), a olhar 1,3 m à frente → a plataforma sobe em diagonal pelo ecrã acima do Nuno (fachada, banco, grafitos à vista); luz ambiente ×1,45 e menos vinheta; nevoeiro +8 m. Mistura contínua por proporção do ecrã (paisagem não muda). Joystick/WASD seguem a rotação.
- **Abertura**: placa de estrada "ERMIDA → APEADEIRO 1 km" no primeiro plano (tinta refletora), luar do lado da câmara; plano de frente afastado (8,6 m) e em contraluz (cara na sombra); grua baixa por trás com o Nuno no terço de baixo; letreiro ERMIDA da plataforma refletor e candeeiro 1 mais perto da entrada.
- **Áudio no iPhone**: comparados *oggmented* (MIT, mas parado desde 2022, descodifica Vorbis em WASM no fio principal — lento para 8 MB e mais código a carregar em todos os aparelhos) e cópias **.m4a (AAC)** geradas com ffmpeg (descodificação nativa do Safari). Escolhido **.m4a**: `tools/converter-audio.mjs` (ffmpeg via `ffmpeg-static`, só como ferramenta; os .ogg ficam). O motor escolhe com `canPlayType` e, se um .ogg falhar a descodificar, passa a .m4a. Testado: em Edge com `?audio=m4a` os 217 ficheiros descodificam, o loop `tema_fundo` mede 17,454 s (sem atraso do codificador, loops sem emenda). Emulação iPhone (WebKit do Playwright): o jogo corre sem erros e escolhe .m4a; esse WebKit para Windows não tem Web Audio, por isso **falta confirmar o som num iPhone real**. Lembrete iOS: o interruptor de silêncio do iPhone cala o Web Audio.
- `?audio=m4a` ou `?audio=ogg` força o formato (testes).

## Montagens do IMAGENS.md
- **33 imagens montadas** (1600×900 PNG, ~400 KB cada) + as 3 referências aprovadas copiadas para os ids `ret_abilio_jornais`, `img_cabine_vazia`, `ret_alma_maria`. Faltam só as 12 do Higgsfield (placeholder até chegarem).
- Fotografias só **CC0/PDM** do Openverse (API sem chave), nenhuma pessoa reconhecível (só mãos, vultos e silhuetas). Créditos em `assets/imagens/CREDITOS_IMAGENS.md`. Originais em `assets/imagens/_fontes/` (fora do git).
- Ferramentas (Node + `@napi-rs/canvas`, MIT, só para desenvolvimento: `npm install`):
  - `tools/openverse.mjs procurar "<termos>" <etiqueta>` / `obter <etiqueta> <n>`; `tools/folhas.mjs` faz folhas de contacto para escolher; escolhas em `tools/escolha.json`.
  - `tools/filtro_imagens.mjs`: pretos esmagados (ponto preto 12%, gama 1,15), níveis automáticos, paleta verde-azulada do jogo, só luzes fortes ficam âmbar, 6 níveis com Bayer 4×4, grão, vinheta, mediana 3 px.
  - `tools/montagens.mjs [ids]`: compõe cada imagem (texto com Special Elite, Permanent Marker, Nothing You Could Do e VT323 — Apache 2.0/OFL, em `fonts/`) e aplica o filtro; `tools/creditos-imagens.mjs` gera os créditos; `tools/listar-imagens.mjs` atualiza `existentes.json`.
- Quando chegarem `face_abilio_novo.png`, `face_nuno.png` e `vitimas_1983.png`: trocar as silhuetas em `img_fotografia_abilio`, `img_cartao_maquinista`, `img_tv_3` e `img_jornal_lista` (função `silhueta` em `tools/montagens.mjs`) e correr de novo.
- No jogo, as imagens reais já não levam a gradação outra vez (só 15 bits + Bayer); a proporção vem da própria imagem (as referências 16:9 aparecem inteiras).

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
- Som no iPhone: a confirmar num aparelho real (ver 1c).
- Fósforos e relógio do HUD ainda são fixos (4 e 23:59) até à fase 2; o comboio ainda não aparece (fase 3).
- Os objetos só se examinam (pegar e usar vêm na fase 2).
- A alma de teste continua na ponta nascente da plataforma (só para testar o escuro).
- Antivírus local (proxy AVG) corta o servidor local em browsers automáticos; as capturas usam rotas do Playwright.
