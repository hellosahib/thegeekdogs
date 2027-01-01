(() => {
'use strict';
const root = document.documentElement, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), rnd = (a, b) => a + Math.random() * (b - a);

// ---- countdown ----
const WEDDING = Date.parse('2027-02-12T11:00:00+05:30'), cells = $$('.cd b');
function tick() {
  const s = Math.max(0, Math.floor((WEDDING - Date.now()) / 1000)), p = n => String(n).padStart(2, '0');
  [String(Math.floor(s / 86400)), p(Math.floor(s / 3600) % 24), p(Math.floor(s / 60) % 60), p(s % 60)].forEach((v, i) => { cells[i].textContent = v; });
}
tick(); setInterval(tick, 1000);

// ---- the opening: tap the jhumka, or just swipe ----
const gate = $('#gate'), story = $('#story');
history.scrollRestoration = 'manual'; scrollTo(0, 0);
function chime(f, gain, at) {
  const now = ac.currentTime + at, out = ac.createGain(); out.gain.value = gain; out.connect(ac.destination);
  [[1, 1], [2.76, .45], [5.4, .22], [8.9, .1]].forEach(([m, a]) => {
    const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * m;
    g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(a, now + .005); g.gain.exponentialRampToValueAtTime(.0001, now + 3 / Math.sqrt(m));
    o.connect(g); g.connect(out); o.start(now); o.stop(now + 3.2);
  });
}
let ac;
function open() {
  if (!root.classList.contains('shut')) return;
  root.classList.remove('shut'); root.classList.add('open');
  story.tabIndex = -1; story.focus({ preventScroll: true });
  setTimeout(() => gate.remove(), still ? 0 : 2300);
  setTimeout(watch, still ? 0 : 700);
}
$('#jhumka').onclick = () => {
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); chime(1568, .07, 0); chime(2093, .05, .12); chime(1760, .05, .26); } catch (e) { /* no sound, still opens */ }
  open();
};
['touchmove', 'wheel'].forEach(t => gate.addEventListener(t, open, { passive: true }));
addEventListener('keydown', e => { if (['ArrowDown', 'PageDown', 'End'].includes(e.code)) open(); });

// ---- things arrive once, as they are reached ----
function watch() {
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target); e.target.classList.add('on');
    if (e.target.classList.contains('finale')) petals(22);
  }), { threshold: .12 });
  $$('.rv,.finale').forEach(e => io.observe(e));
}

// ---- petals ----
function petals(n) {
  if (still) return;
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i'), x = rnd(0, 100), r = rnd(-300, 300);
    p.className = 'petal'; p.style.left = x + 'vw'; p.style.background = ['#E8537A', '#F28DB0', '#F7A81C', '#F0641E'][i % 4];
    document.body.append(p);
    p.animate([{ transform: 'translate3d(0,0,0)' }, { transform: `translate3d(${rnd(-90, 90)}px,55vh,0) rotate(${r / 2}deg)`, offset: .5 }, { transform: `translate3d(${rnd(-90, 90)}px,115vh,0) rotate(${r}deg)` }],
      { duration: rnd(2600, 5200), delay: rnd(0, 900), easing: 'linear', fill: 'both' }).onfinish = () => p.remove();
  }
}
$('#toss').onclick = () => petals(36);

// ---- two threads, sewn as you scroll ----
// The .wp markers in the page say where each thread runs (percent of a 900px column).
// line[] holds both threads sampled every STEP px down the page. They are drawn as a stack
// of short svgs, so only the one under the needle ever repaints.
const box = $('#threads'), CH = 480, STEP = 4, NS = 'http://www.w3.org/2000/svg', COL = ['#E8434F', '#1FB3A1'];
let line = [], y0 = 0, end = 0, chunks = [], needles = [], layers = [], vh = 0, max = 0, pos = 0, last = 0, running = false;

function sample(pts) {
  const out = []; let i = 1, len = 0, px = null;
  for (let y = y0; y < end + STEP; y += STEP) {
    while (i < pts.length - 1 && pts[i].y < y) i++;
    const p = pts[i - 1], q = pts[i], h = q.y - p.y || 1, u = clamp((y - p.y) / h, 0, 1), e = u * u * (3 - 2 * u), v = 6 * u * (1 - u) / h;
    const a = p.a + (q.a - p.a) * e, b = p.b + (q.b - p.b) * e, m = (a + b) / 2, slope = ((q.a - p.a) + (q.b - p.b)) / 2 * v, n = Math.hypot(1, slope);
    len += px === null ? 0 : Math.hypot(STEP, m - px); px = m;
    // once together they wind around each other, narrowing into the knot at the very end
    const w = 6.5 * clamp(1 - Math.abs(a - b) / 60, 0, 1) * clamp((end - y) / 80, .15, 1) * Math.sin(len / 17), wx = w / n, wy = -w * slope / n;
    out.push([[a + wx, y + wy], [b - wx, y - wy]]);
  }
  return out;
}
const place = (y, k) => { const f = clamp((y - y0) / STEP, 0, line.length - 1.001), i = f | 0, p = line[i][k], q = line[i + 1][k]; return [p[0] + (q[0] - p[0]) * (f - i), p[1] + (q[1] - p[1]) * (f - i)]; };

