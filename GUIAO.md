# GUIÃO — Último Comboio

Este ficheiro é a fonte de verdade do jogo. Substitui as secções de história e de estilo do enunciado original onde houver diferença. O som está pronto em `assets/` (ver `assets/LEIA-ME.md`, `assets/audio/musica/musica.json`, `assets/audio/sfx/sfx.json`).

## 0. Visão
Terror sobrenatural curto (20–40 min) e muito polido. Duas camadas:
- **Mundo**: 3D low-poly visto de cima, aspeto PS1 (já feito na fase 1). Serve para andar, explorar e fugir.
- **Interações**: imagens fortes em ecrã inteiro (fotografia real com filtro macabro), texto curto e brutal que aparece letra a letra, e a música sempre por baixo. É aqui que o jogo assusta.
O mesmo filtro de cor (verde-azulado, pretos esmagados, grão, dithering) passa por cima do 3D e das imagens, para parecer tudo a mesma coisa.

## 1. Correções à fase 1 (pedidas pelo Giuseppe)
1. **Personagens**: deixam de ser bonecos quadrados. Usar modelos humanos low-poly animados com licença CC0 (comparar Quaternius, KayKit e Kenney; confirmar a licença de cada pacote antes de usar). Texturas de baixa resolução pintadas com detalhe (cara, roupa, sujidade) e o shader PS1 por cima. Animações: andar, correr, parado, assustado.
2. **Câmara** mais perto (~30% mais zoom que agora), também em retrato.
3. **Abertura em vídeo dentro do motor**: cena de 20–30 s, sem controlo, câmara de cinema a seguir o Nuno a correr pela estrada de terra à noite, cães ao longe, luzes da estação a aparecer no nevoeiro. Saltável depois da primeira vez. O jogo começa à entrada da plataforma.
4. **Linha férrea muito melhor**: carris com perfil, juntas e parafusos, travessas de betão e de madeira misturadas, balastro com volume, ferrugem, ervas entre travessas, sinal mecânico, poste de quilómetro, caixa de agulha. Bitola ibérica.
5. **Interface**: botão "?" sempre visível com os comandos; tutorial curto na primeira volta (3 dicas, uma de cada vez, com o texto à máquina de escrever); HUD discreto com relógio, fósforos, gás e número da volta.
6. **O comboio aparece e o tempo passa** (voltas, secção 5).
7. Tudo o que é clicável tem de o ser mesmo: brilho leve ao aproximar, cursor diferente, e cada objeto abre a sua imagem e o seu texto.

## 2. Imagens das interações
- Clicar num objeto ou pessoa abre a imagem em ecrã inteiro (com um ligeiro zoom lento), o texto curto por baixo e, quando existir, o botão **Ler mais**.
- Ficheiros em `assets/imagens/<id>.png`. Enquanto uma imagem não existir, mostrar um ecrã escuro com o mesmo filtro e o id em letra pequena (placeholder). As imagens vão ser geradas e postas lá mais tarde, com estes ids exatos (lista na secção 9).
- Retratos: cada personagem tem caras próprias, naturais e macabras, de frente e imóveis. A imobilidade é o que assusta.
- Imagens de choque: entram com `assets/audio/musica/unicos/choque.ogg` + `assets/audio/sfx/sobrenatural/impacto_imagem_choque.ogg`, sem fade (corte seco), e ficam no ecrã pelo menos 2 s antes de se poder fechar. Respeitar "Gore reduzido" nas definições (pixeliza e escurece).

## 3. Texto
- **Todas as falas e textos aparecem como uma máquina de escrever**: letra a letra, fluido (~40 caracteres/s), **sem som**. Clicar completa a frase; clicar de novo avança.
- Caixa preta, letra branca (fonte VT323), margem generosa.
- **Curto e forte primeiro** (1–2 linhas). O texto longo fica em **Ler mais**, para quem quer a lore.
- Tom: seco, frases curtas, sem explicar demais. PT-PT (AO90).
- Sem vozes.

