// Parâmetros de jogo e de aspeto. Sem texto de história aqui.
export const CONFIG = {
  internalPixels: 400 * 225, // ~400x225 em 16:9; píxeis sempre quadrados
  snap: 0.5, // fração da resolução interna para o salto de vértices (0.5 = grelha de 2 px)
  cam: { pitch: 58, fov: 34, dist: 9.6, yaw: 0, follow: 3.2, minWidth: 7 },
  player: { speed: 2.2, run: 3.6, radius: 0.28 },
  lighter: { gas: 90, match: 30, range: 3.6, intensity: 1.5, color: [1.0, 0.6, 0.25] },
  soul: { stepMin: 0.18, stepMax: 0.45, stepLen: [0.22, 0.42], touch: 0.6, litThreshold: 0.45 },
  world: {
    fog: [0.1, 0.122, 0.11],
    ambient: [0.1, 0.108, 0.112],
    moonDir: [-0.35, 0.85, 0.4],
    moon: [0.09, 0.105, 0.115],
  },
};
