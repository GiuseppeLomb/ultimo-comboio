# Assets do Último Comboio

Tudo o que está aqui é livre de usar no jogo. Licenças em `CREDITOS_AUDIO.md`.

## Estrutura
```
assets/
  audio/
    musica/
      loops/           fundos de cada etapa, 32 tempos a 110 BPM, encaixam sem emenda (loop=true)
      instrumentos/    notas soltas de piano, guitarra portuguesa e clarinete para a camada variável
      unicos/          choque e finais (tocam uma vez)
      musica.json      regras: acordes, células de melodia, etapas, transições
    sfx/
      ambiente/ comboio/ passos/ objetos/ corpo/ gore/ sobrenatural/
      sfx.json         lista de todos os sons: ficheiro, uso, se é loop, duração, fonte, licença
  imagens/
    referencias.json   imagens de estilo aprovadas e regras para gerar as restantes
  CREDITOS_AUDIO.md
```

## Regras de som para o jogo
- Música: seguir `musica.json` à letra. A camada variável é gerada ao vivo com as notas soltas, por isso nunca se repete igual.
- Mistura geral: música 60%, ambiente 70%, efeitos 100%, com um DynamicsCompressor no fim para nada saturar.
- Variações: quando há `_01`, `_02`… escolher ao acaso e nunca repetir o mesmo seguido; variar o tom ±4% e o volume ±10%.
- Espaço: PannerNode (HRTF) para sons com posição no mapa; o som baixa e desloca-se com a distância.
- Salas: reverb diferente por zona (plataforma aberta: longo e frio; carruagem: curto e metálico; WC: curto e duro; túnel: muito longo). Sons atrás de paredes passam por um filtro passa-baixo (~800 Hz).
- Passos: superfície pela zona (betao na plataforma e bilheteira, gravilha junto à linha, terra na estrada, metal no comboio), um passo a cada ~0,5 s a andar.
- Almas: `sussurros_almas_loop` sobe de volume com a proximidade da alma mais perto; `coracao_lento_loop` abaixo de 6 m, `coracao_rapido_loop` abaixo de 2,5 m.

## Contagem

- ambiente: 16 sons
- comboio: 15 sons
- corpo: 10 sons
- gore: 6 sons
- objetos: 81 sons
- passos: 39 sons
- sobrenatural: 7 sons