## 4. História
Novembro de 1998, quase meia-noite. O Nuno, 24 anos, perdeu o último autocarro e corre pela estrada de terra até ao Apeadeiro de Santa Luzia para apanhar o Regional 4413 das 23:59. Quando chega, o comboio ainda não chegou e não está ninguém, só um sem-abrigo deitado num banco, coberto de jornais. O comboio chega. O Nuno entra. A viagem demora mais do que devia. Chega a Santa Luzia. Outra vez.

Verdade (só as pistas a revelam):
- A 14 de novembro de 1983 o Regional 4413 descarrilou na Curva da Senhora. Morreram 6 passageiros. O maquinista, Custódio Queirós, sobreviveu.
- Desde essa noite o comboio volta todas as noites com os 6 mortos e o Custódio a conduzir. A lanterna do maquinista nunca se apaga: quem a segura conduz o comboio das almas e não pode parar até alguém lha tirar (versão ferroviária da Procissão das Almas do folclore do norte).
- Em 1997 o Custódio largou a lanterna e saltou em Santa Luzia. As almas tiraram-lhe o rosto. Morreu no banco, debaixo de jornais. Ninguém o reconheceu.
- O apeadeiro está fechado desde 1983. De noite parece aberto.
- Sem maquinista, o comboio dá voltas sem fim a Santa Luzia, à espera de quem pegue na lanterna. O Nuno é o primeiro vivo a entrar.

## 5. O loop
- **Volta**: o comboio chega a Santa Luzia, espera 45 s de portas abertas, parte, viaja ~3 min no nevoeiro e volta a chegar a Santa Luzia. Podes passar a volta no comboio ou ficar na estação (o comboio parte sem ti e regressa). Nunca pára noutro sítio.
- **Máximo 6 voltas** por tentativa. No fim da V6, se não saíste: final "O Maquinista".
- **Morrer** (uma alma tocar-te) ou recomeçar: volta-se à abertura (saltável), V1. Fica o caderno e os finais; tudo o resto volta ao início.
- **Fósforos = decisões.** Cada volta começa com uma caixa de **4 fósforos**. Cada ação forte gasta um: pegar num objeto, abrir, usar um objeto noutro, ou escolher uma opção marcada com um fósforo num diálogo. Examinar e Ler mais não gastam. Sem fósforos, o Nuno só consegue andar, examinar e fugir até à volta seguinte ("As mãos já não me obedecem."). Os fósforos aparecem no HUD.
- **Isqueiro**: luz. ~90 s de gás por volta. As almas param dentro da luz do isqueiro e dos candeeiros.
- **Almas** (a partir da V3): só se mexem no escuro, aos solavancos. Toque = morte: imagem `img_morte`, som `sobrenatural/toque_da_alma_morte.ogg`, reinício.
- **Lanterna** (cabine, a partir da V2): pegar nela começa a contagem, com apitos aos 20, 40 e 60 s. Se ainda a tiveres na mão ao terceiro apito: final "O Maquinista". Pousá-la no suporte pára a contagem.

