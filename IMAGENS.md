# IMAGENS — o que vem de bancos livres e como se monta

Complemento do `GUIAO.md` (secção 11). Das 48 imagens, 3 já existem (referências aprovadas), **33 montam-se com fotografias livres** (este ficheiro) e **12 vêm do Higgsfield** (pessoas com caras inventadas, geradas à parte e postas em `assets/imagens/`).

## Regras
- **Só licenças CC0 ou domínio público (PDM).** Procurar na API do Openverse, sem chave: `GET https://api.openverse.org/v1/images/?q=<termos>&license=cc0,pdm&page_size=20`. Alternativa: Wikimedia Commons, só ficheiros CC0 ou domínio público.
- **Nunca usar fotografias de pessoas reconhecíveis.** Mãos, silhuetas e vultos ao longe servem.
- Preferir originais com 1600 px ou mais de largura. Guardar os originais em `assets/imagens/_fontes/` (com `.gitignore` se forem pesados) e registar cada um em `assets/imagens/CREDITOS_IMAGENS.md`: id do jogo, título, autor, URL da página, licença.
- Resultado final: PNG em `assets/imagens/<id>.png`, 1600×900 (16:9) ou 1080×1350 (4:5).
- **Filtro igual ao do jogo e às 3 referências** (`ref_*.png`, descarregar os links de `assets/imagens/referencias.json`):
  1. luminância com pretos esmagados (ponto preto ~12%, gama ~1.15);
  2. mapear a luminância para a paleta verde-azulada do shader do jogo (do quase preto ao verde-água claro);
  3. manter uma única luz quente: píxeis laranja ou âmbar saturados ficam âmbar;
  4. posterizar (~6 níveis), dithering Bayer 4×4, grão de película, vinheta leve, mediana 3 px para o ar de pintura.
  Fazer o filtro como script reutilizável (`tools/filtro_imagens.*`) e comparar sempre lado a lado com as referências.
- **Texto dentro das imagens:** escrito pelo script, com fontes livres (OFL ou Apache) alojadas no repo: máquina de escrever para documentos, marcador ou carvão para grafitos, letra manual para páginas. Registar as fontes nos créditos.

## As 33 montagens (id — procurar — montar)
**Estação e bilheteira**
- `img_jornal_1983` — "old newspaper texture", "train wreck 1900s" (foto histórica de domínio público) — primeira página amarelada com o título "DESCARRILAMENTO EM SANTA LUZIA: SEIS MORTOS", data "15 de novembro de 1983", a foto do acidente em meio-tom.
- `img_banco_sinal_saimao` — "weathered wooden bench planks close up" — riscar por cima, à faca, uma estrela de cinco pontas num círculo e "C.Q.".
- `img_grafito_signo` — "old plaster wall night", "damp wall texture" — "DENTRO DO SIGNO NINGUÉM TE TOCA" a carvão e uma estrela tosca.
- `img_grafito_cara` — mesma parede — "NÃO OLHES PARA A CARA DE QUEM DORME" riscado e uma cara sem olhos, nariz nem boca.
- `img_relogio_2359` — "railway station clock", "vintage wall clock" — redesenhar os ponteiros nas 23:59, vidro rachado.
- `img_horario` — "old paper poster texture", "scratched plexiglass" — cartaz "Regional 4413 · 23:59 · Destino: ______", bolor nos cantos.
- `img_pagina_caixote` — "rusty trash bin", "crumpled paper" — folha pautada com "A luz vai à frente, não na mão." em letra manual.
- `img_poca_reflexo` — "puddle reflection night train", "rain puddle lights" — reflexo de janelas acesas; escurecer a zona da cabine.
- `img_gaveta` — "open wooden drawer old office" — juntar giz, chave quadrada ("square key", "railway carriage key"), bilhetes velhos.
- `img_calendario_1983` — "old wall calendar", "paper texture" — calendário de novembro de 1983 desenhado, dia 14 riscado a vermelho até rasgar.
- `img_cofre` — "vintage safe", "old iron safe" — rodas de números e "ELA ABRE COM O DIA EM QUE EU MORRI" riscado na porta.
- `img_livro_servico` — "old ledger handwritten", "logbook open" — última página "Perdoem-me. Não aguento mais conduzir.", dois tocos de páginas arrancadas.
- `img_fotografia_custodio` — "old photo paper texture", "steam locomotive" ou "diesel locomotive 1970s" — fotografia dos anos 70 com o retrato `face_custodio_novo.png` (Higgsfield) à frente da locomotiva.
- `img_cartao_maquinista` — "worn id card texture", "laminated card" — cartão "Custódio Queirós · Maquinista de 1.ª · Escala: Regional 4413" com `face_custodio_novo.png`.
- `img_telefone` — "black rotary telephone" — desfoque de movimento no auscultador (a tocar), pó.
- `img_tv_1` — "crt television old" + a foto de acidente do jornal — no ecrã, com linhas de varrimento e o rótulo "DESCARRILAMENTO EM SANTA LUZIA".
- `img_tv_2` — mesma TV + "empty train platform bench day", "police tape" — rótulo "HOMEM ENCONTRADO MORTO EM SANTA LUZIA".
- `img_tv_3` — mesma TV + estática + `face_nuno.png` (Higgsfield) como fotografia de desaparecido — rótulo "DESAPARECIDO: NUNO FERREIRA, 24 ANOS".

