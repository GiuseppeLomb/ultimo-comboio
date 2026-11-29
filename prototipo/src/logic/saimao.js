// Minijogo do sinal-saimão: traçar um círculo e uma estrela de cinco pontas. Validação tolerante (JS puro).
// strokes: [[{x,y}, ...], ...] em píxeis; devolve { ok, circle, star }.

function centroid(p) {
  let x = 0, y = 0;
  for (const q of p) { x += q.x; y += q.y; }
  return { x: x / p.length, y: y / p.length };
}

// Círculo: pontos a distância quase igual do centro, a dar (quase) a volta inteira.
export function circleScore(p) {
  if (p.length < 12) return null;
  const c = centroid(p);
  const r = p.map((q) => Math.hypot(q.x - c.x, q.y - c.y));
  const mean = r.reduce((a, b) => a + b, 0) / r.length;
  if (mean < 20) return null;
  const sd = Math.sqrt(r.reduce((a, b) => a + (b - mean) ** 2, 0) / r.length);
  // cobertura angular: soma das variações de ângulo à volta do centro
  let sweep = 0;
  for (let i = 1; i < p.length; i++) {
    let d = Math.atan2(p[i].y - c.y, p[i].x - c.x) - Math.atan2(p[i - 1].y - c.y, p[i - 1].x - c.x);
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    sweep += d;
  }
  const ok = sd / mean < 0.24 && Math.abs(sweep) > Math.PI * 1.65;
  return ok ? { c, r: mean } : null;
}

// Estrela: um traço com pelo menos 4 viragens bruscas (o pentagrama tem 5 pontas) e que se cruza a si próprio.
export function starScore(p) {
  if (p.length < 8) return null;
  // simplifica: guarda pontos a pelo menos 8 px
  const s = [p[0]];
  for (const q of p) if (Math.hypot(q.x - s[s.length - 1].x, q.y - s[s.length - 1].y) >= 8) s.push(q);
  if (s.length < 6) return null;
  let turns = 0;
  for (let i = 2; i < s.length; i++) {
    const a = Math.atan2(s[i - 1].y - s[i - 2].y, s[i - 1].x - s[i - 2].x);
    const b = Math.atan2(s[i].y - s[i - 1].y, s[i].x - s[i - 1].x);
    let d = Math.abs(b - a);
    if (d > Math.PI) d = 2 * Math.PI - d;
    if (d > Math.PI * 0.55) turns++;
  }
  let cross = 0;
  for (let i = 1; i < s.length; i++)
    for (let j = i + 2; j < s.length; j++) if (segX(s[i - 1], s[i], s[j - 1], s[j])) cross++;
  return turns >= 4 && cross >= 3 ? { c: centroid(s) } : null;
}
function segX(a, b, c, d) {
  const o = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b);
}

// A estrela tem de ficar dentro do círculo (com folga).
export function checkSaimao(strokes) {
  let circle = null, star = null;
  for (const st of strokes) {
    const cs = circleScore(st);
    if (cs && !circle) { circle = cs; continue; }
    const ss = starScore(st);
    if (ss && !star) star = ss;
  }
  const inside = circle && star && Math.hypot(star.c.x - circle.c.x, star.c.y - circle.c.y) < circle.r * 0.6;
  return { ok: !!inside, circle: !!circle, star: !!star };
}