function build() {
  const W = story.clientWidth, col = Math.min(W, 900), off = (W - col) / 2, top = story.getBoundingClientRect().top;
  vh = root.clientHeight; max = root.scrollHeight - vh;
  const pts = $$('.wp').filter(m => m.offsetParent).map(m => {
    const at = m.dataset.at ? m.parentElement.querySelector(m.dataset.at) : m, r = at.getBoundingClientRect(), x = v => v ? off + v / 100 * col : r.left + r.width / 2;
    return { y: r.top - top + r.height * (m.dataset.at ? +(m.dataset.f || .5) : 0), a: x(m.dataset.a), b: x(m.dataset.b || m.dataset.a) };
  }).sort((p, q) => p.y - q.y);
  y0 = pts[0].y; end = pts[pts.length - 1].y; line = sample(pts);
  box.textContent = ''; chunks = [];
  for (let t = 0; t < end; t += CH) {
    const s = document.createElementNS(NS, 'svg'), part = line.slice(Math.max(0, Math.floor((t - y0) / STEP) - 4), Math.max(0, Math.ceil((t + CH - y0) / STEP) + 4));
    s.setAttribute('class', 'strand'); s.style.cssText = `top:${t}px;height:${CH}px`;
    s.innerHTML = COL.map((c, k) => { const d = part.map((p, i) => (i ? 'L' : 'M') + p[k][0].toFixed(1) + ' ' + (p[k][1] - t).toFixed(1)).join(''); return `<path d="${d}" stroke="${c}"/><path class="hi" d="${d}"/>`; }).join('');
    box.append(s); chunks.push({ s, t, v: null });
  }
  needles = COL.map(() => {
    const n = document.createElementNS(NS, 'svg'); n.setAttribute('viewBox', '0 0 14 58'); n.setAttribute('class', 'needle');
    n.innerHTML = '<path d="M7 58 L3 14 Q2 0 7 0 Q12 0 11 14z" fill="#F2B233"/><path d="M7 58 L7 0 Q12 0 11 14z" fill="#B97A12"/><path d="M7 4 V13" stroke="#3A1420" stroke-width="2.500" stroke-linecap="round"/>';
    box.append(n); return n;
  });
  layers = still ? [] : $$('[data-p]').map(e => { e.style.transform = ''; const r = e.getBoundingClientRect(); return { e, p: +e.dataset.p, c: r.top - top + r.height / 2 }; });
  if (still) return;
  pos = clamp(pos, y0, end); wake();
}
function sew(y) {
  for (const c of chunks) {
    const v = clamp(y - c.t, 0, CH);
    if (v === c.v) continue;
    c.v = v; c.s.style.visibility = v ? 'visible' : 'hidden'; c.s.style.clipPath = v < CH ? `inset(0 0 ${(CH - v).toFixed(1)}px 0)` : 'none';
  }
  const done = y > end - 3, now = [place(y, 0), place(y, 1)], joined = Math.abs(now[0][0] - now[1][0]) < 14 && Math.abs(now[0][1] - now[1][1]) < 14;
  needles.forEach((n, k) => {
    const [x, ty] = now[k], q = place(y + 12, k), p = place(y - 12, k);
    n.style.transform = `translate3d(${x.toFixed(1)}px,${(ty - 5).toFixed(1)}px,0) rotate(${(-Math.atan2(q[0] - p[0], q[1] - p[1]) * 57.3 * .8).toFixed(1)}deg)`;
    n.style.opacity = done || k && joined ? 0 : 1;
  });
}
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016), y = scrollY; last = now;
  const lead = .64 + .3 * clamp(1 - (max - y) / (vh * .6), 0, 1);   // the last screen pulls the needle right down to the knot
  const goal = clamp(y + vh * lead, y0, end);
  pos += (goal - pos) * (1 - Math.exp(-dt * 8)); if (Math.abs(goal - pos) < .4) pos = goal;
  sew(pos);
  for (const l of layers) { const d = y + vh / 2 - l.c; if (Math.abs(d) < vh * 1.4) l.e.style.transform = `translate3d(0,${(d * l.p).toFixed(1)}px,0)`; }
  running = pos !== goal; if (running) requestAnimationFrame(frame);
}
function wake() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } }

{ // marigold strings over the title, longest at the sides
  const n = Math.round(innerWidth / 42), t = $('.toran');
  for (let i = 0; i < n; i++) {
    const u = Math.abs(i / (n - 1) - .5) * 2, s = document.createElement('i');
    s.style.cssText = `--h:${44 * Math.round(1 + u ** 2.2 * 4 + (i % 2) * .6)}px;--t:${rnd(2.8, 4.6)}s;animation-delay:${rnd(-5, 0)}s`; t.append(s);
  }
}
new ResizeObserver(build).observe(story);
if (!still) addEventListener('scroll', wake, { passive: true });
addEventListener('resize', () => { vh = root.clientHeight; max = root.scrollHeight - vh; });
})();
