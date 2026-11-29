// Apeadeiro de Santa Luzia. Metros. Y para cima. Linha ao longo de X; câmara do lado +Z (lado da via).
export const STATION = {
  nav: {
    bounds: [-34, -30, 18, 2],
    cell: 0.25,
    walk: [
      { rect: [-16, -4, 16, 1.2] }, // plataforma
      { rect: [3.2, -8.3, 9.3, -4.2] }, // bilheteira (interior)
      { rect: [3.75, -4.3, 4.85, -3.9] }, // porta
      { path: [[-15.6, -1.4], [-19, -2.8], [-22.5, -5.6], [-25.2, -10], [-27, -15.5], [-28.4, -21.5], [-29.3, -28]], width: 3.0 },
    ],
    block: [
      { rect: [-16, -4.3, -7, -3.95] }, // grade
      { rect: [-7, -4.3, 2.6, -3.98] }, // muro
      { rect: [2.6, -4.3, 3.75, -3.95] },
      { rect: [4.85, -4.3, 9.5, -3.95] }, // fachada
      { rect: [9.5, -4.3, 16, -3.95] }, // grade nascente
      { rect: [-3.35, -4.0, -0.65, -3.3] }, // banco
      { circle: [0.35, -3.62, 0.28] }, // caixote
      { circle: [-12.2, -1.6, 0.14] }, { circle: [-3.5, -1.5, 0.14] }, { circle: [4, -1.5, 0.14] }, { circle: [10.8, -1.5, 0.14] },
      { circle: [-11.1, -3.7, 0.1] }, { circle: [-8.9, -3.7, 0.1] }, // letreiro
      { rect: [12.0, -3.65, 13.7, -2.45] }, // carrinho de bagagem
      { rect: [5.6, -5.0, 9.3, -4.2] }, // balcão
      { rect: [8.55, -8.3, 9.3, -7.55] }, // cofre
      { rect: [5.3, -8.3, 7.1, -7.45] }, // secretária
      { circle: [6.2, -6.95, 0.22] }, // cadeira
      { rect: [3.2, -8.3, 3.8, -7.65] }, // arquivo
      { rect: [3.2, -7.0, 3.65, -5.3] }, // banco interior
      { rect: [3.55, -5.3, 3.8, -4.2] }, // porta aberta
    ],
  },
  spawn: { x: -14.5, z: -2.0, facing: Math.PI / 2 },
  platform: { x0: -16, x1: 16, z0: -4, z1: 1.2, coping: 0.45 },
  track: { z: 2.85, gauge: 1.668, bed: -0.95, x0: -200, x1: 200 }, // eixo a 1,65 m da borda: o comboio encosta à plataforma
  building: { x0: 3, x1: 9.5, z0: -8.5, z1: -4.0, h: 3.0, ridge: 4.25, t: 0.2, door: [3.75, 4.85], win: [6.2, 7.6] },
  wall: { x0: -7, x1: 2.6, h: 2.0 },
  bench: { x0: -3.3, x1: -0.7, z: -3.65 },
  homeless: { x: -2.0, z: -3.62 },
  bin: { x: 0.35, z: -3.62 },
  puddle: { x: -8.4, z: -0.7 },
  sign: { x: -10, z: -3.7 },
  trolley: { x: 12.85, z: -3.05 },
  lampHeight: 3.4,
  lamps: [
    { id: 0, x: -12.2, z: -1.6, fault: 0.06 },
    { id: 1, x: -3.5, z: -1.5, fault: 0.04, tag: 'candeeiro' },
    { id: 2, x: 4.0, z: -1.5, fault: 0.0 },
    { id: 3, x: 10.8, z: -1.5, fault: 0.33 },
  ],
  lampLight: { range: 8.5, intensity: 2.0, color: [0.8, 0.95, 0.78] }, // look L1 (protótipo)
  lampAmber: { range: 5, intensity: 4.0, color: [1.2, 0.58, 0.18] }, // L3: o candeeiro de sódio do banco
  lampCold: { range: 7.5, intensity: 1.25, color: [0.55, 0.86, 0.8] }, // L3: os outros, frios
  interior: { id: 10, x: 6.3, y: 2.7, z: -6.3, range: 5.2, intensity: 1.0, color: [1.0, 0.74, 0.42], fault: 0.03 },
  signal: { id: 11, x: 18.6, y: 3.6, z: 4.9, range: 6.5, intensity: 1.0, color: [1.0, 0.1, 0.06] },
  road: [[-15.6, -1.4], [-19, -2.8], [-22.5, -5.6], [-25.2, -10], [-27, -15.5], [-28.4, -21.5], [-29.3, -28], [-30, -36], [-29.2, -46], [-26.3, -56], [-21.5, -65], [-15, -74]],
  entrance: { x: -14.4, z: -1.9 }, // fim da abertura: entrada da plataforma
  roadEndZ: -23, // mais longe que isto: 'Não há caminho para trás.'
  roadWidth: 3.2,
  soulTest: { x: 15.6, z: -3.3 },
  roadLamp: { id: 12, x: -23.6, y: 4.2, z: -6.4, range: 9, intensity: 1.5, color: [1.0, 0.62, 0.3], fault: 0.12 },
  trees: [[-6, -12], [1, -15], [12, -11], [17, -16], [-14, -9], [-20, -14], [-33, -8], [-24, 6.5], [-9, 12], [6, 13.5], [21, 11], [-36, -20], [-22, -24], [-34, -41], [-24.5, -44], [-33.5, -54], [-21.5, -52], [-30, -63], [-17, -60], [-27, -71], [-12, -70]],
};