**Comboio, túnel e cabine**
- `img_jornal_lista` — "old newspaper page" + `vitimas_1983.png` (Higgsfield, 6 fotografias tipo passe) — 6 retratos com os nomes por baixo (GUIAO secção 7).
- `img_espelho_wc` — "train toilet mirror", "fogged mirror" — "QUEM RECUSA PERDE O ROSTO" escrito no vapor; o reflexo é só uma mancha.
- `img_mala` — "vintage brown suitcase open" + "matchbox" — caixas de fósforos entre roupa.
- `img_mapa_linha` — "metal plaque texture", "train interior wall" — placa "Santa Luzia — ▒▒▒ — Curva da Senhora — Vila Fria" com um nome raspado.
- `img_mapa_decalque` — "paper texture" + giz — decalque com "ALVORADA" em letras de giz.
- `img_lanterna` — "railway lantern", "oil lantern lit" — tiras de jornal coladas e dedadas de sangue no vidro.
- `img_gancho_farol` — "locomotive front fog", "railway track fog night" — gancho de ferro à frente, carris a sumir.
- `img_rolo_destino` — "train destination sign", "destination blind" — 8 casas em branco.
- `img_tunel_portas` — "train door open dark", "railway tunnel" — vultos negros ao fundo, sem caras visíveis.
- `img_sinal_giz` — "railway ballast sleepers top view" — estrela num círculo a giz; botas e pés descalços em silhueta (vultos, não pessoas reconhecíveis).

**Morte, finais e título**
- `img_morte` — "newspaper texture wet", "hands dark" (sem caras) — tiras de jornal a colar-se às mãos e um jornal a tapar a imagem com a forma de uma cara por trás.
- `img_final_maquinista` — "train cab window night" + "oil lantern" + silhueta a correr ao longe — mãos com a lanterna em primeiro plano.
- `img_final_fora` — "railway tunnel exit dawn fog" + silhueta de trabalhador de colete ao longe.
- `img_final_alvorada_2` — "railway platform dawn fog", "empty bench" + a lanterna apagada — sol a romper.
- `img_titulo` — "train headlights fog night", "small railway station night" — sem título escrito.

## As 12 do Higgsfield (não montar; ficam com placeholder até chegarem)
`ret_custodio_sentado`, `ret_custodio_rosto`, `ret_ines`, `ret_ines_medo`, `ret_alma_joaquim`, `ret_alma_rita`, `ret_alma_padre`, `ret_alma_fernando`, `ret_alma_laura`, `img_ines_levada`, `img_final_troca`, `img_final_alvorada_1`.
Mais 3 ficheiros de apoio para as montagens: `face_custodio_novo.png`, `face_nuno.png`, `vitimas_1983.png`. Enquanto não existirem, as montagens que precisam deles usam um rosto em silhueta e são refeitas quando chegarem.
