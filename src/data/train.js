// Regional 4413: 3 carruagens + cabine. Coordenadas locais do comboio: x para a frente (nascente) a partir da traseira,
// z de lado (z < 0 = lado da plataforma), y = 0 ao nível da plataforma (o chão do comboio fica 0,12 acima).
export const TRAIN = {
  width: 2.9, height: 3.3, floor: 0.12,
  dockX: -30.6, // posição x (mundo) da traseira quando parado em Santa Luzia (a cabine fica a nascente, fora da plataforma)
  approach: 140, // distância percorrida a chegar / a partir
  travelX: 420, // zona de viagem (longe da estação, para lá do nevoeiro)
  speed: 17, // m/s em viagem (visual)
  cars: [
    { id: 3, x0: 0, x1: 18, nome: 'Carruagem 3' },
    { id: 2, x0: 18.4, x1: 36.4, nome: 'Carruagem 2', wc: [33.6, 36.0] },
    { id: 1, x0: 36.8, x1: 54.8, nome: 'Carruagem 1' },
    { id: 0, x0: 55.2, x1: 61.4, nome: 'Cabine', cab: true },
  ],
  // portas do lado da plataforma (centro x local); só abrem as que ficam junto à plataforma
  doors: [1.6, 16.4, 20.0, 34.8 - 2.6, 38.4, 53.2],
  doorW: 1.1,
  // túnel na viagem (segundos desde a partida) e paragem da V3
  tunnel: { start: 70, len: 30, stopAt: 80, stopFor: 60, stopLoop: 3 },
};
