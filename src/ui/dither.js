// Passo final das imagens, sem DOM (corre no Worker, no fio principal e nos testes):
// cor de 15 bits com dithering Bayer 4x4; "dark" escurece (gore reduzido); "grade" é a gradação do placeholder.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

// tamanho em que o jogo mostra as imagens (as referências podem vir em 16:9 mesmo sendo retratos)
export function displaySize(portrait) { return portrait ? [640, 800] : [960, 540]; }

// desenho "cover" (com pixelização no gore reduzido) num contexto 2D qualquer (canvas, OffscreenCanvas, @napi-rs/canvas)
export function drawCover(g, im, W, H, gore) {
  const s = Math.max(W / im.width, H / im.height);
  const dw = im.width * s, dh = im.height * s;
  g.imageSmoothingEnabled = true;
  if (gore) {
    const p = 8; // pixelizar
    g.drawImage(im, (W - dw) / 2 / p, (H - dh) / 2 / p, dw / p, dh / p);
    g.imageSmoothingEnabled = false;
    g.drawImage(g.canvas, 0, 0, W / p, H / p, 0, 0, W, H);
  } else g.drawImage(im, (W - dw) / 2, (H - dh) / 2, dw, dh);
}

export function dither15(px, W, H, dark = 1, grade = null) {
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      let r = (px[i] / 255) * dark, gg = (px[i + 1] / 255) * dark, b = (px[i + 2] / 255) * dark;
      if (grade) [r, gg, b] = grade(r, gg, b);
      const t = (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.5) / 31;
      px[i] = Math.round(Math.min(1, Math.max(0, r + t)) * 31) * 8.226;
      px[i + 1] = Math.round(Math.min(1, Math.max(0, gg + t)) * 31) * 8.226;
      px[i + 2] = Math.round(Math.min(1, Math.max(0, b + t)) * 31) * 8.226;
    }
  return px;
}
