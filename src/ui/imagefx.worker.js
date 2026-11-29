// Worker das imagens: descarrega, descodifica, desenha e aplica o passo de 15 bits fora do fio principal
// (o fio principal só recebe um ImageBitmap pronto: sem os congelamentos de ~140 ms da auditoria, D03).
import { displaySize, drawCover, dither15 } from './dither.js';

self.onmessage = async (e) => {
  const { n, urls, gore } = e.data;
  try {
    let bmp = null;
    for (const u of urls) {
      const r = await fetch(u);
      if (r.ok) { bmp = await createImageBitmap(await r.blob()); break; }
    }
    if (!bmp) { self.postMessage({ n, ok: false }); return; }
    const [W, H] = displaySize(bmp.height > bmp.width);
    const c = new OffscreenCanvas(W, H), g = c.getContext('2d', { willReadFrequently: true });
    drawCover(g, bmp, W, H, gore);
    bmp.close();
    const d = g.getImageData(0, 0, W, H);
    dither15(d.data, W, H, gore ? 0.55 : 1);
    g.putImageData(d, 0, 0);
    const out = c.transferToImageBitmap();
    self.postMessage({ n, ok: true, bmp: out, W, H }, [out]);
  } catch (err) { self.postMessage({ n, ok: false, err: String(err) }); }
};
