# Último Comboio

Terror sobrenatural em loop, vista de cima, estilo PlayStation 1. Jogo de browser curto (20–40 min), em português de Portugal.

**Jogar:** https://giuseppelomb.github.io/ultimo-comboio/

Novembro de 1998, quase meia-noite. Perdeste o último autocarro. O último comboio sai do Apeadeiro da Ermida às 23:59.

## Controlo
- Clicar no chão, WASD ou setas para andar (Shift corre). No telemóvel: tocar no chão ou joystick.
- F (ou o botão): isqueiro.
- Clicar no que brilha: examinar. H ou ?: comandos.

## Técnica
Sem passo de build: `index.html` + ES modules + importmap. Three.js com shader próprio (salto de vértices, texturas afins, luz Gouraud, cor de 15 bits com dithering). Texturas geradas por código; personagens CC0 em `assets/modelos`, som e música em `assets/audio`. Estado do trabalho em [PROGRESSO.md](PROGRESSO.md).

Correr localmente: qualquer servidor estático na raiz (ex.: `python -m http.server`). Testes da lógica: `node --test tests/logic.test.mjs`.

## Créditos
Último Comboio — um jogo de Giuseppe Teles Lombardo.

- [three.js](https://threejs.org) 0.187 — licença MIT (`vendor/three/LICENSE`).
- Fonte [VT323](https://fonts.google.com/specimen/VT323) de Peter Hull — SIL Open Font License 1.1 (`fonts/OFL.txt`).
- Personagens 3D de [Quaternius](https://quaternius.com) — CC0 (`assets/modelos/LICENCA.md`).
- Som e música: ver [`assets/CREDITOS_AUDIO.md`](assets/CREDITOS_AUDIO.md).
- Redução dos modelos com glTF-Transform e meshoptimizer (MIT).