## 6. O que muda em cada volta
- **V1**: estação limpa e calma. Sem-abrigo deitado, jornais por cima, a mão de fora a agarrar uma chave. Comboio vazio, luzes estáveis. Porta da cabine trancada. TV da bilheteira: telejornal 1.
- **V2**: o sem-abrigo está sentado, cabeça caída. No comboio: jornais nos bancos, luzes a falhar, passos na carruagem 3 sem ninguém, marca de mão com sangue na porta da cabine. Pela janelinha da cabine: lugar vazio, manípulo a mexer sozinho. Se ficares na estação, o candeeiro 1 pisca "ALVORADA" em Morse, em ciclo.
- **V3**: 6 almas sentadas, rostos tapados por jornais. Entra uma viva: Inês, 20 anos, também perdeu o autocarro. A meio da viagem o comboio pára 60 s num túnel com as luzes apagadas. Na estação, o telefone toca: "Não pegues na luz." TV: telejornal 2.
- **V4**: estação a apodrecer (ferrugem, letreiro com letras caídas, água no chão). O sem-abrigo de pé na beira da plataforma, de costas. Iluminado de perto e examinado, vira-se: **imagem de choque `ret_custodio_rosto`**. No casaco: cartão de maquinista. No comboio: sangue, bancos rasgados, almas de pé. No espelho do WC: "Quem recusa perde o rosto."
- **V5**: o comboio mistura-se com o acidente de 1983 (metal dobrado, vidros partidos, carruagem inclinada). As almas voltam aos lugares; com luz, os bilhetes no colo ficam legíveis. As luzes falham durante 20 s: se a Inês estiver contigo e não lhe deres luz (isqueiro ao pé dela ou um fósforo), as almas levam-na: **imagem de choque `img_ines_levada`**. Intercomunicador: "Próxima paragem: Santa Luzia. Próxima paragem: Santa Luzia." TV: telejornal 3.
- **V6**: os apitos começam sozinhos. A lanterna brilha na cabine. As almas fecham o caminho para trás. Intercomunicador: "Próxima paragem: tu."

## 7. Objetos (todos têm imagem e pista)
Formato: **id da imagem** — texto curto. *Ler mais* quando existe. (pista / uso)

**Estação**
1. `ret_custodio_jornais` (V1) — "Dorme. Cheira a ferro." Na mão, uma chave triangular. (pegar a chave custa 1 fósforo; é roubar a um morto). V2 `ret_custodio_sentado` — "Não respira. Não tem de respirar." V4 ver secção 6. V4–V6: cartão no casaco `img_cartao_maquinista`.
2. `img_jornal_1983` — "DESCARRILAMENTO EM SANTA LUZIA: SEIS MORTOS." *Ler mais*: "15 de novembro de 1983. O Regional 4413 saiu de Santa Luzia às 23:59 com seis passageiros. Na Curva da Senhora saiu da linha a mais de 90 km/h, numa curva limitada a 40. Morreram Maria do Céu Lopes, 61 anos, costureira; Joaquim Ventura, 45, e a filha Rita, 17; o padre Armindo Sá, 70; Fernando Gil, 33, soldado de licença; Laura Pinto, 28, professora. O maquinista, Custódio Queirós, foi encontrado ileso na cabine, com a lanterna de serviço acesa na mão. Não soube explicar porque não travou." (data 14-11-1983 → cofre)
3. `img_banco_sinal_saimao` — "Uma estrela dentro de um círculo, riscada à faca. E duas letras: C.Q." (forma do sinal-saimão)
4. `img_grafito_signo` — "Dentro do signo ninguém te toca."
5. `img_grafito_cara` — "Não olhes para a cara de quem dorme."
6. `img_relogio_2359` — "23:59. Não é tarde. É sempre agora." (V4: anda para trás)
7. `img_horario` — "Regional 4413 · 23:59 · Destino: ________" (V5: vê-se, muito ténue, ALVORADA)
8. Candeeiro 1 (V2, só na estação): Morse "ALVORADA". O caderno guarda os pontos e traços, nunca a palavra.
9. `img_pagina_caixote` — "Uma página arrancada: 'A luz vai à frente, não na mão.'"
10. `img_poca_reflexo` — "No reflexo, a cabine do comboio está vazia."
11. Bilheteira, gaveta `img_gaveta` — giz e chave quadrada (pegar custa 1 fósforo cada).
12. `img_calendario_1983` — "Novembro de 1983. O dia 14 está riscado a vermelho, com força."
13. Cofre `img_cofre` — riscado na porta: "Ela abre com o dia em que eu morri." Código 1411 (input real). Dentro: livro de serviço `img_livro_servico` e fotografia `img_fotografia_custodio`.
14. Telefone `img_telefone` (toca na V3): "Não pegues na luz."
15. TV `img_tv_1`/`img_tv_2`/`img_tv_3` (ver secção 8).
16. Estrada: nevoeiro, "Não há caminho para trás." (volta ao banco)

