// Parâmetros de jogo e de aspeto. Sem texto de história aqui.
export const CONFIG = {
  // Look do produto (PLANO_PRODUTO.md): 'L3' "Pintura fotográfica"; 'L1' é o do protótipo (400×225), em ?look=L1
  look: 'L3',
  internalPixels: 960 * 540, // píxeis sempre quadrados; no L3 adapta-se ao tempo de fotograma entre resSteps
  resSteps: [640 * 360, 800 * 450, 960 * 540], // telemóvel começa no primeiro, computador no último
  snap: 0.5, // fração da resolução interna para o salto de vértices (0.5 = grelha de 2 px)
  // L3: nevoeiro de altura, brilho molhado, luz ambiente e luar mais fortes e nevoeiro verde-água iluminado
  // (os mesmos valores da cena de teste: o âmbar fica só perto do candeeiro e o resto lê-se em verde-água)
  l3: { fogHK: [0.7, 0.45], wet: 1, ambientK: 2.0, moonK: 2.4, fog: [0.2, 0.27, 0.26] },
  // câmara do produto (cena de teste; o jogo passa a usá-la em P3–P5): na estação a três quartos (52° de rotação em
  // relação à fachada, 35° de inclinação, a personagem com cerca de 1/4 da altura do ecrã); dentro do comboio 50°;
  // transição suave entre as duas (segundos)
  camProduto: { estacao: { pitch: 35, yaw: 38, dist: 7.6, fov: 40 }, comboio: { pitch: 50, yaw: 38, dist: 7.0, fov: 40 }, transicao: 1.4 },
  cam: { pitch: 58, fov: 34, dist: 7.4, maxDist: 14, yaw: 0, follow: 3.2, minWidth: 5.4, // ~30% mais perto que na fase 1
    portrait: { pitch: 60, yaw: -28, lookAhead: 1.3, maxDist: 12.5, ambient: 1.45, fog: 8 } }, // retrato: mais alto, Nuno mais abaixo, mais luz
  player: { speed: 2.2, run: 3.6, radius: 0.28 },
  lighter: { gas: 90, match: 30, range: 3.6, intensity: 1.5, color: [1.0, 0.6, 0.25] },
  soul: { stepMin: 0.18, stepMax: 0.45, stepLen: [0.22, 0.42], touch: 0.6, litThreshold: 0.45 },
  world: {
    fog: [0.1, 0.122, 0.11],
    ambient: [0.15, 0.162, 0.168],
    moonDir: [-0.35, 0.85, 0.4],
    moon: [0.12, 0.142, 0.155],
  },
};
