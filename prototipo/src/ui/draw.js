// Desenhar com o giz no chão (sinal-saimão): traços com o rato ou o dedo num quadrado de cascalho.
// show() resolve com a lista de traços ([[{x,y}]]) ou null (desistir). Validação em src/logic/saimao.js.
export function createDraw(TXT, onStroke) {
  const el = document.createElement('div');
  el.id = 'draw';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<p class="dr-tip"></p><canvas width="240" height="240" aria-label="${TXT.drawArea}"></canvas>
    <div class="row"><button type="button" class="dr-clear"></button><button type="button" class="dr-ok"></button><button type="button" class="dr-cancel"></button></div>`;
  document.body.appendChild(el);
  const cv = el.querySelector('canvas'), g = cv.getContext('2d');
  const tip = el.querySelector('.dr-tip');
  el.querySelector('.dr-clear').textContent = TXT.drawClear;
  el.querySelector('.dr-ok').textContent = TXT.confirm;
  el.querySelector('.dr-cancel').textContent = TXT.cancel;
  let strokes = [], cur = null, resolve = null;

  function ground() {
    g.fillStyle = '#1a1d1c';
    g.fillRect(0, 0, 240, 240);
    // cascalho
    for (let i = 0; i < 900; i++) {
      const v = 30 + ((i * 7919) % 40);
      g.fillStyle = `rgb(${v},${v + 3},${v + 1})`;
      g.fillRect((i * 37) % 240, (i * 101) % 240, 2, 2);
    }
  }
  function redraw() {
    ground();
    g.strokeStyle = '#e6e8de';
    g.lineWidth = 3;
    g.lineCap = g.lineJoin = 'round';
    for (const s of strokes) {
      g.beginPath();
      s.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
      g.stroke();
    }
  }
  const pos = (e) => { const r = cv.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * 240, y: ((e.clientY - r.top) / r.height) * 240 }; };
  cv.addEventListener('pointerdown', (e) => { e.preventDefault(); cv.setPointerCapture(e.pointerId); cur = [pos(e)]; strokes.push(cur); });
  cv.addEventListener('pointermove', (e) => {
    if (!cur) return;
    const p = pos(e), q = cur[cur.length - 1];
    if (Math.hypot(p.x - q.x, p.y - q.y) < 2) return;
    cur.push(p); redraw();
    if (onStroke && cur.length % 6 === 0) onStroke();
  });
  const up = () => { cur = null; };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  function close(r) { el.classList.remove('on'); const f = resolve; resolve = null; if (f) f(r); }
  el.querySelector('.dr-clear').onclick = () => { strokes = []; redraw(); };
  el.querySelector('.dr-ok').onclick = () => close(strokes.filter((s) => s.length > 3));
  el.querySelector('.dr-cancel').onclick = () => close(null);
  window.addEventListener('keydown', (e) => { if (resolve && e.code === 'Escape') { e.preventDefault(); close(null); } });

  return {
    get open() { return !!resolve; },
    show(text) {
      return new Promise((r) => {
        resolve = r; strokes = []; tip.textContent = text || TXT.drawTip; redraw();
        el.classList.add('on');
      });
    },
  };
}