**Comboio**
17. Carruagem 3, jornal num banco (V2) `img_jornal_lista` — "Seis nomes. Seis lugares."
18. Janela — "A mesma árvore. Outra vez a mesma árvore."
19. Intercomunicador — frases da secção 6.
20. Carruagem 2, WC `img_espelho_wc` — atrás do espelho, página: "Um maquinista sem rosto não sai da linha." e o desenho de uma fotografia presa no suporte do horário da cabine. V4: "Quem recusa perde o rosto."
21. Alavanca de emergência (chave quadrada) — fora do túnel: "Não pára. Nunca pára." No túnel da V3: abre as portas.
22. Mala esquecida `img_mala` — fósforos (+2 nesta volta).
23. Mapa da linha `img_mapa_linha` — "Santa Luzia — ▒▒▒▒▒▒▒▒ — Curva da Senhora — Vila Fria". Usar o giz (decalque) → `img_mapa_decalque`: ALVORADA.
24. Lugar 13 — "Alguém se sentou aqui e não se levantou."
25. Porta da cabine — chave triangular.

**Cabine**
26. `img_cabine_vazia` — "Ninguém conduz. O manípulo mexe-se sozinho."
27. Lanterna `img_lanterna` (secção 5).
28. Gancho do farol `img_gancho_farol` — "Um gancho. Para pendurar alguma coisa à frente."
29. Rolo de destino `img_rolo_destino` — o jogador escreve uma palavra de 8 letras.
30. Apito.
31. Rádio — uma voz em texto: "um... quatro... um... um..." (segunda fonte do código 1411)
32. Vidro riscado — "Três apitos não são para ti."
33. Suporte do horário — pode receber a fotografia.

**Livro de serviço** (Ler mais, páginas):
"14-11-83. A curva. Seis. Eu fiquei." / "A lanterna não se apaga. Quem a segura conduz." / "Todas as noites às 23:59 eles sobem. Não pagam bilhete. Já pagaram." / "Três apitos chamam quem vai ficar." / "O fim da linha é quando o sol nasce." / [falta uma página — objeto 9] / [falta uma página — objeto 20] / "Perdoem-me. Não aguento mais conduzir."

**Fotografia** `img_fotografia_custodio` — "O Custódio, novo, de farda, a sorrir." *Ler mais*: "Atrás, a lápis: 'Para a Irene, que me espera sempre.'"

**Cartão** `img_cartao_maquinista` — "Custódio Queirós. Maquinista de 1.ª. Escala: Regional 4413."

**Almas** (V3+; bilhetes legíveis só na V5 e só com luz; ler é grátis mas é perigoso). Retrato de cada uma com o jornal colado à cara:
- `ret_alma_maria` — Maria do Céu Lopes, lugar 4. "Ia ver o neto nascer."
- `ret_alma_joaquim` — Joaquim Ventura, lugar 9. "Comprou dois bilhetes. Ela não queria ir."
- `ret_alma_rita` — Rita Ventura, lugar 10. "Dezassete anos. Uma cassete no bolso."
- `ret_alma_padre` — Padre Armindo Sá, lugar 13. "Ia dar a extrema-unção a alguém em Vila Fria. Chegou tarde a tudo."
- `ret_alma_fernando` — Fernando Gil, lugar 15. "Tinha três dias de licença."
- `ret_alma_laura` — Laura Pinto, lugar 21. "Corrigia testes no comboio. A caneta ainda está na mão."

**Inês** (V3+) `ret_ines` / `ret_ines_medo`. Falas:
- "Também perdeste o autocarro? ... Este comboio cheira a hospital."
- "Quem são estas pessoas? Porque é que têm jornais na cara?"
- (V5, no escuro) "Não me deixes aqui. Por favor."
- Aceita segurar coisas se lhe pedires: "Segura isto um segundo." (gasta 1 fósforo)

