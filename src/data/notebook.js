// Caderno: frases sem sentido (a cinzento) que ganham sentido (a branco, com uma linha) quando se aprendem os factos.
export const PHRASES = [
  { id: 'signo', texto: 'Dentro do signo ninguém te toca.', sentido: 'O signo é a estrela dentro do círculo. Está riscada no banco.', needs: ['sinal_saimao'] },
  { id: 'cara', texto: 'Não olhes para a cara de quem dorme.', sentido: 'O homem do banco não tem cara. Tiraram-lha.', needs: ['rosto_custodio'] },
  { id: 'cofre', texto: 'Ela abre com o dia em que eu morri.', sentido: '14 de novembro de 1983. Um, quatro, um, um.', needs: ['data_1411'] },
  { id: 'luz', texto: 'A luz vai à frente, não na mão.', sentido: 'Há um gancho à frente da cabine.', needs: ['gancho'] },
  { id: 'sol', texto: 'O fim da linha é quando o sol nasce.', sentido: 'O destino que falta no horário tem nome de manhã.', needs: ['alvorada'] },
  { id: 'rosto', texto: 'Um maquinista sem rosto não sai da linha.', sentido: 'Uma fotografia guarda um rosto.', needs: ['suporte_horario'] },
  { id: 'recusa', texto: 'Quem recusa perde o rosto.', sentido: 'O Custódio recusou conduzir. Ficou sem cara.', needs: ['rosto_custodio'] },
  { id: 'apitos', texto: 'Três apitos não são para ti.', sentido: 'Três apitos chamam quem vai ficar.', needs: ['tres_apitos'] },
];

// Os 4 finais (GUIÃO §10). "pista" só existe para os finais 2 e 3; o secreto nunca dá pistas.
export const ENDINGS = [
  { n: 1, titulo: 'O Maquinista' },
  { n: 2, titulo: 'A Troca', pista: 'A lanterna não se apaga. Mas pode mudar de mãos.' },
  { n: 3, titulo: 'Fora da Linha', pista: 'O comboio pára uma vez. No escuro. Dentro do signo ninguém te toca.' },
  { n: 4, titulo: 'Alvorada', secreto: true },
];
