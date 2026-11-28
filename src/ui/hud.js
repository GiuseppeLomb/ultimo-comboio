// Interface por cima do canvas: gás, legendas, botão do isqueiro.
export function createHud(TXT) {
  const $ = (id) => document.getElementById(id);
  const els = { gas: $('gas'), gasFill: $('gasFill'), msg: $('msg'), btn: $('btnLighter'), joy: $('joy'), knob: $('joyKnob') };
  els.btn.setAttribute('aria-label', TXT.lighterBtn);
  let msgTimer = 0, gasShow = 0, queue = [];
  const hud = {
    els,
    say(lines, dur = 3) {
      queue = (Array.isArray(lines) ? lines : [lines]).map((t) => ({ t, dur }));
      msgTimer = 0;
      next();
    },
    update(dt, lighter) {
      if (msgTimer > 0) {
        msgTimer -= dt;
        if (msgTimer <= 0.5) els.msg.classList.remove('on');
        if (msgTimer <= 0) next();
      }
      if (lighter.on) gasShow = 2.5; else gasShow -= dt;
      els.gas.classList.toggle('on', gasShow > 0);
      els.gasFill.style.transform = `scaleX(${Math.max(0, lighter.gas / lighter.max)})`;
      els.gas.classList.toggle('low', lighter.gas < 15);
      els.btn.classList.toggle('lit', lighter.on);
    },
  };
  function next() {
    const n = queue.shift();
    if (!n) return;
    els.msg.textContent = n.t;
    els.msg.classList.add('on');
    msgTimer = n.dur;
  }
  return hud;
}
