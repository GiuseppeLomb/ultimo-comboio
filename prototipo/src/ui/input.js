// Teclado, rato e toque (joystick virtual dinâmico + toque para andar).
export function createInput(canvas, els) {
  const keys = new Set();
  const st = { clicks: [], toggleLighter: false, joy: null, touchUsed: false, hover: null };
  const PREVENT = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
  window.addEventListener('keydown', (e) => {
    if (e.target && e.target.tagName === 'INPUT') return;
    if (PREVENT.includes(e.code) && !(e.target && e.target.closest && e.target.closest('button, input, select, textarea, summary'))) e.preventDefault();
    if (!e.repeat && e.code === 'KeyF') st.toggleLighter = true;
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  const taps = new Map();
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') {
      if (e.button === 0) st.clicks.push({ x: e.clientX, y: e.clientY });
      return;
    }
    st.touchUsed = true;
    document.body.classList.add('touch');
    const W = window.innerWidth, H = window.innerHeight;
    if (!st.joy && e.clientX < W * 0.45 && e.clientY > H * 0.3) {
      st.joy = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 };
      els.joy.style.left = e.clientX + 'px';
      els.joy.style.top = e.clientY + 'px';
      els.joy.classList.add('on');
      els.knob.style.transform = 'translate(-50%,-50%)';
    } else {
      taps.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now() });
    }
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') { st.hover = { x: e.clientX, y: e.clientY }; return; }
    const j = st.joy;
    if (j && j.id === e.pointerId) {
      const R = 56;
      let dx = e.clientX - j.ox, dy = e.clientY - j.oy;
      const d = Math.hypot(dx, dy);
      if (d > R) { dx = (dx / d) * R; dy = (dy / d) * R; }
      j.x = dx / R; j.y = dy / R;
      els.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    }
  });
  const end = (e) => {
    const j = st.joy;
    if (j && j.id === e.pointerId) { st.joy = null; els.joy.classList.remove('on'); }
    const t = taps.get(e.pointerId);
    if (t) {
      taps.delete(e.pointerId);
      if (Math.hypot(e.clientX - t.x, e.clientY - t.y) < 14 && performance.now() - t.t < 450) st.clicks.push({ x: e.clientX, y: e.clientY });
    }
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // Eixo em espaço de ecrã: x direita, y baixo.
  st.axis = () => {
    let x = 0, y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    const m = Math.hypot(x, y);
    if (m > 0) return { x: x / m, y: y / m };
    if (st.joy) {
      const jm = Math.hypot(st.joy.x, st.joy.y);
      if (jm > 0.2) return { x: st.joy.x, y: st.joy.y };
    }
    return { x: 0, y: 0 };
  };
  st.run = () => keys.has('ShiftLeft') || keys.has('ShiftRight') || (st.joy && Math.hypot(st.joy.x, st.joy.y) > 0.95);
  return st;
}
