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

// ---- the first frame: the red thread tells its story, then a tap or a swipe opens the page ----
const fate = $('#fate'), story = $('#story');
history.scrollRestoration = 'manual'; scrollTo(0, 0);
if (!still) {   // the photo comes alive once the moving version has loaded
  const m = new Image(); m.onload = () => $('.pic image').setAttribute('href', m.src); m.src = 'art/kids-moving.webp';
}
function chime(f, gain, at) {
  const now = ac.currentTime + at, out = ac.createGain(); out.gain.value = gain; out.connect(ac.destination);
  [[1, 1], [2.76, .45], [5.4, .22], [8.9, .1]].forEach(([m, a]) => {
    const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * m;
    g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(a, now + .005); g.gain.exponentialRampToValueAtTime(.0001, now + 3 / Math.sqrt(m));
    o.connect(g); g.connect(out); o.start(now); o.stop(now + 3.2);
  });
}
let ac, calm = 0;
function ring() {
  try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); chime(1568, .07, 0); chime(2093, .05, .12); chime(1760, .05, .26); } catch (e) { /* no sound, that is fine */ }
}
function open() {
  const t = performance.now();
  if (t < calm || fate.classList.contains('go')) return;
  // too early? finish the story first, so nobody misses the photo
  const left = fate.getAnimations({ subtree: true }).filter(a => a.playState === 'running' && a.effect.getComputedTiming().endTime < Infinity);
  if (left.length) { left.forEach(a => a.finish()); calm = t + 900; return; }
  fate.classList.add('go'); root.classList.add('pink');
  setTimeout(() => {   // the screen is all pink now: bring in the page behind it
    root.classList.remove('shut', 'pink'); root.classList.add('fade'); story.tabIndex = -1; story.focus({ preventScroll: true }); watch();
  }, still ? 0 : 1030);
  setTimeout(() => fate.remove(), still ? 0 : 2100);
  return true;
}
fate.onclick = () => { if (open()) ring(); };
['touchmove', 'wheel'].forEach(t => fate.addEventListener(t, open, { passive: true }));
addEventListener('keydown', e => { if (['ArrowDown', 'PageDown', 'End'].includes(e.code)) open(); });
const row = $('#jhumka');
row.onclick = () => { ring(); row.classList.add('ring'); setTimeout(() => row.classList.remove('ring'), 1200); };

// ---- things arrive once, as they are reached ----
function watch() {
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target); e.target.classList.add('on');
    if (e.target.classList.contains('finale')) petals(22);
  }), { threshold: .12 });
  $$('.rv,.finale').forEach(e => io.observe(e));
  // the magnets snap on each time you scroll to them
  const door = new IntersectionObserver(es => es.forEach(({ target: m, isIntersecting, intersectionRatio: r }) => {
    const on = () => m.classList.add('on');
    if (!isIntersecting) m.classList.remove('on'); else if (r >= .4) m.firstElementChild.decode().then(on, on);
  }), { threshold: [0, .4] });
  $$('.mag').forEach(m => door.observe(m));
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
// of short svgs, so only the one being sewn ever repaints.
const box = $('#threads'), CH = 480, STEP = 4, NS = 'http://www.w3.org/2000/svg', COL = ['#E8434F', '#1FB3A1'];
let line = [], y0 = 0, end = 0, chunks = [], layers = [], vh = 0, max = 0, pos = 0, last = 0, running = false;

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
  layers = still ? [] : $$('[data-p]').map(e => { e.style.transform = ''; const r = e.getBoundingClientRect(); return { e, p: +e.dataset.p, c: r.top - top + r.height / 2 }; });
  if (still) return;
  pos = clamp(pos, y0 - 3, end); wake();   // 3px early: no dot of thread before the first scroll
}
function sew(y) {
  for (const c of chunks) {
    const v = clamp(y - c.t, 0, CH);
    if (v === c.v) continue;
    c.v = v; c.s.style.visibility = v ? 'visible' : 'hidden'; c.s.style.clipPath = v < CH ? `inset(0 0 ${(CH - v).toFixed(1)}px 0)` : 'none';
  }
}
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016), y = scrollY; last = now;
  const lead = .64 + .3 * clamp(1 - (max - y) / (vh * .6), 0, 1);   // the last screen pulls the threads right down to the knot
  const goal = clamp(y + vh * lead, y0 - 3, end);
  pos += (goal - pos) * (1 - Math.exp(-dt * 8)); if (Math.abs(goal - pos) < .4) pos = goal;
  sew(pos);
  for (const l of layers) { const d = y + vh / 2 - l.c; if (Math.abs(d) < vh * 1.4) l.e.style.transform = `translate3d(0,${(d * l.p).toFixed(1)}px,0)`; }
  running = pos !== goal; if (running) requestAnimationFrame(frame);
}
function wake() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } }

new ResizeObserver(build).observe(story);
if (!still) addEventListener('scroll', wake, { passive: true });
addEventListener('resize', () => { vh = root.clientHeight; max = root.scrollHeight - vh; });
})();