## 8. Lore na TV (bilheteira; ligar/desligar com som de TV de tubo)
- **Telejornal 1** (V1–V2), `img_tv_1` — "Descarrilamento na Curva da Senhora. Seis mortos. O maquinista sobreviveu." *Ler mais*: "A composição saiu da linha numa curva limitada a 40 km/h. O maquinista, Custódio Queirós, 41 anos, não soube explicar porque não travou. A companhia ferroviária abriu um inquérito. O apeadeiro de Santa Luzia vai ser encerrado."
- **Telejornal 2** (V3–V4), `img_tv_2` — "Encontrado morto no apeadeiro de Santa Luzia um homem sem identificação." *Ler mais*: "3 de março de 1997. O corpo estava num banco da plataforma, coberto de jornais. O rosto estava irreconhecível. O apeadeiro está fechado desde 1983. Moradores dizem ouvir um comboio todas as noites às 23:59, numa linha onde não passa nenhum depois das dez."
- **Telejornal 3** (V5–V6), `img_tv_3` — estática, depois: "Procura-se Nuno Ferreira, 24 anos. Visto pela última vez a correr na estrada de Santa Luzia." *Ler mais*: "29 de novembro de 1998. Os pais pedem a quem o tenha visto que contacte as autoridades. Levava um casaco cinzento e um isqueiro prateado."

## 9. Decisões morais (pequenas, mas pesam)
- **Roubar a chave ao morto** (V1): precisas dela. Na V4, quando o Custódio se vira, o texto muda: "Eu sei o que me tiraste."
- **Tapar a cara do Custódio com o jornal** (V4, depois do choque, custa 1 fósforo): na volta seguinte começas com 5 fósforos. Texto: "Alguém te agradece."
- **Ler os bilhetes das almas** (V5): cada alma cujo bilhete leste passa a mexer-se mais depressa no escuro.
- **Salvar ou abandonar a Inês** (V5): dar-lhe luz custa um fósforo ou gás. Se ela morrer, "A Troca" deixa de ser possível nessa tentativa.
- **Usar a Inês** ("Segura isto um segundo"): é o final "A Troca".
- **Levar a Inês para o túnel** (V3, se estiver viva): no final "Fora da Linha" saem os dois. Texto final muda: "Saímos dois. Às 23:59 ela ainda acorda a gritar."

## 10. Os 4 finais
Metas de descoberta por dificuldade: três para 20–40% dos jogadores, o secreto para 1–4%.
1. **"O Maquinista"** (~35%, falhar): lanterna na mão ao terceiro apito, ou fim da V6. Imagem `img_final_maquinista`: estás na cabine, um jornal cola-se-te à cara; pelo vidro vês um rapaz a correr pela estrada para apanhar o último comboio. "Alguém tem de conduzir o último comboio."
2. **"A Troca"** (~30%): a partir da V3, com a lanterna na mão, falar com a Inês: "Segura isto um segundo." Ela pega. Ao terceiro apito o comboio pára em Vila Fria, de dia. Sais. Imagem `img_final_troca`: a Inês na cabine, com a lanterna, o jornal a colar-se-lhe à cara. "Alguém tinha de conduzir."
3. **"Fora da Linha"** (~25%): na paragem do túnel (V3), chave quadrada na alavanca de emergência, sair para o túnel, usar o giz no chão e desenhar o sinal-saimão (minijogo: traçar com o rato ou o dedo o círculo e a estrela de cinco pontas; validação tolerante) e ficar lá dentro. As almas rodeiam-te sem entrar. O comboio parte. Andas pelo túnel até amanhecer. Imagem `img_final_fora`. Um trabalhador da linha: "Santa Luzia? Esse apeadeiro fechou em 1983." "Todas as noites, às 23:59, ouço um apito." Sem o sinal, as almas apanham-te.
4. **"Alvorada"** (secreto, ~1–4%): na cabine, na V5 ou V6, por esta ordem: saber os 6 nomes (bilhetes lidos), ter a fotografia; prender a fotografia no suporte do horário; pendurar a lanterna no gancho do farol em vez de a segurar; escrever ALVORADA no rolo; puxar o apito três vezes. São exatamente 4 fósforos: quem os gastou antes nessa volta falha. Se faltar alguma peça ao pendurar a lanterna: "A luz apaga-se. Volta a acender-se na tua mão." e a contagem continua. Imagens `img_final_alvorada_1` (almas sem jornal, com rosto) e `img_final_alvorada_2` (amanhecer em Santa Luzia, banco vazio). O Custódio, com rosto: "Obrigado. Sai na próxima." Último texto: "Às 23:59, nenhum comboio voltou a parar em Santa Luzia."
Para manter as metas: o secreto nunca aparece nas pistas de ajuda; as peças estão em voltas diferentes e em sítios com risco. Os outros três têm pelo menos duas fontes de pista. Música dos finais: `final_alvorada.ogg` para o 4, `final_desfazer.ogg` para os outros.

