# PROGRESSO — Último Comboio

Jogar: https://giuseppelomb.github.io/ultimo-comboio/ · Modo de teste: `?debug=1`
Testes da lógica: `node --test tests/logic.test.mjs` (Node 18+; sem dependências).

## Estado
| Fase | Estado |
|---|---|
| 1 Prova de estilo | **Feita — à espera do OK** |
| 2 Motor | por fazer |
| 3 Comboio | por fazer |
| 4 Conteúdo V1–V6 | por fazer |
| 5 Finais e ecrãs | por fazer |
| 6 Som e polimento | por fazer |
| 7 Testes e versão final | por fazer |

## Decisões técnicas (fase 1)
- **Three.js 0.187 (não Babylon.js).** Um ES module (≈2,1 MB, ≈450 KB com gzip no Pages) que corre com importmap sem build; controlo direto de shaders e render targets. Babylon é mais pesado e o build ESM são centenas de ficheiros.
- **Shader próprio (não RetroPassNode nem three-retropass).** RetroPassNode é TSL/WebGPURenderer (outra API, bundle maior); three-retropass é só pós-processamento (resolução + paleta) e não faz salto de vértices nem texturas afins. O nosso `ShaderMaterial` faz tudo em WebGL2: luz Gouraud por vértice (até 8 luzes pontuais), salto de vértices em grelha de 2 px, UV afins (truque `uv*w / w`), nevoeiro por vértice, transparência "screen-door" Bayer. Passo final: cor de 15 bits com dithering Bayer 4×4, vinheta e grão leve.
- **Resolução interna ~400×225 (90 000 px)** com escala inteira em píxeis do dispositivo → píxeis sempre quadrados; o canvas é ampliado com `image-rendering: pixelated`.
- **Texturas geradas por código** (canvas 2D, fbm periódico, quantizadas a 5 bits/canal). Não usei texturas CC0: as geradas já dão o aspeto e evitam ficheiros e licenças extra. Fica em aberto para objetos específicos (fase 4).
- **Geometria estática fundida por material** (`Builder`) com cor por vértice para sujidade/oclusão "pintada". ~80–100 draw calls, ~21 mil triângulos.
- **Corte do edifício:** telhado desaparece e a fachada fica em dithering quando estás dentro ou atrás da bilheteira.
- **Navegação:** grelha de 0,25 m gerada a partir de `src/data/station.js`, encolhida pelo raio do jogador; A* 8-vizinhos com alisamento por linha de vista.
- **Almas:** lógica pura (`src/logic/souls.js`): só avançam se a luz no peito (mesma fórmula do shader) estiver abaixo de 0,45; passos instantâneos de 0,22–0,42 m a cada 0,18–0,45 s.
- Fonte VT323 (OFL) em `/fonts`. Sem CDN em runtime.
- Identidade git local: "Giuseppe Teles Lombardo" + email noreply do GitHub (não expõe o Gmail).

## Estrutura
- `src/logic/` JS puro e determinístico: `nav` (grelha/A*/colisão), `player`, `lighter`, `lights` (atenuação + cintilação), `souls`, `rng`.
- `src/render/` só desenha: `ps1` (shader + pós), `textures`, `materials`, `builder`, `station`, `characters`, `fx` (nevoeiro rasteiro).
- `src/ui/` input (teclado, rato, joystick dinâmico), hud, debug. `src/audio/sound.js` (mínimo: vento, drone, zumbido, isqueiro, passos da alma, batimento, rasgão).
- `src/data/` config, estação, textos (todo o texto visível está em `texts.js`).

## Feito na fase 1
- Apeadeiro da Ermida completo: plataforma com lancil e faixa amarela, via de bitola ibérica com travessas e balastro, muro com grafitos (objetos 4 e 5), cartazes, banco com o sinal-saimão e "A.Q." riscados (3), caixote (9), poça (10), letreiro ERMIDA, 4 candeeiros (o 1 é o "candeeiro" do Morse), bilheteira com azulejo, porta aberta, janela com grade, relógio 23:59 (ponteiros móveis), horário (7), telhado de telha, interior (balcão, gaveta, telefone, cofre, secretária, calendário 1983, arquivo), carrinho de bagagem, sinal vermelho, postes telegráficos, vedação, árvores, estrada de terra com candeeiro de sódio, ervas, folhas, papéis, beatas, manchas.
- Jogador (Nuno) low-poly com andar procedimental; clicar no chão (A*), WASD/setas (Shift corre), joystick virtual no telemóvel.
- Câmara a 58° que segue com suavidade; mais afastada em retrato.
- Isqueiro (F ou botão): luz quente que cintila, 90 s de gás com barra discreta.
- Nevoeiro por distância + 3 camadas rasteiras iluminadas pelas luzes.
- Sem-abrigo deitado, coberto de jornais, mão de fora com a chave triangular.
- Alma de teste (rosto tapado por jornal colado) que só se mexe no escuro, pára na luz (candeeiros ou isqueiro); toque = ecrã a rasgar + som + reinício (provisório).
- Aviso no arranque ("Contém violência gráfica e sustos.") e botão Entrar (desbloqueia o áudio).
- `?debug=1`: FPS/draws/tris, ver colisões, desligar almas, gás infinito, apagar candeeiros, sem efeito PS1, alma para perto, repor.
- 11 testes de lógica a passar.

## Falta (próximas fases)
- Fase 2: interação com objetos (brilho, examinar), inventário RE, caderno, gravação, voltas, morte e reinício a sério, corrida inicial, pausa e definições (inclui gore reduzido, tamanho do texto, reduzir movimento).
- Fases 3–7 como no enunciado.

## Bugs / limitações conhecidas
- No telemóvel em retrato a câmara afasta-se para caber ~7 m de largura; personagens ficam pequenas. Rever na fase 6.
- O antivírus local (proxy AVG) corta ligações ao servidor local em alguns browsers automáticos; as capturas usam rotas do Playwright em vez de servidor.
- O som é provisório (fase 6).
- Os 4 finais ainda não existem (fase 5); a solução passo a passo entra aqui nessa fase.
