// Parâmetros de jogo e de aspeto. Sem texto de história aqui.
export const CONFIG = {
  internalPixels: 400 * 225, // ~400x225 em 16:9; píxeis sempre quadrados
  snap: 0.5, // fração da resolução interna para o salto de vértices (0.5 = grelha de 2 px)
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