## 11. Lista de imagens (ids)
Retratos: `ret_custodio_jornais`, `ret_custodio_sentado`, `ret_custodio_rosto` (choque), `ret_ines`, `ret_ines_medo`, `ret_alma_maria`, `ret_alma_joaquim`, `ret_alma_rita`, `ret_alma_padre`, `ret_alma_fernando`, `ret_alma_laura`.
Objetos e cenas: `img_jornal_1983`, `img_jornal_lista`, `img_banco_sinal_saimao`, `img_grafito_signo`, `img_grafito_cara`, `img_relogio_2359`, `img_horario`, `img_pagina_caixote`, `img_poca_reflexo`, `img_gaveta`, `img_calendario_1983`, `img_cofre`, `img_livro_servico`, `img_fotografia_custodio`, `img_cartao_maquinista`, `img_telefone`, `img_tv_1`, `img_tv_2`, `img_tv_3`, `img_espelho_wc`, `img_mala`, `img_mapa_linha`, `img_mapa_decalque`, `img_cabine_vazia`, `img_lanterna`, `img_gancho_farol`, `img_rolo_destino`, `img_tunel_portas`, `img_sinal_giz`.
Choque e morte: `img_ines_levada`, `img_morte`.
Finais: `img_final_maquinista`, `img_final_troca`, `img_final_fora`, `img_final_alvorada_1`, `img_final_alvorada_2`.
Título: `img_titulo`.
Formato: PNG 16:9 (cenas) ou 4:5 (retratos), postas em `assets/imagens/`. Referências de estilo aprovadas em `assets/imagens/referencias.json`.

## 12. Som (já pronto)
Seguir `assets/LEIA-ME.md` e os dois JSON. Ligações principais:
- Etapas da música: abertura → `abertura`; estação V1–V2 → tema + piano; comboio em viagem → `comboio_rodas` + clarinete; V3–V4 → `voltas_3_4_grau_1..4` + guitarra; V5–V6 e túnel → drone + clarinete solto; menu → tema + guitarra portuguesa.
- Comboio: `chegada_e_paragem`, `portas_abrir_*`, `portas_fechar_*`, `partida`, `interior_em_andamento_loop` (dentro), `rangido_metal_*`, `porta_entre_carruagens_bate`, `travagem_interior` (túnel), `apito_longe`/`apito_perto` (lanterna e final secreto), `passa_sem_parar` (vista da estação quando ficas).
- Ambiente: `vento_loop` (sempre fora), `candeeiro_zumbido_loop` (perto dos candeeiros, posicional), `candeeiro_falha_*` (quando piscam), `relogio_estacao_tique_loop` (perto do relógio), `caes_ao_longe_*` (abertura e estação, ao acaso a cada 20–60 s), `tunel_gotas_loop` (túnel), `trovao_longe_*` (V4–V6, raro).
- Passos por superfície; isqueiro (`isqueiro_acender_*` + `isqueiro_chama_loop`); fósforos (`fosforo_riscar_*` a cada decisão gasta; `fosforo_falha_01` ao tentar sem fósforos).
- Almas: `sussurros_almas_loop` + corações por distância; `alma_aproxima` quando uma avança perto.
- Choques: `impacto_imagem_choque` + música `choque`; V4 `susto_rosto_custodio`; morte `toque_da_alma_morte`.
