// Máquina de escrever: letra a letra (~40 caracteres/s), sem som. complete() mostra tudo de uma vez.
export function typewriter(el, text, cps = 40, onDone) {
  let i = 0, raf = 0, last = performance.now(), acc = 0, done = false;
  el.textContent = '';
  const span = document.createElement('span');
  const rest = document.createElement('span');
  rest.className = 'tw-rest';
  el.append(span, rest);
  rest.textContent = text; // reserva o espaço final (texto invisível), para o bloco não saltar
  const finish = () => {
    if (done) return;
    done = true;
    cancelAnimationFrame(raf);
    span.textContent = text;
    rest.textContent = '';
    if (onDone) onDone();
  };
  const step = (now) => {
    acc += ((now - last) / 1000) * cps;
    last = now;
    const n = Math.floor(acc);
    if (n > 0) {
      acc -= n;
      i = Math.min(text.length, i + n);
      span.textContent = text.slice(0, i);
      rest.textContent = text.slice(i);
    }
    if (i >= text.length) finish();
    else raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  return { get done() { return done; }, complete: finish, cancel() { done = true; cancelAnimationFrame(raf); } };
}
