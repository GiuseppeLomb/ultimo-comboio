// Pausa (Esc): Continuar, Recomeçar do início, Caderno, Definições, Menu. Definições: volume, mudo, gore reduzido,
// tamanho do texto, reduzir movimento (sem tremores nem flashes).
export function createMenu(TXT, settings, onChange, on) {
  const el = document.createElement('div');
  el.id = 'pause';
  el.setAttribute('role', 'dialog');
  el.innerHTML = `<div class="pz-panel">
    <div class="pz-main"><h2></h2>
      <button type="button" class="big" data-a="continuar"></button><button type="button" class="big" data-a="recomecar"></button>
      <button type="button" class="big" data-a="caderno"></button><button type="button" class="big" data-a="definicoes"></button>
      <button type="button" class="big" data-a="menu"></button></div>
    <div class="pz-def" hidden><h2></h2>
      <label class="row"><span></span><input type="range" min="0" max="1" step="0.05" data-k="volume"></label>
      <label class="row"><span></span><input type="checkbox" data-k="muted"></label>
      <label class="row"><span></span><input type="checkbox" data-k="goreReduced"></label>
      <div class="row"><span></span><div class="seg" data-k="textSize"><button type="button" data-v="1"></button><button type="button" data-v="1.2"></button><button type="button" data-v="1.4"></button></div></div>
      <label class="row"><span></span><input type="checkbox" data-k="reduceMotion"></label>
      <button type="button" class="big" data-a="voltar"></button></div></div>`;
  document.body.appendChild(el);
  const main = el.querySelector('.pz-main'), def = el.querySelector('.pz-def');
  main.querySelector('h2').textContent = TXT.pauseTitle;
  def.querySelector('h2').textContent = TXT.setTitle;
  const L = { continuar: TXT.pContinue, recomecar: TXT.pRestart, caderno: TXT.pNotebook, definicoes: TXT.pSettings, menu: TXT.pMenu, voltar: TXT.back };
  el.querySelectorAll('[data-a]').forEach((b) => (b.textContent = L[b.dataset.a]));
  const rows = def.querySelectorAll('.row > span');
  [TXT.setVolume, TXT.setMute, TXT.setGore, TXT.setText, TXT.setMotion].forEach((t, i) => (rows[i].textContent = t));
  const seg = def.querySelectorAll('.seg button');
  [TXT.sizeNormal, TXT.sizeBig, TXT.sizeHuge].forEach((t, i) => (seg[i].textContent = t));

  function sync() {
    def.querySelector('[data-k=volume]').value = settings.volume;
    for (const k of ['muted', 'goreReduced', 'reduceMotion']) def.querySelector(`[data-k=${k}]`).checked = !!settings[k];
    seg.forEach((b) => b.setAttribute('aria-pressed', +b.dataset.v === settings.textSize ? 'true' : 'false'));
  }
  def.addEventListener('input', (e) => {
    const k = e.target.dataset.k;
    if (!k) return;
    settings[k] = e.target.type === 'checkbox' ? e.target.checked : +e.target.value;
    onChange(settings);
  });
  seg.forEach((b) => (b.onclick = () => { settings.textSize = +b.dataset.v; sync(); onChange(settings); }));
  let open = false, alone = false;
  // alone: aberto a partir do título (só as Definições; Voltar fecha)
  function show(defs = false, standalone = false) { alone = standalone; open = true; el.classList.add('on'); main.hidden = defs; def.hidden = !defs; sync(); (defs ? def : main).querySelector('button, input').focus(); }
  function hide() { open = false; el.classList.remove('on'); }
  el.addEventListener('click', (e) => {
    const a = e.target.dataset && e.target.dataset.a;
    if (!a) return;
    if (a === 'definicoes') { main.hidden = true; def.hidden = false; sync(); return; }
    if (a === 'voltar') { if (alone) { hide(); return; } def.hidden = true; main.hidden = false; return; }
    hide();
    if (on[a]) on[a]();
  });
  window.addEventListener('keydown', (e) => {
    if (!open || e.code !== 'Escape') return;
    e.preventDefault();
    if (alone) hide();
    else if (!def.hidden) { def.hidden = true; main.hidden = false; } else { hide(); if (on.continuar) on.continuar(); }
  });
  return { get open() { return open; }, show, hide };
}
