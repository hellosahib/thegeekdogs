/* Sahib weds Tanya: the 3D film, pixar cut. Classic script; needs window.THREE. */
(function(){'use strict';
// ---------------------------------------------------------------------------
// Sahib weds Tanya: the 3D film. Classic script, sets window.SWT.
// Part 1: helpers, procedural textures, materials.
// ---------------------------------------------------------------------------
let THREE = null;
const TAU = Math.PI * 2;
const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ss = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
let _seed = 7;
const seed = s => { _seed = s; };
const rnd = () => { _seed = (_seed * 16807) % 2147483647; return (_seed - 1) / 2147483646; };
const rr = (a, b) => a + (b - a) * rnd();

// Monotone cubic interpolation: passes through every key without overshoot.
function monotone(xs, ys) {
  const n = xs.length, d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s2 = a * a + b * b;
    if (s2 > 9) { const t = 3 / Math.sqrt(s2); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  return x => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

// Polyline walker: constant speed along points, returns position + heading.
function polyPath(pts) {
  const segs = []; let L = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    segs.push({ a, b, l, s0: L }); L += l;
  }
  return {
    L,
    at(s) {
      s = cl(s, 0, L);
      let g = segs[segs.length - 1];
      for (const q of segs) if (s <= q.s0 + q.l) { g = q; break; }
      const t = g.l ? (s - g.s0) / g.l : 0;
      return {
        x: lerp(g.a[0], g.b[0], t), y: lerp(g.a[1], g.b[1], t), z: lerp(g.a[2], g.b[2], t),
        h: Math.atan2(g.b[0] - g.a[0], g.b[2] - g.a[2])
      };
    }
  };
}

// ---------- canvas textures ----------
function canvasTex(w, h, draw, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (o.color !== false) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = o.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (o.repeat) t.repeat.set(o.repeat[0], o.repeat[1]);
  t.userData.canvas = c;
  return t;
}
function speckle(g, w, h, amt, warm = true) {
  const id = g.getImageData(0, 0, w, h), d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rnd() - .5) * amt;
    d[i] += n; d[i + 1] += n * (warm ? .92 : 1); d[i + 2] += n * (warm ? .8 : 1);
  }
  g.putImageData(id, 0, 0);
}
function spaced(g, text, x, y, sp) {
  // letter-spaced text centred on x
  const chars = [...text];
  const widths = chars.map(ch => g.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + sp * (chars.length - 1);
  let cx = x - total / 2;
  const al = g.textAlign; g.textAlign = 'left';
  chars.forEach((ch, i) => { g.fillText(ch, cx, y); cx += widths[i] + sp; });
  g.textAlign = al;
}

// White marble with pietra-dura inlay panels (lower storey of Harmandir Sahib).
function inlayTexture() {
  seed(11);
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#F3ECE0'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(160,150,140,.18)'; g.lineWidth = 1.2;
    for (let i = 0; i < 14; i++) { g.beginPath(); g.moveTo(rr(0, w), rr(0, h)); g.quadraticCurveTo(rr(0, w), rr(0, h), rr(0, w), rr(0, h)); g.stroke(); }
    // frame
    g.strokeStyle = '#B8A57A'; g.lineWidth = 6; g.strokeRect(34, 30, w - 68, h - 60);
    g.strokeStyle = '#6E5A44'; g.lineWidth = 2; g.strokeRect(46, 42, w - 92, h - 84);
    // border vine
    g.fillStyle = '#3F6B45';
    for (let y = 60; y < h - 50; y += 26) { g.beginPath(); g.ellipse(40, y, 3.5, 8, .5, 0, TAU); g.fill(); g.beginPath(); g.ellipse(w - 40, y, 3.5, 8, -.5, 0, TAU); g.fill(); }
    // vase
    const cx = w / 2;
    g.fillStyle = '#2E2722';
    g.beginPath(); g.moveTo(cx - 42, h - 70); g.quadraticCurveTo(cx - 70, h - 130, cx - 26, h - 160); g.lineTo(cx - 18, h - 176); g.lineTo(cx + 18, h - 176); g.lineTo(cx + 26, h - 160); g.quadraticCurveTo(cx + 70, h - 130, cx + 42, h - 70); g.closePath(); g.fill();
    g.fillStyle = '#C9A227'; g.fillRect(cx - 44, h - 76, 88, 6); g.fillRect(cx - 20, h - 180, 40, 5);
    // stems, leaves, flowers
    const stems = [[-110, 150], [-50, 110], [0, 90], [50, 110], [110, 150]];
    stems.forEach(([dx, top], k) => {
      g.strokeStyle = '#3F6B45'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(cx, h - 176); g.quadraticCurveTo(cx + dx * .3, h - 260, cx + dx, top); g.stroke();
      for (let j = 0; j < 3; j++) {
        const t = .3 + j * .22, lx = cx + dx * t * .9, ly = h - 176 - (h - 176 - top) * t;
        g.fillStyle = j % 2 ? '#4F7F52' : '#3A5F3E';
        g.beginPath(); g.ellipse(lx + (j % 2 ? 14 : -14), ly, 16, 6, j % 2 ? -.6 : .6, 0, TAU); g.fill();
      }
      const col = ['#9E2B2B', '#C9A227', '#9E2B2B', '#B84A4A', '#9E2B2B'][k];
      for (let p = 0; p < 6; p++) { const a = p / 6 * TAU; g.fillStyle = col; g.beginPath(); g.ellipse(cx + dx + Math.cos(a) * 13, top + Math.sin(a) * 13, 11, 7, a, 0, TAU); g.fill(); }
      g.fillStyle = '#E8C45A'; g.beginPath(); g.arc(cx + dx, top, 7, 0, TAU); g.fill();
    });
    speckle(g, w, h, 10);
  });
}

// Gold repousse: embossed niches and medallions with genuinely dark recesses.
function repousseTextures() {
  const draw = (g, w, h, bump) => {
    const C = bump
      ? { base: '#808080', hi: '#FFFFFF', lo: '#000000', mid: '#A0A0A0', rec: '#101010' }
      : { base: '#C8962C', hi: '#FBE08A', lo: '#5A3A08', mid: '#E0B24A', rec: '#2A1804' };
    g.fillStyle = C.base; g.fillRect(0, 0, w, h);
    if (!bump) { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,230,150,.18)'); gr.addColorStop(1, 'rgba(90,50,10,.22)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
    // horizontal bands
    [[0, 26], [h - 34, 34]].forEach(([y, hh]) => { g.fillStyle = C.mid; g.fillRect(0, y, w, hh); g.fillStyle = C.lo; g.fillRect(0, y + hh - 5, w, 5); g.fillStyle = C.hi; g.fillRect(0, y, w, 3); });
    // two niches (cusped arch) per tile
    for (let k = 0; k < 2; k++) {
      const cx = w * (k + .5) / 2, top = 70, bot = h - 60, ww = 66;
      const path = () => {
        g.beginPath(); g.moveTo(cx - ww, bot); g.lineTo(cx - ww, top + 60);
        g.quadraticCurveTo(cx - ww, top + 8, cx - 22, top + 12); g.quadraticCurveTo(cx, top - 16, cx + 22, top + 12);
        g.quadraticCurveTo(cx + ww, top + 8, cx + ww, top + 60); g.lineTo(cx + ww, bot); g.closePath();
      };
      g.save(); g.translate(3, 4); path(); g.fillStyle = C.lo; g.fill(); g.restore();
      g.save(); g.translate(-2, -2); path(); g.fillStyle = C.hi; g.fill(); g.restore();
      path(); g.fillStyle = C.mid; g.fill();
      // inner recess
      g.save(); g.translate(cx, 0); g.scale(.78, 1); g.translate(-cx, 14);
      path(); g.fillStyle = C.rec; g.fill(); g.restore();
      // medallion inside niche
      const my = (top + bot) / 2 + 20;
      for (let p = 0; p < 8; p++) {
        const a = p / 8 * TAU;
        g.fillStyle = C.lo; g.beginPath(); g.ellipse(cx + Math.cos(a) * 18 + 2, my + Math.sin(a) * 18 + 2, 11, 6, a, 0, TAU); g.fill();
        g.fillStyle = C.mid; g.beginPath(); g.ellipse(cx + Math.cos(a) * 18, my + Math.sin(a) * 18, 11, 6, a, 0, TAU); g.fill();
      }
      g.fillStyle = C.hi; g.beginPath(); g.arc(cx - 1, my - 1, 9, 0, TAU); g.fill();
      g.fillStyle = C.mid; g.beginPath(); g.arc(cx, my, 7, 0, TAU); g.fill();
    }
    // vertical vine pilasters between niches
    for (const x of [0, w / 2, w]) {
      g.fillStyle = C.lo; g.fillRect(x - 9, 26, 18, h - 60);
      g.fillStyle = C.mid; g.fillRect(x - 7, 26, 14, h - 60);
      for (let y = 40; y < h - 40; y += 22) { g.fillStyle = C.hi; g.beginPath(); g.arc(x - 1, y - 1, 4.5, 0, TAU); g.fill(); g.fillStyle = C.lo; g.beginPath(); g.arc(x + 1.5, y + 1.5, 3, 0, TAU); g.fill(); }
    }
    if (!bump) speckle(g, w, h, 14);
  };
  const map = canvasTex(512, 512, (g, w, h) => draw(g, w, h, false));
  const bump = canvasTex(512, 512, (g, w, h) => draw(g, w, h, true), { color: false });
  return { map, bump };
}

// Pierced jaali lattice: white = stone, black = hole.
function jaaliAlpha() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#000';
    const n = 4, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const cx = (i + .5) * s, cy = (j + .5) * s, r = s * .36;
      g.beginPath();
      for (let k = 0; k < 16; k++) { const a = k / 16 * TAU, rad = k % 2 ? r * .55 : r; g.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad); }
      g.closePath(); g.fill();
      g.beginPath(); g.arc(i * s, j * s, s * .09, 0, TAU); g.fill();
    }
    // solid frame rim
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10);
  }, { color: false });
}

// White arcade wall with arch openings.
function arcadeTexture() {
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#F1EADF'; g.fillRect(0, 0, w, h);
    const n = 4, s = w / n;
    for (let i = 0; i < n; i++) {
      const cx = (i + .5) * s, top = 70, bot = h - 34, ww = s * .3;
      const gr = g.createLinearGradient(0, top, 0, bot); gr.addColorStop(0, '#4B3A2C'); gr.addColorStop(1, '#6E5A48');
      g.fillStyle = '#D9CCB8';
      g.beginPath(); g.moveTo(cx - ww - 8, bot); g.lineTo(cx - ww - 8, top + 30); g.quadraticCurveTo(cx - ww - 8, top - 12, cx, top - 22); g.quadraticCurveTo(cx + ww + 8, top - 12, cx + ww + 8, top + 30); g.lineTo(cx + ww + 8, bot); g.fill();
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(cx - ww, bot); g.lineTo(cx - ww, top + 30); g.quadraticCurveTo(cx - ww, top - 4, cx, top - 12); g.quadraticCurveTo(cx + ww, top - 4, cx + ww, top + 30); g.lineTo(cx + ww, bot); g.fill();
    }
    g.fillStyle = '#D6C7B0'; g.fillRect(0, 0, w, 18); g.fillRect(0, h - 34, w, 34);
    g.fillStyle = '#E9DFCF'; g.fillRect(0, 18, w, 6);
    speckle(g, w, h, 8);
  });
}

function roadTexture() {
  seed(5);
  return canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = '#26272A'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3200; i++) { g.fillStyle = `rgba(${rnd() > .55 ? '8,8,10' : '96,96,100'},${rr(.08, .22)})`; g.fillRect(rr(0, w), rr(0, h), rr(1, 3), rr(1, 3)); }
    const tyre = g.createLinearGradient(0, 0, w, 0);
    tyre.addColorStop(0, 'rgba(0,0,0,0)'); tyre.addColorStop(.22, 'rgba(0,0,0,.16)'); tyre.addColorStop(.3, 'rgba(0,0,0,0)'); tyre.addColorStop(.7, 'rgba(0,0,0,0)'); tyre.addColorStop(.78, 'rgba(0,0,0,.16)'); tyre.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = tyre; g.fillRect(0, 0, w, h);
    g.fillStyle = '#F4F2EC'; g.fillRect(12, 0, 8, h); g.fillRect(w - 20, 0, 8, h);   // edge lines
    g.fillStyle = '#F4F2EC'; g.fillRect(w / 2 - 4, 0, 8, h * .5);                     // dashed centre line
    speckle(g, w, h, 10);
  }, { repeat: [1, 1] });
}

function glowTexture(inner = 'rgba(255,240,200,1)', outer = 'rgba(255,190,90,0)') {
  return canvasTex(128, 128, (g, w) => {
    const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    gr.addColorStop(0, inner); gr.addColorStop(.35, inner.replace(/[\d.]+\)$/, '.45)')); gr.addColorStop(1, outer);
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
  }, { clamp: true });
}

function plateTexture(rear) {
  return canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = '#F7F1E6'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#1C1C1C'; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = '#1C1C1C'; g.textBaseline = 'middle';
    if (rear) { g.font = '600 50px Marcellus, Georgia, serif'; spaced(g, 'THE HUMSAFARS', w / 2, h / 2 + 4, 4); return; }
    g.font = '600 52px Marcellus, Georgia, serif';
    spaced(g, 'SAHIB', w * .245, h / 2 + 4, 5);
    spaced(g, 'TANYA', w * .755, h / 2 + 4, 5);
    // heart
    g.fillStyle = '#C0243A'; g.save(); g.translate(w / 2, h / 2 + 2); g.scale(1.1, 1.1);
    g.beginPath(); g.moveTo(0, 12); g.bezierCurveTo(-22, -2, -12, -20, 0, -8); g.bezierCurveTo(12, -20, 22, -2, 0, 12); g.fill(); g.restore();
  }, { clamp: true });
}

// ---------- the map of north India ----------
const MAPX = { lon0: 69, lon1: 86, lat0: 23, lat1: 36, W: 74.8, H: 65 };
const STATES = {
  punjab: [[75.37, 32.52], [75.72, 32.35], [75.93, 32.05], [75.99, 31.8], [76.33, 31.43], [76.63, 31.26], [76.85, 31.0], [76.93, 30.72], [76.7, 30.45], [76.36, 30.2], [76.0, 29.97], [75.6, 29.7], [75.3, 29.55], [74.95, 29.55], [74.6, 29.9], [74.3, 29.95], [73.88, 30.08], [73.9, 30.35], [74.2, 30.6], [74.52, 30.95], [74.56, 31.15], [74.62, 31.45], [74.55, 31.7], [74.82, 31.98], [75.1, 32.1], [75.3, 32.28]],
  himachal: [[75.93, 32.05], [75.72, 32.35], [75.8, 32.6], [76.2, 32.9], [76.6, 33.15], [77.3, 32.95], [77.8, 32.75], [78.35, 32.55], [78.5, 32.2], [78.75, 31.95], [78.9, 31.6], [78.7, 31.25], [78.2, 31.1], [77.85, 30.95], [77.6, 30.4], [77.4, 30.55], [77.1, 30.72], [76.93, 30.72], [76.85, 31.0], [76.63, 31.26], [76.33, 31.43], [75.99, 31.8]],
  haryana: [[76.93, 30.72], [77.1, 30.72], [77.4, 30.55], [77.6, 30.4], [77.45, 30.0], [77.2, 29.55], [77.15, 29.1], [77.22, 28.88], [77.32, 28.72], [77.3, 28.45], [77.48, 28.1], [77.5, 27.85], [77.2, 27.75], [76.9, 27.65], [76.8, 28.1], [76.4, 28.2], [76.0, 28.1], [75.55, 28.5], [75.4, 29.0], [74.9, 29.2], [74.5, 29.0], [74.5, 29.4], [74.95, 29.55], [75.3, 29.55], [75.6, 29.7], [76.0, 29.97], [76.36, 30.2], [76.7, 30.45]],
  delhi: [[76.85, 28.55], [76.95, 28.85], [77.15, 28.88], [77.32, 28.72], [77.3, 28.45], [77.1, 28.42], [76.92, 28.45]],
  uttarakhand: [[77.6, 30.4], [77.85, 30.95], [78.2, 31.1], [78.7, 31.25], [79.1, 31.1], [79.5, 30.95], [79.95, 30.75], [80.3, 30.45], [81.0, 30.25], [80.6, 29.9], [80.35, 29.5], [80.1, 28.85], [79.6, 28.95], [79.15, 29.2], [78.85, 29.45], [78.4, 29.75], [78.0, 29.85], [77.8, 30.05]],
  up: [[77.8, 30.05], [78.0, 29.85], [78.4, 29.75], [78.85, 29.45], [79.15, 29.2], [79.6, 28.95], [80.1, 28.85], [80.6, 28.6], [81.2, 28.4], [81.7, 27.95], [82.4, 27.6], [83.1, 27.4], [83.6, 27.45], [84.15, 27.5], [84.6, 27.1], [84.35, 26.6], [84.1, 26.35], [83.9, 26.0], [84.2, 25.6], [83.7, 25.3], [83.4, 25.2], [83.3, 24.8], [83.35, 24.4], [83.0, 24.0], [82.7, 23.95], [82.5, 24.3], [81.95, 24.6], [81.5, 24.95], [81.0, 25.05], [80.5, 25.35], [80.2, 25.2], [79.9, 25.05], [79.5, 24.9], [79.25, 24.35], [78.95, 24.05], [78.5, 24.35], [78.3, 24.9], [78.5, 25.25], [79.0, 25.65], [78.9, 26.1], [78.4, 26.75], [78.05, 26.85], [77.6, 26.85], [77.4, 27.1], [77.5, 27.5], [77.5, 27.85], [77.48, 28.1], [77.3, 28.45], [77.32, 28.72], [77.22, 28.88], [77.15, 29.1], [77.2, 29.55], [77.45, 30.0], [77.6, 30.4]],
  rajasthan: [[73.88, 30.08], [74.3, 29.95], [74.6, 29.9], [74.95, 29.55], [74.5, 29.4], [74.5, 29.0], [74.9, 29.2], [75.4, 29.0], [75.55, 28.5], [76.0, 28.1], [76.4, 28.2], [76.8, 28.1], [76.9, 27.65], [77.2, 27.75], [77.5, 27.85], [77.5, 27.5], [77.4, 27.1], [77.6, 26.85], [77.9, 26.6], [77.3, 26.2], [76.9, 25.9], [76.8, 25.3], [76.3, 24.8], [75.7, 24.7], [75.4, 24.2], [74.7, 23.5], [74.2, 23.3], [73.6, 23.5], [73.2, 24.1], [72.8, 24.4], [72.2, 24.6], [71.1, 24.65], [70.6, 25.2], [70.1, 25.7], [70.0, 26.3], [69.6, 26.6], [69.8, 27.2], [70.5, 27.9], [71.3, 27.9], [71.9, 28.3], [72.4, 28.8], [72.9, 29.2], [73.3, 29.6], [73.4, 29.95]]
};
const RIVERS = [
  [[77.6, 31.0], [77.58, 30.35], [77.3, 29.6], [77.25, 28.7], [77.55, 28.0], [78.0, 27.2], [79.0, 26.4], [80.2, 25.8], [81.85, 25.4]],
  [[78.9, 30.3], [78.2, 29.95], [78.2, 29.2], [78.9, 28.0], [79.9, 27.1], [80.4, 26.7], [81.3, 25.9], [81.9, 25.4], [83.0, 25.3], [84.1, 25.6], [85.5, 25.55]],
  [[77.0, 32.2], [76.2, 31.9], [75.6, 31.5], [75.0, 31.2]],
  [[77.6, 31.8], [76.8, 31.4], [76.5, 31.2], [75.8, 31.0], [75.0, 31.1], [74.5, 30.9], [73.9, 30.3], [72.9, 29.4]]
];
const CITIES = { amritsar: [74.87, 31.63], meerut: [77.71, 28.98], delhi: [77.21, 28.61] };

function mapTexture(res) {
  seed(21);
  const W = res, H = Math.round(res * MAPX.H / MAPX.W);
  return canvasTex(W, H, (g) => {
    const X = lon => (lon - MAPX.lon0) / (MAPX.lon1 - MAPX.lon0) * W;
    const Y = lat => (MAPX.lat1 - lat) / (MAPX.lat1 - MAPX.lat0) * H;
    const k = W / 2048;
    // aged paper
    g.fillStyle = '#EEE0C1'; g.fillRect(0, 0, W, H);
    let gr = g.createRadialGradient(W * .5, H * .48, W * .1, W * .5, H * .5, W * .72);
    gr.addColorStop(0, 'rgba(250,242,222,.9)'); gr.addColorStop(.7, 'rgba(236,220,186,.2)'); gr.addColorStop(1, 'rgba(176,136,82,.55)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 26; i++) {
      const x = rr(0, W), y = rr(0, H), r = rr(30, 180) * k;
      const sg = g.createRadialGradient(x, y, 0, x, y, r);
      sg.addColorStop(0, `rgba(150,108,58,${rr(.03, .08)})`); sg.addColorStop(.8, `rgba(150,108,58,${rr(.02, .05)})`); sg.addColorStop(1, 'rgba(150,108,58,0)');
      g.fillStyle = sg; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.strokeStyle = 'rgba(120,90,50,.07)'; g.lineWidth = 1;
    for (let i = 0; i < 1400; i++) { const x = rr(0, W), y = rr(0, H), a = rr(0, TAU), l = rr(4, 16) * k; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    // graticule
    g.strokeStyle = 'rgba(122,88,48,.28)'; g.lineWidth = 1.4 * k; g.setLineDash([7 * k, 9 * k]);
    for (let lon = 70; lon <= 86; lon += 2) { g.beginPath(); g.moveTo(X(lon), 0); g.lineTo(X(lon), H); g.stroke(); }
    for (let lat = 24; lat <= 36; lat += 2) { g.beginPath(); g.moveTo(0, Y(lat)); g.lineTo(W, Y(lat)); g.stroke(); }
    g.setLineDash([]);
    g.fillStyle = 'rgba(110,80,44,.6)'; g.font = `italic ${22 * k}px "Cormorant Garamond", Georgia, serif`; g.textAlign = 'center';
    for (let lon = 72; lon <= 84; lon += 4) g.fillText(lon + '°E', X(lon), H - 58 * k);
    g.textAlign = 'left';
    for (let lat = 26; lat <= 34; lat += 4) g.fillText(lat + '°N', 60 * k, Y(lat) - 8 * k);
    // rivers
    g.strokeStyle = 'rgba(74,112,118,.42)'; g.lineCap = 'round'; g.lineJoin = 'round';
    RIVERS.forEach((r, i) => {
      g.lineWidth = (i < 2 ? 4 : 3) * k; g.beginPath();
      r.forEach((p, j) => { const x = X(p[0]), y = Y(p[1]); if (!j) g.moveTo(x, y); else { const q = r[j - 1]; g.quadraticCurveTo(X(q[0]), Y(q[1]), (X(q[0]) + x) / 2, (Y(q[1]) + y) / 2); } });
      const e = r[r.length - 1]; g.lineTo(X(e[0]), Y(e[1])); g.stroke();
    });
    // states
    const poly = pts => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))); g.closePath(); };
    ['rajasthan', 'haryana', 'himachal', 'uttarakhand', 'delhi'].forEach(s => {
      poly(STATES[s]); g.fillStyle = 'rgba(214,186,132,.22)'; g.fill();
      g.strokeStyle = 'rgba(128,96,56,.5)'; g.lineWidth = 2.2 * k; g.setLineDash([10 * k, 6 * k]); g.stroke(); g.setLineDash([]);
    });
    ['punjab', 'up'].forEach(s => {
      poly(STATES[s]); g.fillStyle = 'rgba(201,162,39,.30)'; g.fill();
      g.save(); poly(STATES[s]); g.clip();
      g.strokeStyle = 'rgba(143,116,20,.35)'; g.lineWidth = 16 * k; poly(STATES[s]); g.stroke(); g.restore();
      poly(STATES[s]); g.strokeStyle = '#8F7414'; g.lineWidth = 3.4 * k; g.stroke();
    });
    // names
    const label = (t, lon, lat, size, sp, col, font = 'Marcellus') => { g.fillStyle = col; g.font = `${size * k}px ${font}, Georgia, serif`; g.textBaseline = 'middle'; spaced(g, t, X(lon), Y(lat), sp * k); };
    label('PUNJAB', 75.3, 30.55, 44, 14, '#4A1F22');
    label('UTTAR PRADESH', 80.6, 26.9, 52, 16, '#4A1F22');
    label('HIMACHAL PRADESH', 77.2, 32.05, 24, 7, 'rgba(74,31,34,.55)');
    label('HARYANA', 76.05, 29.05, 26, 8, 'rgba(74,31,34,.55)');
    label('UTTARAKHAND', 79.25, 30.1, 24, 7, 'rgba(74,31,34,.55)');
    label('RAJASTHAN', 73.2, 26.6, 34, 10, 'rgba(74,31,34,.5)');
    label('DELHI', 76.55, 28.35, 16, 4, 'rgba(74,31,34,.6)');
    // city marks
    g.textBaseline = 'alphabetic';
    const city = (t, c, dx, dy) => {
      g.fillStyle = '#4A1F22'; g.beginPath(); g.arc(X(c[0]), Y(c[1]), 7 * k, 0, TAU); g.fill();
      g.strokeStyle = '#8F7414'; g.lineWidth = 2 * k; g.beginPath(); g.arc(X(c[0]), Y(c[1]), 13 * k, 0, TAU); g.stroke();
      g.font = `italic 600 ${40 * k}px "Cormorant Garamond", Georgia, serif`; g.fillStyle = '#4A1F22'; g.textAlign = 'left';
      g.fillText(t, X(c[0]) + dx * k, Y(c[1]) + dy * k);
    };
    city('Amritsar', CITIES.amritsar, -170, -26);
    city('Meerut', CITIES.meerut, 26, 44);
    g.fillStyle = 'rgba(74,31,34,.7)'; g.beginPath(); g.arc(X(CITIES.delhi[0]), Y(CITIES.delhi[1]), 4 * k, 0, TAU); g.fill();
    // compass rosette (top left, outside the states)
    const cx = X(71.1), cy = Y(34.2), R = 110 * k;
    g.strokeStyle = '#8F7414'; g.lineWidth = 2 * k;
    [R, R * .82, R * .3].forEach(r => { g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke(); });
    for (let i = 0; i < 32; i++) { const a = i / 32 * TAU, r0 = R * .82, r1 = i % 4 ? R * .9 : R; g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.stroke(); }
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU - Math.PI / 2, long = i % 2 === 0, r1 = long ? R * .78 : R * .5, w2 = long ? R * .12 : R * .08;
      const tx = cx + Math.cos(a) * r1, ty = cy + Math.sin(a) * r1;
      const lx = cx + Math.cos(a + Math.PI / 2) * w2, ly = cy + Math.sin(a + Math.PI / 2) * w2;
      const rx = cx + Math.cos(a - Math.PI / 2) * w2, ry = cy + Math.sin(a - Math.PI / 2) * w2;
      g.fillStyle = '#C9A227'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(lx, ly); g.lineTo(tx, ty); g.closePath(); g.fill();
      g.fillStyle = '#7A2E2E'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(rx, ry); g.lineTo(tx, ty); g.closePath(); g.fill();
    }
    g.fillStyle = '#4A1F22'; g.font = `${30 * k}px Marcellus, Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('N', cx, cy - R - 24 * k);
    // scale bar (bottom right)
    const sx = X(82.2), sy = Y(23.9), per100 = (W / (MAPX.lon1 - MAPX.lon0)) / 0.98;
    g.fillStyle = '#4A1F22';
    for (let i = 0; i < 2; i++) { g.fillStyle = i % 2 ? '#EEE0C1' : '#4A1F22'; g.fillRect(sx + i * per100, sy, per100, 9 * k); }
    g.strokeStyle = '#4A1F22'; g.lineWidth = 1.5 * k; g.strokeRect(sx, sy, per100 * 2, 9 * k);
    g.fillStyle = '#4A1F22'; g.font = `${18 * k}px Jost, sans-serif`; g.textBaseline = 'top';
    spaced(g, '0', sx, sy + 16 * k, 0); spaced(g, '100', sx + per100, sy + 16 * k, 2 * k); spaced(g, '200 KM', sx + per100 * 2 + 20 * k, sy + 16 * k, 3 * k);
    // double hairline frame with corner diamonds
    g.strokeStyle = '#8F7414'; g.lineWidth = 3 * k; g.strokeRect(26 * k, 26 * k, W - 52 * k, H - 52 * k);
    g.lineWidth = 1.2 * k; g.strokeRect(38 * k, 38 * k, W - 76 * k, H - 76 * k);
    [[32, 32], [W / k - 32, 32], [32, H / k - 32], [W / k - 32, H / k - 32]].forEach(([x, y]) => {
      g.fillStyle = '#C9A227'; g.save(); g.translate(x * k, y * k); g.rotate(Math.PI / 4); g.fillRect(-9 * k, -9 * k, 18 * k, 18 * k); g.restore();
    });
    speckle(g, W, H, 9);
  }, { clamp: true });
}
// lon/lat to map-plane local coords (x east, z south), plane centred at 0
function mapLocal(lon, lat) {
  const u = (lon - MAPX.lon0) / (MAPX.lon1 - MAPX.lon0), v = (MAPX.lat1 - lat) / (MAPX.lat1 - MAPX.lat0);
  return [(u - .5) * MAPX.W, (v - .5) * MAPX.H];
}

// ---------- materials ----------
let M = {};
function makeMaterials(maxAniso, small) {
  const S = o => new THREE.MeshStandardMaterial(o);
  const rep = repousseTextures();
  const inlay = inlayTexture(); inlay.repeat.set(3, 1);
  const jaali = jaaliAlpha();
  const arc = arcadeTexture();
  [rep.map, rep.bump, inlay, jaali, arc].forEach(t => { t.anisotropy = maxAniso; });
  M = {
    marble: S({ color: 0xF1EADF, roughness: .52 }),
    marbleShade: S({ color: 0xDCD0BE, roughness: .6 }),
    inlay: S({ map: inlay, roughness: .48 }),
    arcade: S({ map: arc, roughness: .6 }),
    gold: S({ color: 0xD8AC45, metalness: 1, roughness: .28 }),
    goldSoft: S({ color: 0xC9A227, metalness: .85, roughness: .4 }),
    goldRep: S({ map: rep.map, bumpMap: rep.bump, bumpScale: 2.2, metalness: 1, roughness: .36 }),
    goldDark: S({ color: 0x5A3A0C, metalness: .8, roughness: .55 }),
    recess: S({ color: 0x2A1E16, roughness: .9 }),
    jain: S({ color: 0xF4F1EA, roughness: .7 }),
    jainShade: S({ color: 0xE3DDD1, roughness: .75 }),
    jaali: S({ color: 0xF2ECE0, roughness: .6, alphaMap: jaali, alphaTest: .5, side: THREE.DoubleSide }),
    sandstone: S({ color: 0xB9775A, roughness: .85 }),
    paving: S({ color: 0xD8C7A6, roughness: .9 }),
    lawn: S({ color: 0x6CB24A, roughness: .95 }),
    lawnDeep: S({ color: 0x55A040, roughness: .95 }),
    flower: S({ color: 0xffffff, roughness: .6 }),
    whitewash: S({ color: 0xF2EEE6, roughness: .9 }),
    water: waterMaterial(),
    saffron: S({ color: 0xE8801E, roughness: .7, side: THREE.DoubleSide }),
    earth: S({ vertexColors: true, roughness: 1 }),
    wood: S({ color: 0x8A5A36, roughness: .8 }),
    lampGlow: new THREE.MeshBasicMaterial({ color: 0xFFD98A }),
    fabric: S({ color: 0xffffff, roughness: .85, side: THREE.DoubleSide }),
    skin: S({ color: 0xC98D66, roughness: .7 }),
    hair: S({ color: 0x1E1612, roughness: .8 }),
  };
  return pbDress(M, small);
}
const col = h => new THREE.Color(h);
function mat(color, o = {}) { return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: .8 }, o)); }

// ---------- geometry helpers ----------
function fluted(profile, seg, ribs, amp, sharp = 1) {
  const pos = [], uv = [], idx = [], n = profile.length;
  for (let i = 0; i < n; i++) {
    const [r, y] = profile[i];
    for (let j = 0; j <= seg; j++) {
      const th = j / seg * TAU;
      const k = ribs ? 1 + amp * (Math.pow(.5 + .5 * Math.cos(ribs * th), sharp) - .5) : 1;
      pos.push(Math.sin(th) * r * k, y, Math.cos(th) * r * k); uv.push(j / seg, i / (n - 1));
    }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) {
    const a = i * (seg + 1) + j, b = a + seg + 1;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
// sample a profile function r(v) for v 0..1 over height h
function prof(fn, h, n = 24, y0 = 0) { const out = []; for (let i = 0; i <= n; i++) { const v = i / n; out.push([Math.max(.0001, fn(v) || 0), y0 + v * h]); } return out; }
function domeGeo(r, h, ribs = 16, amp = .12, n = 18) {
  // onion-leaning lotus dome
  return fluted(prof(v => r * (v < .35 ? 1 + .12 * Math.sin(v / .35 * Math.PI / 2) : 1.12 * Math.cos((v - .35) / .65 * Math.PI / 2) ** .9), h, n), 40, ribs, amp, 1.6);
}
function kalashGeo(s = 1) {
  return new THREE.LatheGeometry([[.001, 0], [.16, .02], [.2, .12], [.12, .26], [.08, .3], [.12, .36], [.05, .5], [.03, .9], [.001, 1.0]].map(p => new THREE.Vector2(p[0] * s, p[1] * s)), 14);
}
function add(parent, geo, material, x = 0, y = 0, z = 0, o = {}) {
  const m = new THREE.Mesh(geo, material); m.position.set(x, y, z);
  if (o.ry) m.rotation.y = o.ry; if (o.rx) m.rotation.x = o.rx; if (o.rz) m.rotation.z = o.rz;
  if (o.s) m.scale.setScalar(o.s);
  m.castShadow = o.cast !== false; m.receiveShadow = o.receive !== false;
  parent.add(m); return m;
}
const BOX = (w, h, d) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0); return g; };
function instanced(geo, material, items, o = {}) {
  const im = new THREE.InstancedMesh(geo, material, Math.max(1, items.length));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  const anyColor = items.some(it => it.c !== undefined);
  items.forEach((it, i) => {
    p.set(it.x, it.y || 0, it.z); e.set(it.rx || 0, it.ry || 0, it.rz || 0); q.setFromEuler(e);
    const sc = it.s ?? 1; s.set(it.sx ?? sc, it.sy ?? sc, it.sz ?? sc); m4.compose(p, q, s); im.setMatrixAt(i, m4);
    if (anyColor) { c.set(it.c ?? 0xffffff); im.setColorAt(i, c); }
  });
  im.count = items.length;
  im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.castShadow = o.cast !== false; im.receiveShadow = o.receive !== false;
  im.computeBoundingSphere();
  return im;
}
function bush(r = 1, detail = 1, jit = .12) {
  // pixar cut: soft rounded blobs instead of faceted rocks
  const g = new THREE.SphereGeometry(r, 12, 9), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, k = 1 + jit * (Math.sin(x * 4.1 + y * 2.3) + Math.sin(z * 3.7 - y * 3.1)) * .5;
    p.setXYZ(i, x * r * k, y * r * k, z * r * k);
  }
  g.computeVertexNormals(); return g;
}
function mergeGeos(list) {
  // list of BufferGeometry (indexed or not) with position/normal and optional uv/color
  let pos = [], nor = [], colr = [], uvs = [], idx = [], off = 0, hasColor = list.every(g => g.attributes.color), hasUv = list.some(g => g.attributes.uv);
  for (const g of list) {
    if (!g.attributes.normal) g.computeVertexNormals();
    const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); if (hasColor) colr.push(c.getX(i), c.getY(i), c.getZ(i)); if (hasUv) { if (u) uvs.push(u.getX(i), u.getY(i)); else uvs.push(0, 0); } }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + off);
    else for (let i = 0; i < p.count; i++) idx.push(i + off);
    off += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  if (hasColor) out.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  if (hasUv) out.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  out.setIndex(idx); return out;
}
// Merge every static mesh under root that shares a material into one mesh (far fewer draw calls).
// Anything flagged userData.dynamic (or inside such a group) is left alone.
function bake(root) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), bins = new Map(), drop = [];
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || o === root) return;
    for (let q = o; q && q !== root; q = q.parent) if (q.userData.dynamic) return;
    const key = o.material.uuid + '|' + o.castShadow + o.receiveShadow + '|' + o.renderOrder + '|' + o.visible;
    if (!bins.has(key)) bins.set(key, { m: o.material, cast: o.castShadow, rec: o.receiveShadow, ro: o.renderOrder, geos: [] });
    const g = o.geometry.clone(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    bins.get(key).geos.push(g); drop.push(o);
  });
  drop.forEach(o => o.parent.remove(o));
  bins.forEach(b => { const m = new THREE.Mesh(b.geos.length > 1 ? mergeGeos(b.geos) : b.geos[0], b.m); m.castShadow = b.cast; m.receiveShadow = b.rec; m.renderOrder = b.ro; root.add(m); });
  return root;
}
// ---------------------------------------------------------------------------
// Part 2: Sri Harmandir Sahib, Digambar Jain Bada Mandir, gardens, bridge, ground.
// ---------------------------------------------------------------------------
const GT = { x: -40, z: -24 };           // Golden Temple centre
const POOL = { x0: -58, x1: -22, z0: -44, z1: -4, y: -.2 };
const JT = { x: 40, z: -27 };            // Jain temple centre
const GS = 1.3, JS = 1.15;               // temple scales
const CHAN = { x0: -4, x1: 4, z0: -84, z1: 9 };
const LOTUS = [{ x0: 29.5, x1: 36.5, z0: -11.5, z1: -7 }, { x0: 43.5, x1: 50.5, z0: -11.5, z1: -7 }];
const deckY = x => .3 + .95 * Math.cos(cl(Math.abs(x) / 8.4) * Math.PI / 2);

// ---------- Harmandir Sahib ----------
function buildGoldenTemple() {
  const G = new THREE.Group();
  const W = 12, D = 8, H1 = 4.2, H2 = 3.4, B = .5; // plan 3:2
  add(G, BOX(16, .7, 13), M.marble, 0, -.2, 0);
  // lower storey: white marble with pietra-dura
  add(G, BOX(W, H1, D), M.inlay, 0, B, 0);
  add(G, BOX(W + .3, .22, D + .3), M.marbleShade, 0, B, 0);
  // doorways on all four faces, gold framed
  const doorGeo = BOX(1.7, 2.9, .12), frameV = BOX(.2, 3.1, .22), frameH = BOX(2.1, .24, .22);
  const faces = [[0, D / 2, 0], [0, -D / 2, Math.PI], [W / 2, 0, Math.PI / 2], [-W / 2, 0, -Math.PI / 2]];
  faces.forEach(([x, z, ry]) => {
    const f = new THREE.Group(); f.position.set(x, B, z); f.rotation.y = ry; G.add(f);
    add(f, doorGeo, M.recess, 0, 0, .02);
    add(f, frameV, M.gold, -.95, 0, .06); add(f, frameV, M.gold, .95, 0, .06); add(f, frameH, M.gold, 0, 3.0, .06);
    // cusped arch head over the door
    add(f, new THREE.CylinderGeometry(.85, .85, .14, 20, 1, false, -Math.PI / 2, Math.PI), M.gold, 0, 2.9, .07, { rx: -Math.PI / 2 });
  });
  // gold cornice between storeys
  add(G, BOX(W + .6, .36, D + .6), M.gold, 0, B + H1, 0);
  add(G, BOX(W + .9, .12, D + .9), M.goldDark, 0, B + H1 + .36, 0);
  // upper storey: gold repousse
  const y2 = B + H1 + .48;
  add(G, BOX(W - .6, H2, D - .6), M.goldRep, 0, y2, 0);
  // jharokhas projecting from the upper storey
  const jh = new THREE.Group();
  const jhBox = BOX(1.3, 1.5, .7), jhWin = BOX(.8, 1.0, .1), jhRoof = domeGeo(.55, .7, 12, .15);
  const jhFaces = [[[-3.3, 0, 3.3], D / 2 - .3, 0], [[-3.3, 0, 3.3], -(D / 2 - .3), Math.PI], [[-1.6, 1.6], W / 2 - .3, Math.PI / 2], [[-1.6, 1.6], -(W / 2 - .3), -Math.PI / 2]];
  jhFaces.forEach(([xs, off, ry]) => xs.forEach(x => {
    const g = new THREE.Group(); g.rotation.y = ry;
    const p = new THREE.Vector3(x, 0, off).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0);
    g.position.set(ry === 0 || ry === Math.PI ? x : (ry > 0 ? off : off), y2 + .9, ry === 0 ? off : ry === Math.PI ? off : x);
    add(g, jhBox, M.gold, 0, 0, .25); add(g, jhWin, M.recess, 0, .2, .62); add(g, jhRoof, M.gold, 0, 1.5, .25);
    add(g, BOX(1.5, .12, .9), M.goldDark, 0, 1.5, .25);
    jh.add(g);
  }));
  G.add(jh);
  // roof slab
  const yR = y2 + H2;
  add(G, BOX(W + .1, .3, D + .1), M.gold, 0, yR, 0);
  add(G, BOX(W + .35, .1, D + .35), M.goldDark, 0, yR + .3, 0);
  // continuous parapet of fluted kiosks
  const kiosks = [], yK = yR + .4;
  for (let i = 0; i < 12; i++) { const x = -5.25 + i * (10.5 / 11); kiosks.push({ x, z: D / 2 - .25 }, { x, z: -D / 2 + .25 }); }
  for (let i = 1; i < 7; i++) { const z = -3.6 + i * (7.2 / 7); kiosks.push({ x: W / 2 - .25, z }, { x: -W / 2 + .25, z }); }
  const kBase = BOX(.46, .5, .46), kDome = domeGeo(.26, .42, 10, .2, 10), kTip = new THREE.ConeGeometry(.04, .28, 6);
  G.add(instanced(kBase, M.gold, kiosks.map(k => ({ ...k, y: yK }))));
  G.add(instanced(kDome, M.gold, kiosks.map(k => ({ ...k, y: yK + .5 }))));
  G.add(instanced(kTip, M.gold, kiosks.map(k => ({ ...k, y: yK + 1.02 }))));
  // four larger corner chhatris standing clear above the parapet
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => {
    const c = new THREE.Group(); c.position.set(sx * (W / 2 - .45), yK, sz * (D / 2 - .45)); G.add(c);
    add(c, BOX(1.05, .9, 1.05), M.gold, 0, 0, 0);
    const pil = new THREE.CylinderGeometry(.06, .07, 1.1, 8); pil.translate(0, .55, 0);
    [[.36, .36], [.36, -.36], [-.36, .36], [-.36, -.36]].forEach(([px, pz]) => add(c, pil, M.gold, px, .9, pz));
    add(c, BOX(1.25, .14, 1.25), M.gold, 0, 2.0, 0);
    add(c, domeGeo(.55, .95, 14, .2), M.gold, 0, 2.14, 0);
    add(c, kalashGeo(.55), M.gold, 0, 3.02, 0);
  });
  // square drum, set back, ringed by small domes
  const yD = yK;
  add(G, BOX(5.2, 1.7, 5.2), M.goldRep, 0, yD, 0);
  add(G, BOX(5.6, .2, 5.6), M.gold, 0, yD + 1.7, 0);
  const small = [];
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + Math.PI / 12; small.push({ x: Math.sin(a) * 2.45, z: Math.cos(a) * 2.45, y: yD + 1.9 }); }
  G.add(instanced(domeGeo(.42, .75, 12, .2, 10), M.gold, small));
  G.add(instanced(new THREE.ConeGeometry(.04, .4, 6), M.gold, small.map(p => ({ ...p, y: p.y + .9 }))));
  // the fluted gumbad
  const yG = yD + 1.9;
  const petals = [];
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; petals.push({ x: Math.sin(a) * 2.05, z: Math.cos(a) * 2.05, y: yG + .15, ry: a, rx: -.5, sx: .34, sy: .55, sz: .16 }); }
  G.add(instanced(new THREE.SphereGeometry(1, 10, 8), M.gold, petals));
  const gum = fluted(prof(v => {
    if (v < .12) return 1.9 + v / .12 * .35;
    if (v < .42) return 2.25 + .28 * Math.sin((v - .12) / .3 * Math.PI / 2);
    return 2.53 * Math.pow(Math.cos((v - .42) / .58 * Math.PI / 2), 1.15) + .06;
  }, 3.9, 30), 72, 24, .09, 2.4);
  add(G, gum, M.gold, 0, yG, 0);
  // spire and kalash
  const yS = yG + 3.9;
  add(G, new THREE.CylinderGeometry(.22, .34, .3, 16), M.gold, 0, yS + .1, 0);
  add(G, new THREE.SphereGeometry(.3, 16, 12), M.gold, 0, yS + .5, 0);
  add(G, kalashGeo(1.25), M.gold, 0, yS + .72, 0);
  add(G, new THREE.CylinderGeometry(.34, .02, .1, 16), M.gold, 0, yS + 1.55, 0);
  add(G, new THREE.ConeGeometry(.05, .9, 8), M.gold, 0, yS + 2.05, 0);
  G.userData.height = yS + 2.5;
  return bake(G);
}

function buildSarovar() {
  const G = new THREE.Group();
  const w = POOL.x1 - POOL.x0, d = POOL.z1 - POOL.z0, cx = (POOL.x0 + POOL.x1) / 2, cz = (POOL.z0 + POOL.z1) / 2;
  add(G, new THREE.PlaneGeometry(w, d), M.water, cx, POOL.y, cz, { rx: -Math.PI / 2, cast: false });
  // parikrama: marble walkway ring, its edge running down into the water
  const rim = 3.2, ry = -.4;
  add(G, BOX(w + rim * 2, .65, rim), M.marble, cx, ry, POOL.z0 - rim / 2);
  add(G, BOX(w + rim * 2, .65, rim), M.marble, cx, ry, POOL.z1 + rim / 2);
  add(G, BOX(rim, .65, d), M.marble, POOL.x0 - rim / 2, ry, cz);
  add(G, BOX(rim, .65, d), M.marble, POOL.x1 + rim / 2, ry, cz);
  // inlaid border stripe
  add(G, BOX(w + .8, .27, .4), M.sandstone, cx, 0, POOL.z1 + .3);
  add(G, BOX(w + .8, .27, .4), M.sandstone, cx, 0, POOL.z0 - .3);
  // causeway with gilded lamps and marble balustrade
  const cz0 = GT.z + 6.5 * GS, cz1 = POOL.z1, cl2 = cz1 - cz0;
  const rise = new THREE.Group(); G.add(rise);
  add(G, BOX(2.8, .5, cl2 + .4), M.marble, GT.x, -.2, (cz0 + cz1) / 2);
  add(rise, BOX(.25, .55, cl2), M.marbleShade, GT.x - 1.4, .5, (cz0 + cz1) / 2);
  add(rise, BOX(.25, .55, cl2), M.marbleShade, GT.x + 1.4, .5, (cz0 + cz1) / 2);
  const lamps = [];
  for (let i = 0; i <= 6; i++) { const z = cz0 + .8 + i * (cl2 - 1.6) / 6; lamps.push({ x: GT.x - 1.4, z }, { x: GT.x + 1.4, z }); }
  rise.add(instanced(new THREE.CylinderGeometry(.07, .1, 1.6, 8).translate(0, .8, 0), M.gold, lamps.map(l => ({ ...l, y: 1.05 }))));
  const lampHeads = instanced(new THREE.SphereGeometry(.16, 10, 8), M.lampGlow, lamps.map(l => ({ ...l, y: 2.75 })), { cast: false });
  rise.add(lampHeads); G.userData.lamps = lampHeads;
  rise.add(instanced(domeGeo(.2, .3, 8, .2, 8), M.gold, lamps.map(l => ({ ...l, y: 2.85 }))));
  // long low white marble arcades flanking the sarovar
  const arcade = (len, x, z, ry) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; rise.add(g);
    const tex = M.arcade.map.clone(); tex.needsUpdate = true; tex.repeat.set(len / 8, 1);
    const m2 = M.arcade.clone(); m2.map = tex;
    add(g, BOX(len, 4.4, 5), [M.marble, M.marble, M.marble, M.marble, m2, m2], 0, 0, 0);
    add(g, BOX(len + .4, .3, 5.4), M.marbleShade, 0, 4.4, 0);
    const mer = [], dom = [];
    for (let x2 = -len / 2 + .4; x2 <= len / 2 - .3; x2 += .8) mer.push({ x: x2, z: 2.5, y: 4.7 });
    for (let x2 = -len / 2 + 2; x2 <= len / 2 - 1.9; x2 += 4) dom.push({ x: x2, z: 1.2, y: 4.7 });
    g.add(instanced(BOX(.4, .45, .3), M.marble, mer));
    g.add(instanced(BOX(1.1, .7, 1.1), M.marble, dom));
    g.add(instanced(domeGeo(.52, .8, 12, .16, 10), M.marble, dom.map(p => ({ ...p, y: 5.4 }))));
    g.add(instanced(new THREE.ConeGeometry(.05, .5, 6), M.gold, dom.map(p => ({ ...p, y: 6.4 }))));
    return g;
  };
  arcade(46, cx - 1, POOL.z0 - rim - 3.2, 0);
  arcade(42, POOL.x0 - rim - 3.2, cz + 1, Math.PI / 2);
  // Nishan Sahib: tall slim pole, saffron flag, standing clear
  const ns = new THREE.Group(); ns.position.set(-13, 0, -52); rise.add(ns);
  add(ns, BOX(1.6, .8, 1.6), M.marble, 0, 0, 0);
  add(ns, new THREE.CylinderGeometry(.12, .2, 20, 10).translate(0, 10, 0), M.saffron, 0, .8, 0);
  add(ns, new THREE.ConeGeometry(.22, .9, 8), M.gold, 0, 21.2, 0);
  const flagGeo = new THREE.BufferGeometry();
  const FW = 12, FH = 6, fpos = [], fidx = [];
  for (let i = 0; i <= FW; i++) for (let j = 0; j <= FH; j++) { const u = i / FW, v = j / FH; fpos.push(u * 4.4, (v - .5) * 2.6 * (1 - u), 0); }
  for (let i = 0; i < FW; i++) for (let j = 0; j < FH; j++) { const a = i * (FH + 1) + j; fidx.push(a, a + FH + 1, a + 1, a + 1, a + FH + 1, a + FH + 2); }
  flagGeo.setAttribute('position', new THREE.Float32BufferAttribute(fpos, 3)); flagGeo.setIndex(fidx); flagGeo.computeVertexNormals();
  const flag = add(ns, flagGeo, M.saffron, 0, 19.2, 0); flag.userData.dynamic = true;
  G.userData.flags = [flag]; G.userData.rise = rise; rise.userData.dynamic = true;
  bake(rise); rise.userData.dynamic = true; bake(G);
  return G;
}

// ---------- Digambar Jain Bada Mandir ----------
function shikhara(h, r) {
  const g = new THREE.Group();
  add(g, fluted(prof(() => r * 1.04, h * .12, 2), 48, 24, .07, 1), M.jain, 0, 0, 0);
  add(g, new THREE.CylinderGeometry(r * 1.12, r * 1.12, h * .025, 32), M.jainShade, 0, h * .12, 0);
  const body = fluted(prof(v => r * (1 - .7 * Math.pow(v, 1.3)) * (1 + .08 * Math.sin(v * Math.PI)) * (1 - .025 * (Math.floor(v * 9) % 2)), h * .72, 36, h * .12 + h * .025), 64, 20, .2, 2.6);
  add(g, body, M.jain, 0, 0, 0);
  const yA = h * .865;
  add(g, new THREE.CylinderGeometry(r * .26, r * .3, h * .03, 20), M.jain, 0, yA, 0);
  add(g, fluted(prof(v => r * .46 * Math.sin(Math.PI * (.1 + .8 * v)), r * .34, 12), 40, 28, .2, 1), M.jain, 0, yA + h * .03, 0);
  add(g, kalashGeo(r * .62), M.gold, 0, yA + h * .03 + r * .34, 0);
  g.userData.top = yA + h * .03 + r * .34 + r * .62;
  return g;
}
function buildJainTemple() {
  const G = new THREE.Group();
  const L = 30, Dp = 11;
  add(G, BOX(L + 2, .8, Dp + 2), M.jainShade, 0, 0, 0);
  // front steps
  for (let i = 0; i < 3; i++) add(G, BOX(4.4 - i * .4, .27 * (i + 1), .7), M.jain, 0, 0, Dp / 2 + 1.35 - i * .7);
  // verandah: back wall, floor, front arcade wall with arched openings
  add(G, BOX(L, 4.2, Dp - 3), M.jain, 0, .8, -1.5);
  add(G, BOX(2.4, 2.4, .1), M.recess, 0, .8, Dp / 2 - 3 + .02);
  add(G, new THREE.CylinderGeometry(1.2, 1.2, .1, 20, 1, false, -Math.PI / 2, Math.PI), M.recess, 0, 3.2, Dp / 2 - 3 + .02, { rx: -Math.PI / 2 });
  const wall = new THREE.Shape(); wall.moveTo(-L / 2, 0); wall.lineTo(L / 2, 0); wall.lineTo(L / 2, 3.5); wall.lineTo(-L / 2, 3.5); wall.closePath();
  const bays = 15, bw = L / bays;
  for (let i = 0; i < bays; i++) {
    const cx = -L / 2 + (i + .5) * bw, hw = bw * .34, top = 2.3;
    const hole = new THREE.Path(); hole.moveTo(cx - hw, 0); hole.lineTo(cx + hw, 0); hole.lineTo(cx + hw, top); hole.absarc(cx, top, hw, 0, Math.PI, false); hole.lineTo(cx - hw, 0);
    wall.holes.push(hole);
  }
  const wallGeo = new THREE.ExtrudeGeometry(wall, { depth: .55, bevelEnabled: false });
  add(G, wallGeo, M.jain, 0, .8, Dp / 2 - .55);
  add(G, BOX(L, .08, 3), M.jainShade, 0, .8, Dp / 2 - 1.5);
  // flat roof and a plain merloned parapet
  add(G, BOX(L + .6, .38, Dp + .4), M.jain, 0, 4.3, 0);
  add(G, BOX(L + .9, .1, Dp + .7), M.jainShade, 0, 4.25, 0);
  const mer = [];
  for (let x = -L / 2; x <= L / 2 + .01; x += .75) mer.push({ x, z: Dp / 2 + .05 }, { x, z: -Dp / 2 - .05 });
  for (let z = -Dp / 2 + .75; z < Dp / 2; z += .75) mer.push({ x: L / 2 + .15, z }, { x: -L / 2 - .15, z });
  G.add(instanced(BOX(.38, .5, .38), M.jain, mer.map(m => ({ ...m, y: 4.68 }))));
  // a clustered skyline of spires, stepping down to the east
  const yR = 4.68;
  const spires = [[-4.2, -1.4, 19, 2.6], [-8.2, .2, 13.5, 1.85], [-.4, .3, 15, 2.05], [3.2, -1.2, 11.5, 1.65], [6.4, .5, 9.4, 1.4], [9.3, -.7, 7.6, 1.2], [11.8, .6, 6.2, 1.0], [-11.4, -1.2, 9.6, 1.35], [-6.0, 2.9, 8.2, 1.15], [1.6, 3.1, 7.1, 1.05]];
  let flags = [];
  spires.forEach(([x, z, h, r], i) => {
    const s = shikhara(h, r); s.position.set(x, yR, z); G.add(s);
    if (i === 0 || i === 2) {
      const top = yR + s.userData.top;
      add(G, new THREE.CylinderGeometry(.05, .06, 3.2, 6).translate(0, 1.6, 0), M.goldSoft, x, top - .2, z);
      const fg = new THREE.BufferGeometry(), p = [], idx = [], FW = 10, FH = 5;
      for (let a = 0; a <= FW; a++) for (let b = 0; b <= FH; b++) { const u = a / FW, v = b / FH; p.push(u * 2.2, (v - .5) * 1.3 * (1 - u * .95), 0); }
      for (let a = 0; a < FW; a++) for (let b = 0; b < FH; b++) { const k = a * (FH + 1) + b; idx.push(k, k + FH + 1, k + 1, k + 1, k + FH + 1, k + FH + 2); }
      fg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); fg.setIndex(idx); fg.computeVertexNormals();
      const fm = add(G, fg, M.saffron, x, top + 2.4, z); fm.userData.dynamic = true; flags.push(fm);
    }
  });
  G.userData.flags = flags;
  return bake(G);
}

// ---------- gardens ----------
const C = {
  marigold: 0xF08A1C, marigold2: 0xF6B42A, mustard: 0xE9C22E, rose: 0xB8203A, rosePink: 0xE58CA0,
  white: 0xF7F3EA, bone: 0xEDE6D6, blush: 0xF3D9D2, leaf: 0x587F3E, leafDark: 0x3F6433, leafLight: 0x7A9A4E,
  cypress: 0x3C5E3C, topiary: 0x4E7A3C, poplar: 0x8AA35A, sheesham: 0x5E7E3A, mango: 0x2F5A2E, neem: 0x6F8F42
};
function lawn(parent, x0, x1, z0, z1, material = M.lawn, y = .03) {
  add(parent, new THREE.PlaneGeometry(x1 - x0, z1 - z0), material, (x0 + x1) / 2, y, (z0 + z1) / 2, { rx: -Math.PI / 2, cast: false });
}
function hedgeRun(list, x0, z0, x1, z1, h = .6, w = .5) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  list.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, y: 0, sx: w, sy: h, sz: len, ry: Math.atan2(x1 - x0, z1 - z0) });
}
function flowerBed(list, x0, x1, z0, z1, step, colors, y = .18, s = .2) {
  for (let x = x0; x <= x1; x += step) for (let z = z0; z <= z1; z += step) {
    list.push({ x: x + rr(-step * .3, step * .3), z: z + rr(-step * .3, step * .3), y: y + rr(0, .08), s: s * rr(.8, 1.25), c: colors[Math.floor(rnd() * colors.length)] });
  }
}
function broadTree(trees, x, z, s = 1, colr = C.sheesham) {
  trees.push({ x, z, s, ry: rr(0, TAU), c: colr });
  for (let i = 1; i < 15; i++) rnd();   // the old crowns drew 15 numbers: keeps everything planted later in its place
}
function buildGardens() {
  seed(101);
  const G = new THREE.Group();
  const west = new THREE.Group(), east = new THREE.Group(), mid = new THREE.Group(), fixed = new THREE.Group();
  G.add(west, east, mid, fixed);
  const hedges = [], topiary = [], flowers = [], cypress = [], trees = [], pads = [], lotus = [];
  // ---- paths ----
  add(mid, BOX(29.6, .06, 2.4), M.paving, -25.4, 0, .3, { cast: false });         // west path to bridge
  add(mid, BOX(30.8, .06, 2.4), M.paving, 25.8, 0, .3, { cast: false });                   // east path to bridge
  add(east, BOX(2.4, .06, 20.2), M.paving, JT.x, 0, -8.6, { cast: false });                 // Jain central path
  // ---- WEST: Amritsar. Abundant, warm, formal rows ----
  lawn(west, -18.6, -6, -46, -1.2, M.lawn);
  lawn(west, -64, -6, 1.6, 13, M.lawn);
  // marigold beds along the path
  flowerBed(flowers, -56, -9, 2.1, 3.6, .55, [C.marigold, C.marigold2, C.marigold], .16, .2);
  hedgeRun(hedges, -57, 1.8, -9, 1.8, .45, .35); hedgeRun(hedges, -57, 4, -9, 4, .45, .35);
  // rose beds and mustard strip in front
  flowerBed(flowers, -56, -9, 5.4, 6.6, .6, [C.rose, C.rosePink, C.rose, C.white], .3, .19);
  flowerBed(flowers, -56, -9, 8.6, 10.4, .55, [C.mustard, C.mustard, C.marigold2], .22, .17);
  hedgeRun(hedges, -57, 7.6, -9, 7.6, .5, .4); hedgeRun(hedges, -57, 11.4, -9, 11.4, .5, .4);
  for (let x = -55; x <= -10; x += 3) topiary.push({ x, z: 7.6, y: .95, s: .62, c: C.topiary });
  // east of the sarovar: ordered rows of broad kikar/sheesham over rose and marigold beds
  for (let z = -42; z <= -8; z += 6.8) { broadTree(trees, -14.6, z, .95); broadTree(trees, -9.2, z + 3.4, .85, C.leaf); }
  for (let z = -44; z <= -3; z += 2.2) { topiary.push({ x: -17.4, z, y: .8, s: .55, c: C.topiary }); }
  flowerBed(flowers, -12.4, -11.2, -44, -3, .5, [C.marigold, C.marigold2], .16, .18);
  flowerBed(flowers, -7.4, -6.4, -44, -3, .5, [C.rose, C.rosePink], .2, .18);
  // behind the arcades: a broad dark canopy for depth
  for (let x = -66; x <= -14; x += 7) broadTree(trees, x, -60 + rr(-1, 1), 1.15, C.leafDark);
  for (let z = -50; z <= 6; z += 7) broadTree(trees, -74 + rr(-1, 1), z, 1.1, C.leafDark);
  // ---- MIDDLE: Mughal channel garden ----
  lawn(mid, -6, -4, -84, 9, M.lawnDeep); lawn(mid, 4, 6, -84, 9, M.lawnDeep);
  add(fixed, BOX(.6, .8, CHAN.z1 - CHAN.z0), M.sandstone, CHAN.x0 - .3, -.5, (CHAN.z0 + CHAN.z1) / 2);
  add(fixed, BOX(.6, .8, CHAN.z1 - CHAN.z0), M.sandstone, CHAN.x1 + .3, -.5, (CHAN.z0 + CHAN.z1) / 2);
  add(fixed, BOX(CHAN.x1 - CHAN.x0 + 1.2, .8, .6), M.sandstone, 0, -.5, CHAN.z1 + .3);
  add(fixed, new THREE.PlaneGeometry(CHAN.x1 - CHAN.x0, CHAN.z1 - CHAN.z0), M.water, 0, -.35, (CHAN.z0 + CHAN.z1) / 2, { rx: -Math.PI / 2, cast: false });
  for (let z = -80; z <= -6; z += 5) { cypress.push({ x: -5.2, z, y: 0, s: 1 }, { x: 5.2, z, y: 0, s: 1 }); }
  // ---- EAST: Meerut. Disciplined, gridded, green and white ----
  lawn(east, 22, 58, -19, 6, M.lawn);
  const beds = [[25.5, 37.2], [42.8, 54.5]];
  beds.forEach(([x0, x1]) => {
    hedgeRun(hedges, x0, -17, x1, -17); hedgeRun(hedges, x0, -1.8, x1, -1.8);
    hedgeRun(hedges, x0, -17, x0, -1.8); hedgeRun(hedges, x1, -17, x1, -1.8);
    lawn(east, x0 + .4, x1 - .4, -16.6, -2.2, M.lawnDeep, .05);
    // white and pale blooms in exact rows
    for (let x = x0 + 1; x <= x1 - 1; x += .9) { [-15.6, -14.8, -3.2, -4.0].forEach(z => flowers.push({ x, z, y: .2, s: .17, c: [C.white, C.bone, C.blush][Math.round((x * 10)) % 3] })); }
    for (let x = x0 + 1.2; x <= x1 - 1.2; x += 2.3) { topiary.push({ x, z: -13.2, y: .72, s: .5, c: C.topiary }, { x, z: -5.4, y: .72, s: .5, c: C.topiary }); }
  });
  // topiary allee along the central path
  for (let z = -17; z <= 0; z += 2.4) topiary.push({ x: JT.x - 2.1, z, y: .9, s: .7, c: C.topiary }, { x: JT.x + 2.1, z, y: .9, s: .7, c: C.topiary });
  // slim cypress rows on the perimeter
  for (let z = -19; z <= 5; z += 3) cypress.push({ x: 22.6, z, y: 0, s: 1.05 }, { x: 57.4, z, y: 0, s: 1.05 });
  for (let x = 24; x <= 56; x += 3.2) cypress.push({ x, z: -40, y: 0, s: 1.15 });
  // hedged path to the bridge with evenly spaced topiary
  hedgeRun(hedges, 11, -1.3, 37.5, -1.3, .5, .4); hedgeRun(hedges, 11, 1.9, 37.5, 1.9, .5, .4);
  for (let x = 15; x <= 36; x += 3) topiary.push({ x, z: -2.4, y: .8, s: .55, c: C.topiary }, { x, z: 3.1, y: .8, s: .55, c: C.topiary });
  lawn(east, 6, 22, -14, 6, M.lawn);
  for (let x = 8; x <= 20; x += 4) for (let z = -12; z <= -5; z += 3.5) topiary.push({ x, z, y: .9, s: .7, c: C.topiary });
  // lotus pools
  LOTUS.forEach(p => {
    add(east, BOX(p.x1 - p.x0 + .8, .3, p.z1 - p.z0 + .8), M.jain, (p.x0 + p.x1) / 2, 0, (p.z0 + p.z1) / 2, { cast: false });
    add(east, new THREE.PlaneGeometry(p.x1 - p.x0, p.z1 - p.z0), M.water, (p.x0 + p.x1) / 2, .32, (p.z0 + p.z1) / 2, { rx: -Math.PI / 2, cast: false });
    for (let x = p.x0 + .8; x < p.x1 - .5; x += 1.3) for (let z = p.z0 + .8; z < p.z1 - .5; z += 1.4) {
      pads.push({ x: x + rr(-.2, .2), z: z + rr(-.2, .2), y: .36, s: .46, c: 0x4F8F42 });
      if (rnd() > .35) lotus.push({ x: x + rr(-.2, .2), z: z + rr(-.2, .2), y: .4, s: .3 });
    }
  });
  // behind the Jain temple: evenly spaced dark green
  for (let x = 20; x <= 62; x += 5) cypress.push({ x, z: -44, y: 0, s: 1.3 });
  for (let x = 22; x <= 60; x += 7) broadTree(trees, x + 2, -50, 1.15, C.leafDark);
  // ---- FOREGROUND: west, abundant beds and broad trees ----
  hedgeRun(hedges, -74, 13.4, -8, 13.4, .5, .4); hedgeRun(hedges, -74, 18.6, -8, 18.6, .5, .4);
  flowerBed(flowers, -73, -9, 14.2, 15.6, .55, [C.marigold, C.marigold2], .16, .2);
  flowerBed(flowers, -73, -9, 16.4, 17.8, .6, [C.rose, C.rosePink, C.white], .28, .19);
  for (let x = -72; x <= -9; x += 3) topiary.push({ x, z: 18.6, y: .95, s: .62, c: C.topiary });
  flowerBed(flowers, -73, -9, 20, 22.6, .6, [C.mustard, C.mustard, C.marigold2], .22, .17);
  for (let x = -68; x <= -12; x += 9) broadTree(trees, x, 27.5, 1.05, C.sheesham);
  // ---- FOREGROUND: east, an even grid of clipped spheres and white blooms ----
  for (let x = 20; x <= 76; x += 3.6) for (let z = 11; z <= 23; z += 4) topiary.push({ x, z, y: .8, s: .58, c: C.topiary });
  for (let x = 20; x <= 76; x += .9) [13, 17, 21].forEach(z => flowers.push({ x, z, y: .2, s: .17, c: [C.white, C.bone, C.blush][Math.round(x * 10) % 3] }));
  hedgeRun(hedges, 19, 9.2, 77, 9.2, .5, .4); hedgeRun(hedges, 19, 24.8, 77, 24.8, .5, .4);
  for (let x = 20; x <= 76; x += 5.6) cypress.push({ x, z: 27.5, y: 0, s: 1.05 });

  // ---- planting (w91_nature.js) ----
  natPlantHedges(G, hedges); natPlantBalls(G, topiary); natPlantFlowers(G, flowers); natPlantCypress(G, cypress); natPlantTrees(G, trees);
  // lotuses drifting near the bridge ends of the channel, clear of the couple's reflection
  [[-3.1, 3.2], [3.2, 2.6], [-2.6, 6.4], [3, 6.9], [-3.3, -3.4], [3.1, -4.2], [-2.9, -8], [3.3, -9.5], [-3.2, -15], [2.8, -17]].forEach(([x, z], i) => {
    [[0, 0, .5], [.62, .5, .36], [-.3, .8, .3]].forEach(([dx, dz, k]) => pads.push({ x: x + dx * -Math.sign(x), y: -.31, z: z + dz, s: k, c: 0x4F8F42 }));
    lotus.push({ x: x + .1, y: -.28, z: z + .1, s: i % 3 ? .3 : .38 }); if (i % 2) lotus.push({ x: x - .5 * Math.sign(x), y: -.3, z: z + .75, s: .2 });
  });
  natPlantLotus(G, pads, lotus);
  const spot = (x0, x1, z0, z1) => () => ({ x: rr(x0, x1), z: rr(z0, z1) }), side = (x0, x1, z0, z1) => () => ({ x: rr(x0, x1) * (rnd() > .5 ? 1 : -1), z: rr(z0, z1) });
  natPlantGrass(G, 1500, side(4.7, 8.2, 1.8, 9.4)); natPlantGrass(G, 1500, side(4.7, 8.2, -16, -1.8)); natPlantGrass(G, 1300, spot(-8, 6, 9.8, 24));
  natPlantGrass(G, 300, spot(-18.4, -11.5, -3, -1.1)); natPlantGrass(G, 500, spot(11, 38, -1.05, -.75), .22); natPlantGrass(G, 500, spot(18.5, 27, 2.5, 8.8));
  G.userData = { west, east, mid, fixed };
  [west, east, mid, fixed].forEach(bake);
  return G;
}

// ---------- bridge ----------
function buildBridge() {
  const G = new THREE.Group();
  const N = 12, span = 16.8, sw = span / N;
  const segs = [];
  const deckGeo = new THREE.BoxGeometry(sw + .02, .35, 3.2);
  const jGeo = new THREE.PlaneGeometry(sw, .8);
  const railGeo = new THREE.BoxGeometry(sw + .02, .12, .22);
  const postGeo = BOX(.22, 1.05, .22);
  for (let i = 0; i < N; i++) {
    const x = -span / 2 + (i + .5) * sw, y = deckY(x), slope = Math.atan2(deckY(x + .01) - deckY(x - .01), .02);
    const s = new THREE.Group(); s.userData.home = new THREE.Vector3(x, y, 0); s.userData.rot = slope;
    add(s, deckGeo, M.sandstone, 0, -.17, 0);
    [1.45, -1.45].forEach(z => {
      add(s, jGeo, M.jaali, 0, .45, z, { cast: true });
      add(s, railGeo, M.marble, 0, .9, z); add(s, railGeo, M.marble, 0, .03, z);
    });
    add(s, postGeo, M.marble, -sw / 2, 0, 1.45); add(s, postGeo, M.marble, -sw / 2, 0, -1.45);
    if (i % 2 === 1) {
      [1.45, -1.45].forEach(z => {
        add(s, new THREE.CylinderGeometry(.04, .05, .5, 6), M.gold, -sw / 2, 1.3, z);
        const lamp = add(s, new THREE.SphereGeometry(.12, 10, 8), M.lampGlow.clone(), -sw / 2, 1.6, z, { cast: false });
        s.userData.lamps = (s.userData.lamps || []).concat(lamp);
        add(s, domeGeo(.13, .18, 8, .2, 6), M.gold, -sw / 2, 1.66, z);
      });
    }
    s.rotation.z = slope; s.position.copy(s.userData.home);
    s.userData.order = Math.min(i, N - 1 - i);
    G.add(s); segs.push(s); bake(s);
  }
  // abutment ramps
  [-1, 1].forEach(sx => add(G, BOX(2.2, .3, 3.2), M.sandstone, sx * 9.4, 0, 0));
  // domed chhatri pavilions at each end
  const chh = [];
  [-1, 1].forEach(sx => {
    const c = new THREE.Group(); c.position.set(sx * 10.9, 0, 0); G.add(c); chh.push(c);
    add(c, BOX(3.4, .4, 3.4), M.marble, 0, 0, 0);
    const pil = new THREE.CylinderGeometry(.13, .16, 2.9, 10); pil.translate(0, 1.45, 0);
    [[1.35, 1.35], [1.35, -1.35], [-1.35, 1.35], [-1.35, -1.35]].forEach(([px, pz]) => add(c, pil, M.marble, px, .4, pz));
    add(c, BOX(3.9, .22, 3.9), M.marbleShade, 0, 3.3, 0);
    add(c, BOX(3.3, .5, 3.3), M.marble, 0, 3.52, 0);
    add(c, domeGeo(1.35, 1.9, 16, .16, 14), M.marble, 0, 4.0, 0);
    add(c, kalashGeo(1.0), M.gold, 0, 5.85, 0);
  });
  chh.forEach(bake);
  G.userData = { segs, chh };
  return G;
}

// ---------- ground with holes for the water ----------
function buildGround() {
  const Z = { x0: -104, x1: 104, z0: -92, z1: 52 };
  let rects = [Z, { x0: -1400, x1: 1400, z0: -1400, z1: Z.z0 }, { x0: -1400, x1: 1400, z0: Z.z1, z1: 1400 }, { x0: -1400, x1: Z.x0, z0: Z.z0, z1: Z.z1 }, { x0: Z.x1, x1: 1400, z0: Z.z0, z1: Z.z1 }];
  const holes = [POOL, CHAN, ...LOTUS]; const tc = new THREE.Color();
  holes.forEach(h => {
    const out = [];
    rects.forEach(r => {
      if (h.x1 <= r.x0 || h.x0 >= r.x1 || h.z1 <= r.z0 || h.z0 >= r.z1) { out.push(r); return; }
      if (h.x0 > r.x0) out.push({ x0: r.x0, x1: h.x0, z0: r.z0, z1: r.z1 });
      if (h.x1 < r.x1) out.push({ x0: h.x1, x1: r.x1, z0: r.z0, z1: r.z1 });
      const ix0 = Math.max(r.x0, h.x0), ix1 = Math.min(r.x1, h.x1);
      if (h.z0 > r.z0) out.push({ x0: ix0, x1: ix1, z0: r.z0, z1: h.z0 });
      if (h.z1 < r.z1) out.push({ x0: ix0, x1: ix1, z0: h.z1, z1: r.z1 });
    });
    rects = out;
  });
  const base = col(0x5FA046), dust = col(0x74B052), green = col(0x58983F), lawnC = col(0x6CB24A), lawnD = col(0x55A040), c = new THREE.Color();
  const inZ = r => r.x0 >= Z.x0 - .01 && r.x1 <= Z.x1 + .01 && r.z0 >= Z.z0 - .01 && r.z1 <= Z.z1 + .01;
  const geos = rects.map(r => {
    const w = r.x1 - r.x0, d = r.z1 - r.z0;
    const cell = inZ(r) ? 4 : 24;
    const g = new THREE.PlaneGeometry(w, d, Math.min(160, Math.max(1, Math.ceil(w / cell))), Math.min(160, Math.max(1, Math.ceil(d / cell))));
    g.rotateX(-Math.PI / 2); g.translate((r.x0 + r.x1) / 2, 0, (r.z0 + r.z1) / 2);
    const p = g.attributes.position, colors = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const n = .5 + .25 * Math.sin(x * .07 + z * .05) + .25 * Math.sin(x * .021 - z * .033 + 1.3);
      c.copy(base).lerp(green, ss(260, 60, z) * ss(-40, 60, z) * .5 + .15 * n);
      c.lerp(dust, ss(360, 560, z) * .8 + .1 * n);
      const gz = ss(-96, -84, x) * ss(96, 84, x) * ss(-86, -74, z) * ss(44, 34, z);
      if (gz > 0) { tc.copy(lawnC).lerp(lawnD, .5 + .5 * Math.sin(x * .9) * Math.sin(z * .7)); c.lerp(tc, gz); }
      colors.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return g;
  });
  const m = new THREE.Mesh(mergeGeos(geos), M.earth);
  m.receiveShadow = true;
  return m;
}

Object.assign(C, { leaf: 0x4E9A3E, leafDark: 0x35803A, leafLight: 0x7DBA4E, cypress: 0x2F7A44, topiary: 0x44943C, poplar: 0x86B84E, sheesham: 0x58993C, mango: 0x2E7A34, neem: 0x6FAE44 });
// ---------------------------------------------------------------------------
// Part 3: the couple, the wedding car.
// ---------------------------------------------------------------------------
const LG = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 18);

function makePerson(kind, o = {}) {
  const groom = kind === 'groom';
  const G = new THREE.Group();
  const P = { kind };
  const cloth = groom ? pbSilk(0xFAF8F2, 0xFFF0D8, .72) : pbSilk(0xD8437C, 0xFF7FA0, .6);
  const trim = mat(0xD4A93A, { metalness: .7, roughness: .35 });
  const pant = mat(0xEDE7DA);
  const hips = new THREE.Group(); hips.position.y = o.seated ? .0 : .95; G.add(hips); P.hips = hips;
  if (!o.seated) {
    const legGeo = new THREE.CylinderGeometry(.075, .062, .88, 8); legGeo.translate(0, -.44, 0);
    const footGeo = new THREE.BoxGeometry(.12, .07, .25); footGeo.translate(0, -.9, .05);
    P.legs = [1, -1].map(s => {
      const l = new THREE.Group(); l.position.x = s * .1; hips.add(l);
      add(l, legGeo, groom ? pant : cloth); add(l, footGeo, trim);
      return l;
    });
    if (groom) {
      add(hips, LG([[.001, -.46], [.3, -.46], [.27, -.2], [.24, 0], [.001, .02]]), cloth, 0, 0, 0);
      add(hips, new THREE.TorusGeometry(.29, .025, 6, 24), trim, 0, -.44, 0, { rx: Math.PI / 2 });
    } else {
      // lehenga: wide flared skirt with a gold border
      P.skirt = add(hips, LG([[.001, -.94], [.64, -.94], [.6, -.8], [.46, -.45], [.3, -.12], [.2, .06], [.001, .08]]), cloth, 0, 0, 0);
      add(P.skirt, LG([[.645, -.93], [.63, -.8], [.61, -.8], [.625, -.93]]), trim, 0, 0, 0);
      add(P.skirt, new THREE.TorusGeometry(.5, .02, 6, 32), trim, 0, -.62, 0, { rx: Math.PI / 2 });
    }
  }
  // torso
  const torso = new THREE.Group(); hips.add(torso); P.torso = torso;
  if (groom) {
    add(torso, LG([[.001, 0], [.24, 0], [.22, .2], [.26, .44], [.2, .58], [.001, .6]]), cloth);
    add(torso, new THREE.TorusGeometry(.235, .04, 6, 24), mat(0x7A2E2E), 0, .05, 0, { rx: Math.PI / 2 }); // kamarband
    add(torso, new THREE.BoxGeometry(.03, .5, .015), trim, 0, .28, .25);                                // button placket
    [.14, .24, .34, .44, .52].forEach(y => add(torso, new THREE.SphereGeometry(.018, 8, 6), trim, 0, y, .262));
    add(torso, new THREE.CylinderGeometry(.075, .085, .06, 14), trim, 0, .6, 0);                     // bandhgala collar
    const mala = [];
    [0, 1, 2].forEach(k => { for (let i = 0; i <= 30; i++) { const u = i / 30, a2 = (u - .5) * 2.6; const r = .2 + k * .012; mala.push({ x: Math.sin(a2) * r * .72, y: .56 - (1 - Math.cos(a2 * .62)) * (.52 + k * .08), z: Math.cos(a2) * r + .05, s: 1 }); } });
    torso.add(instanced(new THREE.SphereGeometry(.011, 6, 4), mat(0xF7F2E8, { roughness: .25 }), mala, { cast: false }));
  } else {
    add(torso, LG([[.001, 0], [.2, 0], [.18, .18], [.22, .42], [.18, .56], [.001, .58]]), cloth);
    add(torso, new THREE.TorusGeometry(.19, .02, 6, 24), trim, 0, .02, 0, { rx: Math.PI / 2 });
  }
  if (o.seated) add(torso, BOX(.56, .22, .5), cloth, 0, -.18, .12);
  // arms
  const armGeo = new THREE.CylinderGeometry(.065, .058, .32, 8); armGeo.translate(0, -.16, 0);
  const foreGeo = new THREE.CylinderGeometry(.058, .05, .3, 8); foreGeo.translate(0, -.15, 0);
  const handGeo = new THREE.SphereGeometry(.058, 8, 6); handGeo.translate(0, -.33, 0);
  P.arms = [1, -1].map(s => {
    const sh = new THREE.Group(); sh.position.set(s * (groom ? .27 : .23), .54, 0); torso.add(sh);
    add(sh, armGeo, cloth);
    const el = new THREE.Group(); el.position.y = -.32; sh.add(el);
    add(el, foreGeo, groom ? cloth : M.skin); add(el, handGeo, M.skin);
    if (!groom) [-.05, -.1, -.14].forEach(y => add(el, new THREE.TorusGeometry(.062, .012, 5, 14), y > -.1 ? trim : mat(0xE0588E), 0, y - .1, 0, { rx: Math.PI / 2 }));
    return { sh, el, s };
  });
  // neck, head
  add(torso, new THREE.CylinderGeometry(.06, .07, .12, 8), M.skin, 0, .62, 0);
  const head = new THREE.Group(); head.position.y = .82; torso.add(head); P.head = head;
  add(head, new THREE.SphereGeometry(.16, 18, 14), M.skin);
  if (groom) {
    // beard and pagg
    add(head, new THREE.SphereGeometry(.163, 16, 10, 0, TAU, Math.PI * .63, Math.PI * .37), M.hair, 0, -.005, .014);
    add(head, new THREE.TorusGeometry(.05, .013, 5, 10, Math.PI), M.hair, 0, -.04, .148, { rz: Math.PI }); // moustache
    // Sikh dastar after the reference photo: dusty pink, tall, peaked at the front,
    // folds sweeping in V's from the forehead point down over the ears, gold kalgi and pearl strings
    const pink = pbSilk(0xEBB6BF, 0xFFE0E4, .62), pinkD = pbSilk(0xD99CA8, 0xFFE0E4, .62);
    const RX = .182, RZ = .205, YC = .3;
    // s: 0 at the crown centre, .6 at the shoulder of the dome, 1 at the lower edge
    const surf = (th, sv, out = 1) => {
      const c = Math.cos(th);
      const yb = c >= 0 ? lerp(-.055, .075, Math.pow(c, 1.5)) : lerp(-.055, -.1, -c);   // lower edge: above the brows, over the ears
      const ys = c >= 0 ? lerp(.17, .235, c) : lerp(.17, .14, -c);                        // top of the wall, highest at the front
      let rr, y;
      if (sv <= .6) { rr = Math.sin(sv / .6 * Math.PI / 2); y = ys + (YC - ys) * (1 - rr * rr) + .05 * Math.max(0, c) * rr * (1 - rr) * 4; }
      else { const t = (sv - .6) / .4; rr = 1 + .035 * t; y = lerp(ys, yb, t); }
      return new THREE.Vector3(Math.sin(th) * rr * RX * out, y, Math.cos(th) * rr * RZ * out);
    };
    const TS = 56, PS = 26, tp = [], ti = [];
    for (let j = 0; j <= PS; j++) for (let i = 0; i <= TS; i++) { const v = surf(i / TS * TAU, j / PS); tp.push(v.x, v.y, v.z); }
    for (let j = 0; j < PS; j++) for (let i = 0; i < TS; i++) { const a = j * (TS + 1) + i, b = a + TS + 1; ti.push(a, b, a + 1, b, b + 1, a + 1); }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3)); tg.setIndex(ti); tg.computeVertexNormals();
    const dastar = new THREE.Group(); dastar.position.set(0, 0, -.012); head.add(dastar);
    add(dastar, tg, pink);
    // layered folds: each a V from the forehead point, falling toward the back
    [[.4, .24], [.5, .28], [.6, .3], [.7, .27], [.8, .2], [.9, .1]].forEach(([s0, ds], k) => {
      const pts = [];
      for (let i = 0; i <= 48; i++) { const th = -Math.PI + i / 48 * TAU; pts.push(surf(th, Math.min(.97, s0 + ds * Math.abs(th) / Math.PI), 1.01)); }
      add(dastar, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 96, .011, 5, true), k % 2 ? pinkD : pink);
    });
    // jewelled medallion low on the forehead fold, a tall kalgi rising from it, pearl strings to the sides
    const front = surf(0, .8, 1.04);
    add(dastar, new THREE.CylinderGeometry(.034, .034, .014, 18).rotateX(Math.PI / 2), trim, front.x, front.y, front.z);
    add(dastar, new THREE.SphereGeometry(.016, 10, 8), mat(0xEFF6F8, { metalness: .3, roughness: .1 }), front.x, front.y, front.z + .012);
    const kc = new THREE.CatmullRomCurve3([front.clone(), surf(0, .6, 1.07), surf(0, .3, 1.1), new THREE.Vector3(0, YC + .1, .05), new THREE.Vector3(0, YC + .13, -.01)]);
    add(dastar, new THREE.TubeGeometry(kc, 30, .012, 6, false), trim);
    add(dastar, new THREE.SphereGeometry(.017, 8, 6), trim, 0, YC + .13, -.01);
    const pearls = [];
    [0, 1, 2].forEach(k => [-1, 1].forEach(sd => {
      for (let i = 1; i <= 18; i++) {
        const u = i / 18, th = sd * u * 1.45, sv = .8 + u * (.06 + k * .05) + Math.sin(u * Math.PI) * (.04 + k * .03);
        const q = surf(th, Math.min(.99, sv), 1.04); pearls.push({ x: q.x, y: q.y, z: q.z, s: 1 });
      }
    }));
    dastar.add(instanced(new THREE.SphereGeometry(.008, 6, 4), mat(0xF7F2E8, { roughness: .25 }), pearls, { cast: false }));
  } else {
    add(head, new THREE.SphereGeometry(.1, 10, 8), M.hair, 0, .02, -.16);
    add(head, new THREE.SphereGeometry(.02, 8, 6), trim, 0, .13, .15); // maang tikka
    // dupatta over the head and down the back
    const dup = mat(0xEC7FA6, { roughness: .75, side: THREE.DoubleSide, transparent: true, opacity: .9 });
    add(head, new THREE.SphereGeometry(.185, 18, 12, Math.PI * .1, Math.PI * 1.8, 0, Math.PI * .52), dup, 0, .01, -.01, { ry: Math.PI });
    const back = new THREE.PlaneGeometry(.5, .9, 1, 6); back.translate(0, -.45, 0);
    const bp = back.attributes.position; for (let i = 0; i < bp.count; i++) { const y = bp.getY(i), x = bp.getX(i); bp.setZ(i, -.06 * Math.abs(y) - .12 * x * x); }
    back.computeVertexNormals();
    P.dupatta = add(head, back, dup, 0, .02, -.17);
    add(P.dupatta, new THREE.BoxGeometry(.5, .04, .01), trim, 0, -.88, -.02);
  }
  P.G = G;
  return P;
}
// pose: walk phase & amount, wave 0..1, namaste 0..1, t seconds
function posePerson(P, o) {
  const w = o.walk || 0, ph = o.phase || 0, wave = o.wave || 0, bow = o.bow || 0, nam = Math.max(o.namaste || 0, bow), t = o.t || 0, ws = o.waveSide || -1, hold = o.hold || 0, hs = o.holdSide || 1;
  if (P.legs) { P.legs[0].rotation.x = Math.sin(ph) * .5 * w; P.legs[1].rotation.x = -Math.sin(ph) * .5 * w; }
  if (P.skirt) P.skirt.rotation.z = Math.sin(ph) * .05 * w;
  P.hips.position.y = (P.legs ? .95 : 0) + Math.abs(Math.cos(ph)) * .035 * w;
  P.torso.rotation.y = Math.sin(ph) * .08 * w; P.torso.rotation.x = bow * .52;
  const breathe = Math.sin(t * 1.6) * .015;
  P.arms.forEach(({ sh, el, s }, i) => {
    // swing while walking
    let rx = -Math.sin(ph) * .4 * w * (i ? -1 : 1), rz = s * .12, ex = -.25 * w - .08;
    // namaste: forearms up, hands together at the chest
    rx = lerp(rx, -.62, nam); rz = lerp(rz, -s * .32, nam); ex = lerp(ex, -1.95, nam);
    // wave: right hand (s = -1) raised
    let ez = 0;
    // holding hands: the inner arm reaches across and down to meet the partner's
    if (s === hs && hold > 0) { rx = lerp(rx, -.18, hold); rz = lerp(rz, s * .34, hold); ex = lerp(ex, -.28, hold); }
    if (s === ws && wave > 0) { rx = lerp(rx, -.25, wave); rz = lerp(rz, s * 2.5, wave); ex = lerp(ex, -.35, wave); ez = Math.sin(t * 9) * .45 * wave; }
    sh.rotation.set(rx + breathe, 0, rz); el.rotation.set(ex, 0, ez);
  });
  P.head.rotation.x = lerp(0, .12, nam) + bow * .35 + Math.sin(t * .9) * .015;
  if (P.dupatta) P.dupatta.rotation.x = .12 + Math.sin(ph) * .05 * w + Math.sin(t * 1.3) * .02;
}

function catenary(a, b, sag, n) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push(new THREE.Vector3(lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t))); }
  return pts;
}
// ---------- the wedding car: a white luxury saloon, no maker's marks ----------
function rrect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
}
function buildCar() {
  const G = new THREE.Group();
  const body = pbPhys({ color: 0xFBFBF8, roughness: PB.lo ? .2 : .3, metalness: .1 });
  if (!PB.lo) { body.clearcoat = 1; body.clearcoatRoughness = .05; }
  const chrome = mat(0xE8E6E0, { metalness: 1, roughness: .14 });
  const black = mat(0x15161A, { roughness: .45, metalness: .3 });
  const tyre = mat(0x161514, { roughness: .9 });
  const rim = mat(0xD5D8DC, { metalness: 1, roughness: .22 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x1A232B, roughness: .05, metalness: .5, transparent: true, opacity: .4, depthWrite: false, side: THREE.DoubleSide });
  const seat = mat(0xB07A4A, { roughness: .6 });
  const HW = 1.05, SX = HW + .1;
  // side profile: long bonnet, low shoulder, short boot
  const s = new THREE.Shape();
  s.moveTo(-2.9, .46); s.lineTo(-2.38, .44);
  s.absarc(-1.8, .5, .58, Math.PI, 0, true); s.lineTo(1.22, .5);
  s.absarc(1.8, .5, .58, Math.PI, 0, true); s.lineTo(2.86, .46);
  s.quadraticCurveTo(3.0, .5, 3.0, .74); s.lineTo(2.98, 1.0);
  s.quadraticCurveTo(2.95, 1.1, 2.72, 1.12); s.lineTo(1.25, 1.22);
  s.lineTo(-2.0, 1.24); s.lineTo(-2.74, 1.2); s.quadraticCurveTo(-2.96, 1.17, -2.98, 1.02);
  s.lineTo(-2.99, .66); s.quadraticCurveTo(-2.98, .48, -2.9, .46);
  const bodyGeo = new THREE.ExtrudeGeometry(s, { depth: HW * 2, bevelEnabled: true, bevelThickness: .1, bevelSize: .09, bevelSegments: 5, curveSegments: 24 });
  bodyGeo.translate(0, 0, -HW); bodyGeo.rotateY(-Math.PI / 2);
  add(G, bodyGeo, body);
  // greenhouse: sweeping roof, pillars, glass
  const roof = new THREE.Shape(); roof.moveTo(-1.28, 1.82); roof.quadraticCurveTo(-.45, 1.9, .3, 1.82); roof.lineTo(.3, 1.87); roof.quadraticCurveTo(-.45, 1.95, -1.28, 1.87); roof.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roof, { depth: 1.9, bevelEnabled: true, bevelThickness: .07, bevelSize: .06, bevelSegments: 4 });
  roofGeo.translate(0, 0, -.95); roofGeo.rotateY(-Math.PI / 2);
  add(G, roofGeo, body);
  const pillar = (za, ya, zb, yb, x, m = black, w = .09) => {
    const len = Math.hypot(zb - za, yb - ya), g = new THREE.BoxGeometry(w, len, .12);
    const p = add(G, g, m, x, (ya + yb) / 2, (za + zb) / 2); p.rotation.x = Math.atan2(zb - za, yb - ya);
  };
  const sideGlass = (pts, x) => {
    const sh = new THREE.Shape(); pts.forEach((p, i) => i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1]));
    const g = new THREE.ShapeGeometry(sh); g.rotateY(-Math.PI / 2);
    const m = add(G, g, glass, x, 0, 0, { cast: false }); m.renderOrder = 5;
  };
  [-1, 1].forEach(sx => {
    const x = sx * 1.0;
    pillar(1.25, 1.24, .3, 1.84, x, body); pillar(-.42, 1.24, -.42, 1.86, x); pillar(-2.1, 1.24, -1.26, 1.84, x, body, .12);
    sideGlass([[1.2, 1.26], [.32, 1.8], [-.38, 1.84], [-.38, 1.26]], x * 1.01);
    sideGlass([[-.46, 1.26], [-.46, 1.84], [-1.24, 1.82], [-2.04, 1.26]], x * 1.01);
    add(G, BOX(.03, .035, 3.3), chrome, x * 1.02, 1.235, -.42);          // chrome beltline
    add(G, BOX(.03, .03, 1.62), chrome, x * 1.0, 1.845, -.47);           // chrome roof line
  });
  const screen = (za, ya, zb, yb, flip) => {
    const len = Math.hypot(zb - za, yb - ya), g = new THREE.PlaneGeometry(1.92, len);
    if (flip) g.rotateY(Math.PI);
    const m = add(G, g, glass, 0, (ya + yb) / 2, (za + zb) / 2, { cast: false });
    m.rotation.x = Math.atan2(zb - za, yb - ya); m.renderOrder = 5; return m;
  };
  screen(1.25, 1.24, .32, 1.83); screen(-2.12, 1.24, -1.27, 1.83, true);
  // interior: cognac leather
  [-.45, .45].forEach(x => add(G, BOX(.62, .9, .14), seat, x, .7, -.1));
  add(G, BOX(1.84, .85, .14), seat, 0, .7, -1.45);
  add(G, BOX(1.9, .12, .5), mat(0x2A2420), 0, 1.2, 1.0);
  add(G, BOX(1.9, .06, .6), mat(0x2A2420), 0, 1.24, -1.8);
  // wheels: five double-spoke alloys
  const wheels = [];
  const tyreGeo = new THREE.CylinderGeometry(.47, .47, .3, 28); tyreGeo.rotateZ(Math.PI / 2);
  const discGeo = new THREE.CylinderGeometry(.35, .35, .04, 28); discGeo.rotateZ(Math.PI / 2);
  const lipGeo = new THREE.TorusGeometry(.35, .025, 8, 28); lipGeo.rotateY(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(.03, .3, .042); spokeGeo.translate(0, .19, 0);
  [[1, 1.8], [-1, 1.8], [1, -1.8], [-1, -1.8]].forEach(([sx, z]) => {
    const w = new THREE.Group(); w.position.set(sx * (HW + .02), .47, z); w.userData.dynamic = true; G.add(w); wheels.push(w);
    add(w, tyreGeo, tyre);
    add(w, discGeo, black, sx * .13, 0, 0); add(w, lipGeo, rim, sx * .15, 0, 0);
    for (let k = 0; k < 5; k++) [-.15, .15].forEach(d => add(w, spokeGeo, rim, sx * .165, 0, 0, { rx: k / 5 * TAU + d }));
    add(w, new THREE.CylinderGeometry(.09, .09, .05, 16).rotateZ(Math.PI / 2), rim, sx * .17, 0, 0);
  });
  // face: tall twin kidney grille, slim laser lamps
  const headMat = new THREE.MeshStandardMaterial({ color: 0xF4F8FF, emissive: 0xE8F0FF, emissiveIntensity: .3, roughness: .1 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0x7A0C18, emissive: 0xFF1E2E, emissiveIntensity: .25, roughness: .3 });
  const blue = new THREE.MeshStandardMaterial({ color: 0x3A8DFF, emissive: 0x2A6DFF, emissiveIntensity: .6 });
  const ext = (sh, d) => new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 8 });
  [-.265, .265].forEach(x => {
    add(G, ext(rrect(.5, .52, .13), .06), chrome, x, .84, 3.05);
    add(G, new THREE.ShapeGeometry(rrect(.42, .44, .1)), black, x, .84, 3.115, { cast: false });
    for (let k = 0; k < 7; k++) add(G, new THREE.BoxGeometry(.02, .41, .02), chrome, x - .165 + k * .055, .84, 3.125, { cast: false });
  });
  [-.78, .78].forEach(x => {
    add(G, ext(rrect(.56, .14, .055), .05), mat(0x2A2F36, { metalness: .7, roughness: .25 }), x, 1.0, 3.03);
    [-.13, .13].forEach(d => add(G, ext(rrect(.2, .075, .035), .02), headMat, x + d, 1.0, 3.08, { cast: false }));
    add(G, new THREE.BoxGeometry(.5, .012, .02), blue, x, 1.052, 3.09, { cast: false });
    add(G, new THREE.ShapeGeometry(rrect(.5, .13, .05)), black, x, .56, 3.1, { cast: false });           // lower intakes
    add(G, new THREE.BoxGeometry(.52, .022, .03), chrome, x, .475, 3.1, { cast: false });                 // chrome air guide
    add(G, new THREE.BoxGeometry(.022, .16, .03), chrome, x + Math.sign(x) * .26, .55, 3.1, { cast: false });
    add(G, ext(rrect(.74, .11, .045), .04), tailMat, x * .86, 1.0, -3.12, { cast: false });               // slim tail lamps
    add(G, ext(rrect(.3, .09, .03), .04), chrome, x * .9, .5, -3.11, { cast: false });                    // exhaust finishers
  });
  add(G, new THREE.BoxGeometry(.6, .025, .03), chrome, 0, 1.0, -3.1, { cast: false });
  add(G, new THREE.BoxGeometry(1.5, .1, .05), black, 0, .47, -3.07, { cast: false });
  add(G, new THREE.ConeGeometry(.06, .16, 4).scale(.5, 1, 2), body, 0, 2.02, -1.1);                      // shark fin
  // flanks: door seams, handles, chrome sill and air breather, mirrors
  [-1, 1].forEach(sx => {
    const x = sx * (SX + .005);
    [1.18, -.42, -1.16].forEach(z => add(G, BOX(.012, .7, .02), black, x, .5, z, { cast: false }));
    add(G, BOX(.02, .035, 2.3), chrome, x, .54, 0, { cast: false });
    add(G, BOX(.02, .34, .035), chrome, x, .56, 1.1, { cast: false });
    add(G, BOX(.012, .012, 4.7), mat(0xD8D8D2), x, 1.1, -.2, { cast: false });
    [.15, -.95].forEach(z => add(G, BOX(.035, .04, .22), chrome, x + sx * .01, 1.06, z, { cast: false }));
    add(G, BOX(.1, .04, .1), black, sx * (SX - .04), 1.25, 1.06);
    add(G, new THREE.SphereGeometry(.13, 12, 10).scale(.7, .6, 1), body, sx * (SX + .1), 1.29, 1.04);
  });
  // number plates
  add(G, new THREE.PlaneGeometry(.86, .22), new THREE.MeshStandardMaterial({ map: plateTexture(), roughness: .5 }), 0, .56, 3.115, { cast: false });
  add(G, new THREE.PlaneGeometry(.94, .22), new THREE.MeshStandardMaterial({ map: plateTexture(true), roughness: .5 }), 0, .76, -3.1, { ry: Math.PI, cast: false });
  // marigold garlands over bonnet and roof, a rose heart, door-handle posies
  const fl = [], F = [0xF08A1C, 0xF08A1C, 0xF6B42A];
  const strand = (a, b, sag, n) => catenary(a, b, sag, n).forEach((p, i) => fl.push({ x: p.x, y: p.y, z: p.z, s: 1, c: F[i % 3] }));
  strand([1.0, 1.36, 1.25], [0, 1.26, 2.8], .08, 20); strand([-1.0, 1.36, 1.25], [0, 1.26, 2.8], .08, 20);
  strand([1.04, 1.34, 1.3], [1.02, 1.16, 2.9], .04, 14); strand([-1.04, 1.34, 1.3], [-1.02, 1.16, 2.9], .04, 14);
  strand([.9, 1.97, .2], [-.9, 1.97, -1.2], -.04, 22); strand([-.9, 1.97, .2], [.9, 1.97, -1.2], -.04, 22);
  [-1.0, 1.0].forEach(x => { for (let k = 0; k < 2; k++) { const z0 = .25 - k * .75; strand([x, 1.9, z0], [x, 1.9, z0 - .75], .2, 9); } });
  strand([1.02, 1.32, -2.85], [-1.02, 1.32, -2.85], .2, 26);
  for (let i = 0; i < 120; i++) {               // floral centrepiece on the roof
    const u = Math.acos(1 - rnd() * .95), v = rnd() * TAU, r = .3;
    fl.push({ x: Math.sin(u) * Math.cos(v) * r * 1.1, y: 1.97 + Math.cos(u) * r * .7, z: -.5 + Math.sin(u) * Math.sin(v) * r * 1.5, s: 1.2, c: [0xB8203A, 0xF3D0D6, 0xF7F3EA, 0xC0304A, 0xF6B42A][i % 5] });
  }
  [-1, 1].forEach(sx => { for (let k = 0; k < 3; k++) { const z0 = 1.2 - k * 1.3; catenary([sx * (SX + .04), 1.22, z0], [sx * (SX + .04), 1.22, z0 - 1.3], .18, 14).forEach((p, i) => fl.push({ x: p.x, y: p.y, z: p.z, s: .95, c: i % 2 ? 0xB8203A : 0xF7F3EA })); } });
  for (let i = 0; i < 80; i++) {
    const t = i / 80 * TAU, hx = 16 * Math.sin(t) ** 3, hz = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    const z = 2.0 + hz * .025; fl.push({ x: hx * .025, y: 1.36 - (z - 1.25) * .068, z, s: 1.3, c: i % 5 ? 0xB8203A : 0xF3D0D6 });
  }
  for (let x = -.28; x <= .28; x += .09) for (let z = -.2; z <= .2; z += .09) fl.push({ x, y: 1.36 - (.77 + z) * .068, z: 2.02 + z, s: 1.1, c: 0xC0304A });
  [-1.19, 1.19].forEach(x => [.15, -.95].forEach(z => { for (let k = 0; k < 5; k++) fl.push({ x: x + Math.sign(x) * .03, y: 1.1 + rr(-.04, .04), z: z + rr(-.06, .06), s: 1.1, c: [0xB8203A, 0xF6B42A, 0xF3F0E8][k % 3] }); }));
  G.add(instanced(new THREE.IcosahedronGeometry(.058, 1), M.flower, fl, { cast: false }));
  // ribbon streamers from the mirrors and the boot
  const ribbons = [];
  const ribMat = [mat(0xE0457A, { side: THREE.DoubleSide }), mat(0xB3202E, { side: THREE.DoubleSide }), mat(0xF7F1E6, { side: THREE.DoubleSide })];
  [[1.26, 1.3, 1.0], [-1.26, 1.3, 1.0], [.85, 1.26, -3.0], [-.85, 1.26, -3.0]].forEach((p, i) => {
    const g = new THREE.PlaneGeometry(.07, 1.1, 1, 10); g.translate(0, -.55, 0); g.rotateX(Math.PI / 2);
    const m = add(G, g, ribMat[i % 3], p[0], p[1], p[2], { cast: false });
    m.userData.base = g.attributes.position.array.slice(); m.userData.dynamic = true; ribbons.push(m);
  });
  // the couple in the back seat, a chauffeur in front
  const sg = makePerson('groom', { seated: true }), sb = makePerson('bride', { seated: true });
  sg.G.position.set(.45, 1.0, -1.0); sb.G.position.set(-.45, 1.0, -1.0); sg.G.scale.setScalar(.62); sb.G.scale.setScalar(.62);
  sg.G.userData.dynamic = sb.G.userData.dynamic = true; G.add(sg.G, sb.G);
  const drv = new THREE.Group(); drv.position.set(-.45, .98, .3); drv.scale.setScalar(.7); G.add(drv);
  add(drv, LG([[.001, 0], [.22, 0], [.24, .45], [.18, .56], [.001, .58]]), mat(0xF4F0E6), 0, 0, 0);
  add(drv, new THREE.SphereGeometry(.15, 12, 10), M.skin, 0, .78, 0);
  add(drv, new THREE.CylinderGeometry(.15, .16, .12, 12), mat(0xF4F0E6), 0, .92, 0);
  G.userData = { wheels, headMat, tailMat, ribbons, seated: [sg, sb], driver: drv };
  return bake(G);
}
// ---------------------------------------------------------------------------
// Part 4: sky, ridges, road and roadside, event stations, the map, petals.
// ---------------------------------------------------------------------------
function buildSky() {
  const u = {
    top: { value: col(0x9DBFD8) }, hor: { value: col(0xF4E3C3) }, bot: { value: col(0xC9B08A) },
    sunDir: { value: new THREE.Vector3(0, .5, 1) }, sunCol: { value: col(0xFFE2B0) }, sunAmt: { value: 1 }, moon: { value: 0 }
  };
  const m = new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 top, hor, bot, sunCol, sunDir; uniform float sunAmt, moon; varying vec3 vDir;
      void main(){ vec3 d = normalize(vDir); float h = d.y;
        vec3 c = h > 0.0 ? mix(hor, top, pow(smoothstep(0.0, 1.0, h), 0.55)) : mix(hor, bot, smoothstep(0.0, -0.2, h));
        float s = max(dot(d, normalize(sunDir)), 0.0);
        c += sunCol * (pow(s, 900.0) * 3.0 + pow(s, 14.0) * 0.28 + pow(s, 3.0) * 0.08) * sunAmt;
        c += vec3(0.85, 0.9, 1.0) * smoothstep(0.9993, 0.9996, s) * moon;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), m);
  sky.frustumCulled = false; sky.renderOrder = -10;
  // pixar cut: puffy clouds that ride with the sky
  seed(55);
  const puffs = [];
  for (let i = 0; i < 18; i++) {
    const az = rr(0, TAU), el = rr(.1, .42), R = 620, cx = Math.cos(az) * Math.cos(el) * R, cy = Math.sin(el) * R, cz = Math.sin(az) * Math.cos(el) * R, k = rr(.7, 1.4);
    for (let j = 0; j < 6; j++) { const u = (j - 2.5) * 30 * k, r = rr(26, 44) * k * (1 - Math.abs(j - 2.5) * .16); puffs.push({ x: cx - Math.sin(az) * u, y: cy + rr(-6, 10) * k, z: cz + Math.cos(az) * u, sx: r, sy: r * .6, sz: r }); }
  }
  const clouds = instanced(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), puffs, { cast: false, receive: false });
  clouds.frustumCulled = false; sky.add(clouds);
  // stars
  seed(77);
  const sp = [];
  for (let i = 0; i < 1600; i++) { const a = rr(0, TAU), y = Math.pow(rnd(), .7), r = Math.sqrt(1 - y * y); sp.push(Math.cos(a) * r * 850, y * 850 + 20, Math.sin(a) * r * 850); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xFFF6E6, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  stars.frustumCulled = false;
  return { sky, u, stars, clouds };
}

function buildRidges() {
  const G = new THREE.Group(), layers = [];
  seed(33);
  [[-180, 34, 1], [-240, 48, .8], [-320, 70, .6], [-420, 95, .45]].forEach(([z, amp, k], i) => {
    const s = new THREE.Shape(); const W = 1500; s.moveTo(-W / 2, -20);
    const ph = [rr(0, 6), rr(0, 6), rr(0, 6)];
    for (let x = -W / 2; x <= W / 2; x += 12) {
      const y = amp * (.45 + .3 * Math.sin(x * .006 + ph[0]) + .18 * Math.sin(x * .017 + ph[1]) + .07 * Math.sin(x * .05 + ph[2]));
      s.lineTo(x, y);
    }
    s.lineTo(W / 2, -20); s.closePath();
    const m = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, depthWrite: true });
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(s), m); mesh.position.set(0, -2, z); mesh.userData.k = k;
    G.add(mesh); layers.push(mesh);
  });
  G.userData.layers = layers;
  return G;
}

// ---------- road ----------
const STATION_S = [150, 262, 374, 486];
function buildRoad() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(12.5, 0, 5.2), new THREE.Vector3(12.5, 0, 15.5), new THREE.Vector3(10, 0, 28.5), new THREE.Vector3(6, 0, 43.5),
    new THREE.Vector3(5, 0, 63), new THREE.Vector3(5, 0, 200), new THREE.Vector3(5, 0, 900)], false, 'centripetal');
  const L = curve.getLength();
  const at = s => { const u = cl(s / L); const p = curve.getPointAt(u), t = curve.getTangentAt(u); return { p, t, l: new THREE.Vector3(t.z, 0, -t.x) }; };
  const G = new THREE.Group();
  // ribbon
  const N = 700, pos = [], uv = [], idx = [], hw = 4.0;
  for (let i = 0; i <= N; i++) {
    const s = i / N * L, { p, l } = at(s);
    pos.push(p.x + l.x * hw, .05, p.z + l.z * hw, p.x - l.x * hw, .05, p.z - l.z * hw);
    uv.push(0, s / 7, 1, s / 7);
    if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }   // wound to face up
  }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  rg.setIndex(idx); rg.computeVertexNormals();
  const road = new THREE.Mesh(rg, pbSurface(new THREE.MeshStandardMaterial({ map: roadTexture(), color: 0xD8D8D8, roughness: .82 }), 'ASPHALT'));
  road.receiveShadow = true; G.add(road);
  // gravel shoulders either side
  const sp = [], si = [];
  for (let i = 0; i <= N; i++) {
    const s = i / N * L, { p, l } = at(s);
    [[hw, hw + .9], [-hw - .9, -hw]].forEach(([a, b], k) => { sp.push(p.x + l.x * a, .045, p.z + l.z * a, p.x + l.x * b, .045, p.z + l.z * b); });
    if (i < N) { const a = i * 4; si.push(a, a + 4, a + 1, a + 1, a + 4, a + 5, a + 2, a + 6, a + 3, a + 3, a + 6, a + 7); }
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setIndex(si); sg.computeVertexNormals();
  const shoulder = new THREE.Mesh(sg, pbSurface(mat(0x5C5A55, { roughness: 1, side: THREE.DoubleSide }), 'ASPHALT')); shoulder.receiveShadow = true; G.add(shoulder);
  // street lamps, kept clear of the event sets
  const poles = [], heads = [], arms = [];
  for (let s = 70; s < 760; s += 26) [-1, 1].forEach((side, k) => {
    if ((Math.round(s / 26) + k) % 2) return;
    if (STATION_S.some(S => Math.abs(S - s) < 30)) return;
    const { p, l, t } = at(s), off = side * (hw + 1.7), h = Math.atan2(t.x, t.z);
    const x = p.x + l.x * off, z = p.z + l.z * off;
    poles.push({ x, y: 0, z }); arms.push({ x: x - l.x * side * .7, y: 5.4, z: z - l.z * side * .7, ry: h + Math.PI / 2 });
    heads.push({ x: x - l.x * side * 1.35, y: 5.3, z: z - l.z * side * 1.35, ry: h });
  });
  G.add(instanced(new THREE.CylinderGeometry(.07, .11, 5.5, 8).translate(0, 2.75, 0), mat(0x3A3D42, { metalness: .6, roughness: .45 }), poles));
  G.add(instanced(new THREE.BoxGeometry(1.5, .07, .07), mat(0x3A3D42, { metalness: .6, roughness: .45 }), arms));
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xFFF2D0, emissive: 0xFFD98A, emissiveIntensity: .2 });
  G.add(instanced(new THREE.BoxGeometry(.5, .12, .28), lampMat, heads, { cast: false }));
  G.userData.lampMat = lampMat; G.userData.heads = heads;
  // painted kerb stones, white and black
  const kerb = [];
  for (let s = 6; s < 760; s += 1.6) { const { p, l, t } = at(s); const h = Math.atan2(t.x, t.z); [1, -1].forEach(side => kerb.push({ x: p.x + l.x * (hw + 1.05) * side, y: 0, z: p.z + l.z * (hw + 1.05) * side, ry: h, c: Math.round(s / 1.6) % 2 ? 0xF2EEE6 : 0x2A2622 })); }
  G.add(instanced(BOX(.3, .22, .8), mat(0xffffff), kerb, { cast: false }));
  return { G, curve, L, at };
}

function buildRoadside(road) {
  seed(404);
  const G = new THREE.Group();
  const trees = [], wash = [], tufts = [], fields = [], walls = [], hay = [];
  const place = (s, off) => { const { p, l } = road.at(s); return { x: p.x + l.x * off, z: p.z + l.z * off }; };
  // A: poplar avenues and mustard, s 70..270
  const nearStation = s => STATION_S.some(S => Math.abs(S - s) < 27);
  for (let s = 92; s < 275; s += 7) [-1, 1].forEach(side => {
    if (nearStation(s)) return;
    const q = place(s, side * 7.6);
    wash.push({ ...q, y: 0, sx: .75, sy: .28, sz: .75 });
    trees.push({ ...q, s: 1, v: 4, ry: rr(0, 3), c: [0x8AA35A, 0x93AC5E, 0x7F9A52][Math.floor(rnd() * 3)] });
  });
  // fields beside the road: mustard, wheat, fallow
  for (let s = 80; s < 740; s += 34) [-1, 1].forEach(side => {
    const kind = s < 280 ? (rnd() > .35 ? 'mustard' : 'wheat') : s < 440 ? (rnd() > .5 ? 'wheat' : 'fallow') : (rnd() > .6 ? 'wheat' : 'dust');
    const c = { mustard: 0x86B84E, wheat: 0x74AE4A, fallow: 0x62A044, dust: 0x7DB652 }[kind];
    const off = side * rr(22, 26), q = place(s + 17, off);
    fields.push({ x: q.x, y: .03, z: q.z, sx: 30, sy: 1, sz: 31, c });
    if (kind === 'mustard') for (let k = 0; k < 40; k++) tufts.push({ x: q.x + rr(-14, 14), y: 0, z: q.z + rr(-14, 14), s: rr(.35, .6), c: rnd() > .2 ? 0xE9C22E : 0x9CB050 });
    if (false) hay.push({ x: q.x + rr(-8, 8), y: 0, z: q.z + rr(-8, 8), s: rr(.9, 1.3) });
  });
  // B: broad sheesham and kikar, s 250..460, ordered but not rigid
  for (let s = 262; s < 470; s += 12) [-1, 1].forEach(side => {
    if (nearStation(s)) return;
    const q = place(s + rr(-2, 2), side * rr(8.5, 10));
    const k = rr(.85, 1.15);
    wash.push({ ...q, y: 0, sx: k * 1.1, sy: .3, sz: k * 1.1 });
    trees.push({ ...q, s: k * 1.05, ry: rr(0, TAU), c: 0x6A8E40 }); rnd(); rnd(); rnd();
  });
  // C: dry and open, mango and neem, s 440..760
  for (let s = 448; s < 770; s += rr(14, 22)) [-1, 1].forEach(side => {
    if (nearStation(s)) return;
    if (rnd() < .3) return;
    const q = place(s, side * rr(9, 17)), mango = rnd() > .45, k = rr(.9, 1.3);
    if (mango) trees.push({ ...q, s: k, v: 3, ry: s, c: 0x3A7436 });
    else { trees.push({ ...q, s: k, ry: s, c: 0x7C9A48 }); for (let j = 0; j < 5; j++) rnd(); }
  });
  for (let s = 470; s < 760; s += 45) { const side = rnd() > .5 ? 1 : -1, q = place(s, side * 12); walls.push({ ...q, y: 0, sx: .6, sy: 1.1, sz: 10, ry: Math.PI / 2 + rr(-.1, .1) }); }
  natPlantTrees(G, trees); natPlantHedges(G, walls); G.add(instanced(NAT.mustard, NAT.mat, tufts, { cast: false }));
  // grass along the verge, close to the kerb, in stretches the camera can skip
  for (let s0 = 2; s0 < 610; s0 += 76) natPlantGrass(G, 750, () => { const s = s0 + rr(0, 76), sd = rnd() > .5 ? 1 : -1; return place(s, sd * (5.35 + (sd > 0 && STATION_S.some(S => Math.abs(S - s) < 19) ? .4 : 2.6) * rnd() ** 2)); }, .32);
  G.add(instanced(new THREE.CylinderGeometry(.3, .3, 1, 8).translate(0, .5, 0), M.whitewash, wash, { cast: false }));
  G.add(instanced(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), pbSurface(mat(0xffffff, { roughness: 1 }), 'GRASS'), fields, { cast: false }));
  G.add(instanced(new THREE.ConeGeometry(1.4, 2.2, 9).translate(0, 1.1, 0), mat(0xC9A45A, { roughness: 1, flatShading: true }), hay));
  return G;
}

// ---------- event stations ----------
function marigoldStrands(list, x0, x1, z, yTop, len, step = .45, colors = [0xF08A1C, 0xF6B42A]) {
  for (let x = x0; x <= x1 + .001; x += step) for (let y = 0; y < len; y += .13) list.push({ x, y: yTop - y, z, s: 1, c: colors[Math.floor((x * 7 + y * 10)) % colors.length] });
}
function canopyPoles(G, w, d, h, material) {
  const pole = new THREE.CylinderGeometry(.09, .11, h, 8).translate(0, h / 2, 0);
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => add(G, pole, material, a * w / 2, 0, b * d / 2));
}
function buildStation(kind) {
  seed(kind.length * 17);
  const G = new THREE.Group(), fl = [], lights = [], bulbs = [], ball = [], strs = [], topi = [], gfl = [], ban = [];
  const brass = mat(0xD9B23A, { metalness: .9, roughness: .3 });
  const mc = {}, md = {};
  const cm = c => mc[c] || (mc[c] = mat(c, { roughness: .6 }));
  const cd = c => md[c] || (md[c] = mat(c, { roughness: .8, side: THREE.DoubleSide }));
  const PAL = { haldi: [0xF08A1C, 0xF6B42A, 0xFFF6E0], mehndi: [0xE0457A, 0xF6B42A, 0x2FB5A5, 0xF08A1C], engagement: [0xF7F3EA, 0xF3C6CF, 0xE58CA0], wedding: [0xC0243A, 0xF6B42A, 0xF7F3EA] }[kind];
  // ---- decor kit ----
  const festoon = (a, b, sag = .6, n = 16) => catenary(a, b, sag, n).forEach(p => bulbs.push({ x: p.x, y: p.y - .08, z: p.z }));
  const garland = (a, b, sag, n, cols = PAL, s = 1.2) => catenary(a, b, sag, n).forEach((p, i) => fl.push({ x: p.x, y: p.y, z: p.z, s, c: cols[i % cols.length] }));
  const swag = (a, b, sag, drop, c) => {       // a length of draped cloth
    const n = 14, pos = [], idx = [];
    catenary(a, b, sag, n).forEach((p, i) => { const d = drop * (.35 + .65 * Math.sin(i / n * Math.PI)); pos.push(p.x, p.y, p.z, p.x, p.y - d, p.z); if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    add(G, g, cd(c), 0, 0, 0, { cast: false });
  };
  const wrap = (x, z, y0, y1, r, cols = PAL) => { const n = Math.round((y1 - y0) * 24); for (let i = 0; i < n; i++) { const u = i / n, a = u * TAU * 4; fl.push({ x: x + Math.cos(a) * r, y: lerp(y0, y1, u), z: z + Math.sin(a) * r, s: 1.25, c: cols[i % cols.length] }); } };
  const flowerDisc = (cx, cy, cz, r, cols, step = .17) => { for (let q = 0; q <= r; q += step) { const n = Math.max(1, Math.round(TAU * q / step)); for (let i = 0; i < n; i++) { const a = i / n * TAU; fl.push({ x: cx + Math.cos(a) * q, y: cy + Math.sin(a) * q, z: cz, s: 1.5, c: cols[Math.round(q / step) % cols.length] }); } } };
  const balloons = (x, z, cols = PAL, n = 5) => { for (let i = 0; i < n; i++) { const a = i / n * TAU, h = 2.5 + rr(0, 1.3), bx = x + (i ? Math.cos(a) * .38 : 0), bz = z + (i ? Math.sin(a) * .38 : 0); ball.push({ x: bx, y: h, z: bz, sx: .3, sy: .37, sz: .3, c: cols[i % cols.length] }); strs.push({ x: bx, y: h / 2, z: bz, sy: h }); } };
  const pouf = (x, z, c, y0 = 0, r = .42) => add(G, new THREE.SphereGeometry(r, 14, 10).scale(1, .55, 1), cm(c), x, y0 + r * .5, z);
  const parasol = (x, y, z, r, c1, c2) => { add(G, new THREE.ConeGeometry(r, r * .45, 14, 1, true), cd(c1), x, y, z); add(G, new THREE.CylinderGeometry(.02, .02, r * 1.3, 5), brass, x, y - r * .45, z); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; fl.push({ x: x + Math.cos(a) * r, y: y - r * .22, z: z + Math.sin(a) * r, s: 1.2, c: c2 }); } };
  const scallops = (x0, n, y, z, cols) => { for (let i = 0; i < n; i++) add(G, new THREE.CylinderGeometry(.25, .25, .06, 12, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI), cd(cols[i % cols.length]), x0 + i * .5, y, z, { cast: false }); };
  const banana = (x, z) => ban.push({ x, z, ry: x, c: 0xffffff });
  const WHITE = 0xFFF8EC;
  if (kind === 'haldi') {
    add(G, BOX(10, .08, 8), cm(0xF5B83A), 0, 0, 0, { cast: false });
    add(G, new THREE.CylinderGeometry(3.6, 3.7, .36, 40), cm(WHITE), 0, .18, -.6);
    add(G, new THREE.TorusGeometry(3.66, .07, 8, 48), brass, 0, .36, -.6, { rx: Math.PI / 2 });
    canopyPoles(G, 7.6, 6, 4.2, cm(WHITE));
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => wrap(a * 3.8, b * 3, .2, 4.1, .17));
    const tent = new THREE.ConeGeometry(5.6, 1.6, 4, 1, true); tent.rotateY(Math.PI / 4);
    add(G, tent, cd(0xF7C92E), 0, 5.0, 0);
    add(G, BOX(7.8, .4, .1), cm(0xF08A1C), 0, 3.85, 3.0); add(G, BOX(7.8, .4, .1), cm(0xF08A1C), 0, 3.85, -3.0);
    add(G, BOX(.1, .4, 6), cm(0xF08A1C), 3.8, 3.85, 0); add(G, BOX(.1, .4, 6), cm(0xF08A1C), -3.8, 3.85, 0);
    scallops(-3.75, 16, 3.85, 3.08, [0xF7C92E, WHITE]);
    marigoldStrands(fl, -3.6, 3.6, 3.05, 3.8, .5); marigoldStrands(fl, -3.6, 3.6, -3.05, 3.8, 1.9);
    flowerDisc(0, 2.4, -2.9, 1.5, [0xF08A1C, 0xF6B42A, 0xFFF6E0]);            // a marigold sun for a backdrop
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; garland([Math.cos(a) * 1.6, 2.4 + Math.sin(a) * 1.6, -2.9], [Math.cos(a) * 2.2, 2.4 + Math.sin(a) * 2.2, -2.9], 0, 4, [0xF6B42A], 1.3); }
    swag([-3.8, 3.8, 3.0], [0, 3.9, 3.0], .35, .55, WHITE); swag([0, 3.9, 3.0], [3.8, 3.8, 3.0], .35, .55, WHITE);
    const urn = LG([[.001, 0], [.3, .02], [.42, .3], [.3, .6], [.2, .66], [.26, .72], [.001, .72]]);
    [[-1.9, -1.6], [0, -2.1], [1.9, -1.6]].forEach(([x, z]) => { add(G, urn, brass, x, .36, z); add(G, new THREE.CircleGeometry(.25, 16).rotateX(-Math.PI / 2), cm(0xF2B705), x, 1.07, z, { cast: false }); });
    add(G, LG([[.001, 0], [.9, .02], [1.1, .3], [1.05, .32], [.85, .08], [.001, .08]]), brass, 0, .36, 1.3);
    for (let i = 0; i < 40; i++) { const a = rr(0, TAU), r = rr(0, .85); fl.push({ x: Math.cos(a) * r, y: .7, z: 1.3 + Math.sin(a) * r, s: 1.4, c: PAL[i % 3] }); }
    add(G, BOX(1.9, .26, 1.0), cm(0xB5713A), 0, .36, -.5);                     // the chowki
    add(G, new THREE.SphereGeometry(.5, 16, 10).scale(1.6, .3, .85), cm(0xF7C92E), 0, .7, -.5);
    [[-2.5, .4, 0xF7C92E], [2.5, .4, WHITE], [-2.9, -1.0, 0xF08A1C], [2.9, -1.0, 0xF7C92E], [-1.6, 1.6, WHITE], [1.6, 1.6, 0xF08A1C]].forEach(([x, z, c]) => pouf(x, z, c, .36));
    [[-4.7, -3.6], [4.7, -3.6], [-4.9, 3.3], [4.9, 3.3]].forEach(([x, z]) => balloons(x, z));
    banana(-4.6, 2.0); banana(4.6, 2.0);
    festoon([-3.8, 4.2, 3], [3.8, 4.2, 3], .5, 22); festoon([-3.8, 4.2, 3], [-3.8, 4.2, -3]); festoon([3.8, 4.2, 3], [3.8, 4.2, -3]);
  }
  if (kind === 'mehndi') {
    add(G, BOX(10, .08, 8), cm(0x7FBF5A), 0, 0, 0, { cast: false });
    add(G, BOX(7, .3, 4.6), cm(WHITE), 0, 0, -.5);
    [[2.6, 0xE0457A], [1.95, 0xF6B42A], [1.3, 0x2FB5A5], [.65, 0xF08A1C]].forEach(([r, c], i) => add(G, new THREE.CylinderGeometry(r, r, .03, 36), cm(c), 0, .315 + i * .012, .6, { cast: false }));
    canopyPoles(G, 8, 6.4, 4.0, cm(WHITE));
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => wrap(a * 4, b * 3.2, .2, 3.9, .17));
    for (let i = 0; i < 8; i++) add(G, BOX(1.02, .08, 6.6), cm([0xE0457A, 0x2FB5A5, 0xF6B42A, 0x4F9A3F][i % 4]), -3.55 + i * 1.01, 4.0, 0);
    scallops(-3.75, 16, 3.95, 3.3, [0xF6B42A, 0xE0457A, 0x2FB5A5]);
    [[-2.7, 3.0, 1.5, .7, 0xE0457A, 0xF6B42A], [2.7, 3.1, 1.5, .7, 0x2FB5A5, 0xF7F3EA], [0, 3.3, 2.3, .85, 0xF6B42A, 0xE0457A], [-1.5, 3.2, -2.5, .6, 0xF08A1C, 0xF7F3EA], [1.5, 3.2, -2.5, .6, 0xE0457A, 0xF6B42A], [-3.2, 2.7, -1, .55, 0x2FB5A5, 0xF6B42A], [3.2, 2.7, -1, .55, 0xF6B42A, 0xE0457A]].forEach(p => parasol(...p));
    const bol = new THREE.CapsuleGeometry(.22, 1.1, 4, 10); bol.rotateZ(Math.PI / 2);
    [[-2, -2.2, 0xE0457A], [0, -2.2, 0xF6B42A], [2, -2.2, 0x2FB5A5], [-2.9, .3, 0xF08A1C], [2.9, .3, 0xE0457A]].forEach(([x, z, c]) => add(G, bol, cm(c), x, .55, z));
    [[-1.7, 1.3, 0xE0457A], [1.7, 1.3, 0x2FB5A5], [-1.1, 2.0, 0xF6B42A], [1.1, 2.0, 0xF08A1C]].forEach(([x, z, c]) => pouf(x, z, c, .3, .36));
    add(G, new THREE.CylinderGeometry(.6, .5, .3, 20), brass, 0, .5, .6);                               // low table with henna cones
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; add(G, new THREE.ConeGeometry(.06, .3, 8), cm(0x3E8E3C), Math.cos(a) * .32, .8, .6 + Math.sin(a) * .32); }
    [[-4.2, .8], [4.2, .8], [-2.4, 3.2], [2.4, 3.2]].forEach(([x, z]) => { add(G, LG([[.001, 0], [.3, 0], [.4, .5], [.001, .5]]), cm(0xC8703E), x, 0, z); topi.push({ x, z, y: .95, s: .55, c: 0x4F9A3F }); });
    for (let i = 0; i < 7; i++) { const x = -3 + i; const ln = new THREE.Mesh(new THREE.SphereGeometry(.17, 12, 10), new THREE.MeshStandardMaterial({ color: 0xFFE3A0, emissive: 0xFFB24A, emissiveIntensity: .6 })); ln.position.set(x, 3.3 - (i % 2) * .3, 1.2); G.add(ln); lights.push(ln); }
    // jhoola swing
    const sw = new THREE.Group(); sw.position.set(0, 0, -1.2); G.add(sw);
    add(sw, new THREE.CylinderGeometry(.06, .06, 3.2, 8).rotateZ(Math.PI / 2), cm(WHITE), 0, 3.0, 0);
    [-1, 1].forEach(x => { add(sw, new THREE.CylinderGeometry(.08, .1, 3, 8).translate(0, 1.5, 0), cm(WHITE), x * 1.6, 0, 0); wrap(x * 1.6, -1.2, .3, 3, .14); garland([x * .8, 3.0, -1.2], [x * .8, .95, -1.2], 0, 18, [0xF08A1C, 0xF7F3EA], 1); });
    add(sw, new THREE.SphereGeometry(.5, 16, 10).scale(1.9, .22, .65), cm(0xE0457A), 0, .9, 0);
    garland([-1.6, 3.05, -1.2], [1.6, 3.05, -1.2], 0, 32, [0xF08A1C, 0xF7F3EA]);
    garland([-4, 3.9, 3.35], [0, 3.9, 3.35], .8, 30, PAL, 1.4); garland([0, 3.9, 3.35], [4, 3.9, 3.35], .8, 30, PAL, 1.4);
    festoon([-4, 4.0, 3.2], [-4, 4.0, -3.2]); festoon([4, 4.0, 3.2], [4, 4.0, -3.2]);
    balloons(-4.8, -3.6, PAL, 4); balloons(4.8, -3.6, PAL, 4);
  }
  if (kind === 'engagement') {
    add(G, BOX(10, .08, 8), cm(0xF7E6DC), 0, 0, 0, { cast: false });
    add(G, new THREE.CylinderGeometry(3.4, 3.5, .5, 40), cm(WHITE), 0, .25, -.6);
    add(G, new THREE.TorusGeometry(3.45, .06, 8, 48), brass, 0, .5, -.6, { rx: Math.PI / 2 });
    add(G, new THREE.TorusGeometry(3.2, .28, 10, 40, Math.PI), cm(WHITE), 0, .5, -2.4);
    for (let i = 0; i <= 90; i++) { const a = i / 90 * Math.PI; for (let k = 0; k < 5; k++) fl.push({ x: Math.cos(a) * 3.2 + rr(-.24, .24), y: .5 + Math.sin(a) * 3.2 + rr(-.24, .24), z: -2.4 + rr(-.3, .3), s: 1.6, c: k === 4 ? 0x8FBF7A : PAL[Math.floor(rnd() * 3)] }); }
    for (let i = 0; i < 64; i++) {                                                                       // a heart of roses
      const t = i / 64 * TAU, hx = 16 * Math.sin(t) ** 3, hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      fl.push({ x: hx * .062, y: 2.75 + hy * .062, z: -2.3, s: 1.9, c: i % 3 ? 0xE0457A : 0xF3C6CF });
    }
    add(G, new THREE.SphereGeometry(1, 18, 12).scale(1.5, .3, .6), cm(0xF3C6CF), 0, .95, -1.2);           // a soft blush sofa
    add(G, new THREE.SphereGeometry(1, 18, 12).scale(1.6, .85, .22), cm(WHITE), 0, 1.5, -1.75);
    [-1.45, 1.45].forEach(x => { add(G, new THREE.SphereGeometry(.34, 14, 10), cm(WHITE), x, 1.1, -1.25); add(G, new THREE.CylinderGeometry(.07, .05, .3, 8), brass, x * .8, .65, -1.0); });
    const rings = new THREE.Group(); rings.position.set(2.4, .5, .6); G.add(rings);
    add(rings, new THREE.CylinderGeometry(.35, .45, 1.1, 16), cm(WHITE), 0, .55, 0);
    add(rings, new THREE.TorusGeometry(.42, .07, 12, 32), brass, -.2, 2.05, 0, { rz: .3 });
    add(rings, new THREE.TorusGeometry(.42, .07, 12, 32), brass, .2, 2.05, 0, { ry: Math.PI / 2, rz: -.3 });
    add(rings, new THREE.OctahedronGeometry(.12), mat(0xF4FBFF, { metalness: .2, roughness: .05 }), .2, 2.5, 0);
    for (let i = 0; i < 14; i++) { const a = rr(0, TAU); fl.push({ x: 2.4 + Math.cos(a) * .3, y: 1.65, z: .6 + Math.sin(a) * .3, s: 1.4, c: PAL[i % 3] }); }
    const flames = [];
    for (let i = 0; i < 11; i++) { const a = Math.PI * (.12 + .76 * i / 10), x = Math.cos(a) * 3.1, z = -.6 + Math.sin(a) * 3.1, h = .28 + (i % 3) * .1; add(G, new THREE.CylinderGeometry(.06, .06, h, 10), cm(0xFFF6E6), x, .5 + h / 2, z); flames.push({ x, y: .56 + h, z }); }
    [[-4.5, 3.6, -4.5], [4.5, 3.6, -4.5], [-4.5, 3.6, 3.2], [4.5, 3.6, 3.2]].forEach(p => { add(G, new THREE.CylinderGeometry(.06, .08, 3.6, 8).translate(0, 1.8, 0), brass, p[0], 0, p[2]); wrap(p[0], p[2], .2, 3.5, .13); });
    [[-4.5, 3.2], [4.5, 3.2]].forEach(([x, z]) => festoon([x, 3.6, z], [0, 3.72, -2.4], .6, 30));
    festoon([-4.5, 3.6, 3.2], [4.5, 3.6, 3.2], .8, 40); festoon([-4.5, 3.6, -4.5], [4.5, 3.6, -4.5], .8, 40);
    swag([-4.5, 3.6, -4.5], [-4.5, 3.6, 3.2], .5, .6, 0xF3C6CF); swag([4.5, 3.6, -4.5], [4.5, 3.6, 3.2], .5, .6, 0xF3C6CF);
    [[-3.9, 1.7], [3.9, 1.7]].forEach(([x, z]) => { add(G, new THREE.CylinderGeometry(.42, .52, 1.0, 20), cm(WHITE), x, .5, z); for (let i = 0; i < 16; i++) { const a = rr(0, TAU), r = rr(0, .22); fl.push({ x: x + Math.cos(a) * r, y: 1.08 + rr(0, .12), z: z + Math.sin(a) * r, s: 1.4, c: PAL[i % 3] }); } });
    const GOLD3 = [0xF3C6CF, 0xF7F3EA, 0xE8C46A];
    [[-4.9, -3.4], [4.9, -3.4], [-5, 3.4], [5, 3.4]].forEach(([x, z]) => balloons(x, z, GOLD3));
    [[-3.6, 2.6], [3.6, 2.6]].forEach(([x, z]) => { add(G, new THREE.CylinderGeometry(.05, .12, 1.6, 8).translate(0, .8, 0), brass, x, 0, z); flames.push({ x, y: 1.72, z, s: 1.6 }); });
    const fm = instanced(new THREE.SphereGeometry(.06, 8, 6).scale(1, 1.6, 1), new THREE.MeshStandardMaterial({ color: 0xFFE6A0, emissive: 0xFFB030, emissiveIntensity: .8 }), flames, { cast: false }); G.add(fm); lights.push(fm);
  }
  if (kind === 'wedding') {
    add(G, BOX(11, .08, 9), cm(0xB3202E), 0, 0, 0, { cast: false });
    add(G, BOX(7.4, .5, 7.4), cm(WHITE), 0, 0, -.4);
    for (let i = 0; i < 3; i++) add(G, BOX(3, .17 * (i + 1), .5), cm(WHITE), 0, 0, 3.7 - i * .5 + .5);
    const pil = fluted(prof(() => .22, 4.4, 2), 24, 12, .2, 1), red = mat(0xC0243A, { roughness: .5 });
    const P4 = [[2.8, 2.4], [-2.8, 2.4], [2.8, -3.2], [-2.8, -3.2]];
    P4.forEach(([x, z]) => { add(G, pil, red, x, .5, z); add(G, BOX(.6, .3, .6), brass, x, 4.9, z); add(G, BOX(.6, .3, .6), brass, x, .5, z); wrap(x, z, .9, 4.85, .3); });
    // an open floral mandap: brass frame, draped valances, crossed garlands and a flower chandelier (no roof, no dome)
    [2.4, -3.2].forEach(z => { add(G, BOX(6.2, .26, .26), brass, 0, 5.2, z); garland([-3, 5.56, z], [3, 5.56, z], 0, 60, PAL, 2); });
    [-2.8, 2.8].forEach(x => { add(G, BOX(.26, .26, 5.9), brass, x, 5.2, -.4); garland([x, 5.56, -3.2], [x, 5.56, 2.4], 0, 56, PAL, 2); });
    [[[-2.8, 2.4], [0, 2.4], WHITE], [[0, 2.4], [2.8, 2.4], 0xC0243A], [[-2.8, -3.2], [0, -3.2], 0xC0243A], [[0, -3.2], [2.8, -3.2], WHITE], [[-2.8, -3.2], [-2.8, -.4], WHITE], [[-2.8, -.4], [-2.8, 2.4], 0xC0243A], [[2.8, -3.2], [2.8, -.4], 0xC0243A], [[2.8, -.4], [2.8, 2.4], WHITE]]
      .forEach(([a, b, c]) => swag([a[0], 5.2, a[1]], [b[0], 5.2, b[1]], .4, .7, c));
    garland([-2.8, 5.3, 2.4], [2.8, 5.3, -3.2], .85, 60, PAL, 1.5); garland([2.8, 5.3, 2.4], [-2.8, 5.3, -3.2], .85, 60, PAL, 1.5);
    for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; fl.push({ x: Math.cos(a) * .7, y: 4.3, z: -.4 + Math.sin(a) * .7, s: 2, c: PAL[i % 3] }); if (i % 3 === 0) garland([Math.cos(a) * .7, 4.25, -.4 + Math.sin(a) * .7], [Math.cos(a) * .7, 3.5, -.4 + Math.sin(a) * .7], 0, 7, [0xF7F3EA, 0xF6B42A], 1); }
    marigoldStrands(fl, -3, 3, 2.45, 5.05, .45, .4, PAL); marigoldStrands(fl, -3, 3, -3.4, 5.05, 1.9, .4, PAL);
    const kund = new THREE.Group(); kund.position.set(0, .5, -.4); G.add(kund);
    add(kund, BOX(1.1, .4, 1.1), M.sandstone); add(kund, BOX(.8, .02, .8), mat(0x2A1A10), 0, .4, 0);
    const flames = [];
    [[0, 0, .9], [.15, .1, .6], [-.15, -.08, .65]].forEach(([x, z, h]) => { const f = new THREE.Mesh(new THREE.ConeGeometry(.18, h, 10).translate(0, h / 2, 0), new THREE.MeshBasicMaterial({ color: 0xFFB030, transparent: true, opacity: .9 })); f.position.set(x, .42, z); kund.add(f); flames.push(f); });
    kund.userData.dynamic = true; G.userData.fire = { flames };
    [[-1.3, .7], [1.3, .7]].forEach(([x, z]) => add(G, new THREE.SphereGeometry(.5, 14, 10).scale(1, .3, 1), cm(0xC0243A), x, .62, z - .4));
    P4.forEach(([x, z]) => { const k = .88; add(G, kalashGeo(.7), brass, x * k, .5, z * k + .1); add(G, new THREE.SphereGeometry(.14, 10, 8), cm(0x6B4A32), x * k, 1.08, z * k + .1); });
    banana(3.9, 3.5); banana(-3.9, 3.5);
    for (let z = 4.3; z < 6; z += .22) [-1, 1].forEach(sx => fl.push({ x: sx * .95, y: .16, z, s: 1.5, c: PAL[Math.round(z * 5) % 3] }));
    [-1, 1].forEach(sd => [.4, 1.7].forEach(z => [4.7, 5.8].forEach(x => {                                    // guest chairs
      add(G, new THREE.CylinderGeometry(.27, .22, .5, 12), cm(WHITE), sd * x, .25, z);
      add(G, new THREE.SphereGeometry(.29, 12, 8).scale(1, .35, 1), cm(0xC0243A), sd * x, .55, z);
      add(G, new THREE.SphereGeometry(.3, 12, 8).scale(.28, 1.3, 1), cm(WHITE), sd * (x + .28), .95, z);
    })));
    festoon([-2.8, 5.0, 2.4], [-5.4, 2.3, 4.6], .5, 14); festoon([2.8, 5.0, 2.4], [5.4, 2.3, 4.6], .5, 14);
  }
  // a hedged garden around the set: lawn, beds in the event's colours, topiary, trees behind
  add(G, new THREE.PlaneGeometry(28, 19), M.lawn, 0, .03, -3.3, { rx: -Math.PI / 2, cast: false });
  add(G, new THREE.PlaneGeometry(3.2, 3.2), M.paving, 0, .045, 4.6, { rx: -Math.PI / 2, cast: false });
  const hed = [], trees = [];
  hedgeRun(hed, -13.6, -12.6, 13.6, -12.6); hedgeRun(hed, -13.6, -12.6, -13.6, 5.9); hedgeRun(hed, 13.6, -12.6, 13.6, 5.9);
  hedgeRun(hed, -13.6, 5.9, -1.7, 5.9, .45, .4); hedgeRun(hed, 1.7, 5.9, 13.6, 5.9, .45, .4);
  for (let z = -11; z <= 4.6; z += 2.6) topi.push({ x: -12.3, z, y: .8, s: .6, c: C.topiary }, { x: 12.3, z, y: .8, s: .6, c: C.topiary });
  for (let x = -10.4; x <= 10.5; x += 2.6) topi.push({ x, z: -11.4, y: .8, s: .6, c: C.topiary });
  const bedCols = { haldi: [C.marigold, C.marigold2, C.mustard], mehndi: [C.rosePink, C.marigold2, C.white], engagement: [C.white, C.blush, C.rosePink], wedding: [C.rose, C.marigold, C.rosePink] }[kind];
  flowerBed(gfl, -12.6, -2.4, 4.9, 5.4, .45, bedCols, .15, .19); flowerBed(gfl, 2.4, 12.6, 4.9, 5.4, .45, bedCols, .15, .19);
  flowerBed(gfl, -11.4, -10.8, -10.5, 3.6, .45, bedCols, .15, .18); flowerBed(gfl, 10.8, 11.4, -10.5, 3.6, .45, bedCols, .15, .18);
  [-9, -3, 3, 9].forEach((x, i) => broadTree(trees, x, -14.6 - (i % 2), 1.05, i % 2 ? C.leafDark : C.sheesham));
  [-12.6, 12.6].forEach(x => { for (let z = -9; z <= 3; z += 4) broadTree(trees, x + Math.sign(x) * 2.2, z, .8, C.leaf); });
  natPlantHedges(G, hed); natPlantTrees(G, trees, 2);
  natPlantGrass(G, 420, () => { const x = rr(-13, 13), z = rr(-11.8, 4.7); return Math.abs(x) < 5.7 && Math.abs(z) < 4.7 ? null : { x, z, y: .03 }; }, .24);
  // shared decor: marigold pots along the front, brass lamp stands, floor diyas
  // a floral welcome arch at the garden gate
  [-1.75, 1.75].forEach(x => { add(G, new THREE.CylinderGeometry(.09, .11, 2.0, 10).translate(0, 1, 0), cm(WHITE), x, 0, 5.9); wrap(x, 5.9, .1, 2.0, .15); });
  add(G, new THREE.TorusGeometry(1.75, .09, 8, 30, Math.PI), cm(WHITE), 0, 2.0, 5.9);
  for (let i = 0; i <= 70; i++) { const a = i / 70 * Math.PI; for (let k = 0; k < 2; k++) fl.push({ x: Math.cos(a) * 1.75 + rr(-.14, .14), y: 2.0 + Math.sin(a) * 1.75 + rr(-.14, .14), z: 5.9 + rr(-.16, .16), s: 1.7, c: k && i % 4 === 0 ? 0x7DBA4E : PAL[(i + k) % PAL.length] }); }
  if (bulbs.length) { const bi = instanced(new THREE.SphereGeometry(.07, 8, 6), new THREE.MeshStandardMaterial({ color: 0xFFF2C8, emissive: 0xFFD27A, emissiveIntensity: .5 }), bulbs, { cast: false }); G.add(bi); lights.push(bi); }
  if (ball.length) { G.add(instanced(new THREE.SphereGeometry(1, 16, 12), mat(0xffffff, { roughness: .25 }), ball)); G.add(instanced(new THREE.CylinderGeometry(.008, .008, 1, 4), cm(0xF7F3EA), strs, { cast: false })); }
  const pots = [], diyas = [];
  for (let x = -4.5; x <= 4.51; x += 1.5) { pots.push({ x, y: 0, z: 4.7 }); topi.push({ x, y: .68, z: 4.7, s: .36, c: 0x4F9A3F }); for (let i = 0; i < 13; i++) { const u = 1 - i / 14, a = i * 2.4, r = Math.sqrt(1 - u * u); gfl.push({ x: x + Math.cos(a) * r * .37, y: .7 + u * .36, z: 4.7 + Math.sin(a) * r * .37, s: .115, c: kind === 'engagement' ? 0xF3C6CF : i % 3 ? 0xF08A1C : 0xF6B42A }); } }
  for (let x = -4; x <= 4.01; x += 1) diyas.push({ x: x + .5, y: .1, z: 4.1 });
  G.add(instanced(LG([[.001, 0], [.26, 0], [.34, .45], [.3, .5], [.001, .5]]), mat(0xB8653A), pots));
  natPlantBalls(G, topi); natPlantFlowers(G, gfl); if (ban.length) G.add(instanced(NAT.banana, NAT.mat, ban));
  const dm = new THREE.MeshStandardMaterial({ color: 0xFFE3A0, emissive: 0xFFB030, emissiveIntensity: .6 }); const di = instanced(new THREE.SphereGeometry(.07, 6, 4), dm, diyas, { cast: false }); G.add(di); lights.push(di);
  [-5.4, 5.4].forEach(x => { add(G, new THREE.CylinderGeometry(.05, .16, 2.2, 8).translate(0, 1.1, 0), brass, x, 0, 4.6); add(G, new THREE.CylinderGeometry(.2, .12, .12, 10), brass, x, 2.2, 4.6); const f3 = new THREE.Mesh(new THREE.SphereGeometry(.1, 8, 6), new THREE.MeshStandardMaterial({ color: 0xFFE6A0, emissive: 0xFFB030, emissiveIntensity: .8 })); f3.position.set(x, 2.4, 4.6); G.add(f3); lights.push(f3); });
  natPlantFlowers(G, fl, false);
  G.userData.lights = lights; G.userData.kind = kind;
  return bake(G);
}

// ---------- the map act ----------
function buildMap(texRes) {
  const G = new THREE.Group();
  const tex = mapTexture(texRes);
  // opaque until it fades, pushed forward in depth, clear of its board: no z-fighting or sort flicker
  const pm = new THREE.MeshStandardMaterial({ map: tex, roughness: 1, transparent: false, opacity: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const plane = add(G, new THREE.PlaneGeometry(MAPX.W, MAPX.H), pm, 0, 0, 0, { rx: -Math.PI / 2, cast: false, receive: false });
  const edge = new THREE.MeshStandardMaterial({ color: 0xD9C49A, roughness: 1, transparent: false });
  const board = add(G, new THREE.BoxGeometry(MAPX.W + .4, .45, MAPX.H + .4), edge, 0, -.6, 0, { cast: false, receive: false });
  const glow = glowTexture('rgba(255,226,150,1)', 'rgba(255,200,90,0)');
  const pin = (lon, lat) => {
    const [x, z] = mapLocal(lon, lat), g = new THREE.Group(); g.position.set(x, 0, z); G.add(g);
    add(g, new THREE.ConeGeometry(.12, 2.2, 8).rotateX(Math.PI).translate(0, 1.1, 0), M.gold, 0, 0, 0);
    const head = add(g, new THREE.SphereGeometry(.62, 20, 16), new THREE.MeshStandardMaterial({ color: 0x7A2E2E, emissive: 0xC9A227, emissiveIntensity: .35, roughness: .3, metalness: .3 }), 0, 2.5, 0);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: col(0xFFFFFF).multiplyScalar(2.2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.scale.set(5, 5, 1); halo.position.y = 2.5; g.add(halo);
    const ring = add(g, new THREE.RingGeometry(.9, 1.15, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xC9A227, transparent: true, depthWrite: false }), 0, .03, 0, { cast: false });
    g.userData = { head, halo, ring };
    return g;
  };
  const A = pin(...CITIES.amritsar), B = pin(...CITIES.meerut);
  const threadMat = new THREE.MeshStandardMaterial({ color: 0xE3B53A, emissive: 0xC9A227, emissiveIntensity: .55, metalness: .7, roughness: .3, transparent: false });
  const thread = new THREE.Mesh(new THREE.BufferGeometry(), threadMat); thread.castShadow = true; G.add(thread);
  const spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: col(0xFFFFFF).multiplyScalar(2.2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); spark.scale.set(3.4, 3.4, 1); G.add(spark);
  let lastLift = -1;
  const TUBE = 160, RAD = 8;
  const setThread = (draw, lift) => {
    if (Math.abs(lift - lastLift) > .012 || (lift === 0 && lastLift !== 0) || (lift === 1 && lastLift !== 1)) {
      lastLift = lift;
      const a = A.position, b = B.position, pts = [];
      const side = new THREE.Vector3(b.z - a.z, 0, -(b.x - a.x)).normalize();
      for (let i = 0; i <= 60; i++) {
        const t = i / 60, bend = Math.sin(t * Math.PI) * 2.2;
        pts.push(new THREE.Vector3(lerp(a.x, b.x, t) + side.x * bend, .12 + lift * 13 * Math.sin(t * Math.PI) + 2.3 * (1 - lift) * 0 , lerp(a.z, b.z, t) + side.z * bend));
      }
      pts[0].y = pts[60].y = .12;
      thread.geometry.dispose();
      thread.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), TUBE, .15, RAD, false);
      thread.userData.curve = new THREE.CatmullRomCurve3(pts);
    }
    const n = Math.floor(cl(draw) * TUBE);
    thread.geometry.setDrawRange(0, n * RAD * 6);
    if (thread.userData.curve) { const p = thread.userData.curve.getPointAt(cl(draw, .001, 1)); spark.position.copy(p); }
    spark.material.opacity = draw > .01 && draw < .995 ? 1 : 0;
  };
  G.userData = { plane, pm, edge, A, B, thread, threadMat, spark, setThread };
  return G;
}

// ---------- rose petals (in camera space) ----------
function buildPetals(camera, N) {
  const sh = new THREE.Shape();
  sh.moveTo(0, -.5); sh.bezierCurveTo(.5, -.38, .58, .22, .2, .47); sh.quadraticCurveTo(0, .36, -.2, .47); sh.bezierCurveTo(-.58, .22, -.5, -.38, 0, -.5);
  const g = new THREE.ShapeGeometry(sh, 10);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, .32 * x * x + .12 * (y + .5) * (y + .5)); }
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .5, side: THREE.DoubleSide, emissive: 0x220808, emissiveIntensity: .3 });
  const mesh = new THREE.InstancedMesh(g, m, N); mesh.frustumCulled = false;
  seed(9);
  const cols = [0xB3122E, 0xC92A45, 0xE58CA0, 0xF3C1CC, 0xF8F2EC, 0x9E0F28];
  const P = [];
  for (let i = 0; i < N; i++) {
    P.push({ x: rr(-11, 11), y: rr(-7, 7), z: rr(-16, -2.5), s: rr(.13, .24), rx: rr(0, TAU), ry: rr(0, TAU), rz: rr(0, TAU), vr: [rr(-1.4, 1.4), rr(-1.8, 1.8), rr(-1, 1)], vy: rr(.28, .6), sw: rr(.3, .9), ph: rr(0, TAU) });
    mesh.setColorAt(i, col(cols[i % cols.length]));
  }
  mesh.instanceColor.needsUpdate = true;
  camera.add(mesh);
  const o = new THREE.Object3D();
  const update = (dt, t, density, spread) => {
    mesh.count = Math.round(N * cl(density));
    for (let i = 0; i < mesh.count; i++) {
      const q = P[i];
      q.y -= q.vy * dt; q.x += Math.sin(t * .7 + q.ph) * q.sw * dt * .6 + .12 * dt;
      q.rx += q.vr[0] * dt; q.ry += q.vr[1] * dt; q.rz += q.vr[2] * dt;
      if (q.y < -7.5) { q.y = 7.5; q.x = rr(-11, 11); q.z = rr(-16, -2.5); }
      if (q.x > 11.5) q.x = -11.5;
      o.position.set(q.x * spread, q.y, q.z); o.rotation.set(q.rx, q.ry, q.rz); o.scale.setScalar(q.s); o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  return { mesh, update };
}

// ---------- the flower shower over the couple ----------
function buildShower() {
  seed(88);
  const G = new THREE.Group();
  const rose = new THREE.LatheGeometry([[.001, -.05], [.05, -.045], [.075, -.01], [.07, .03], [.045, .05], [.02, .035], [.001, .04]].map(p => new THREE.Vector2(p[0], p[1])), 9);
  const mari = bush(.075, 1, .22);
  const sh = new THREE.Shape(); sh.moveTo(0, -.5); sh.bezierCurveTo(.5, -.38, .58, .22, .2, .47); sh.quadraticCurveTo(0, .36, -.2, .47); sh.bezierCurveTo(-.58, .22, -.5, -.38, 0, -.5);
  const petal = new THREE.ShapeGeometry(sh, 6); { const p = petal.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, .3 * x * x + .1 * (y + .5) * (y + .5)); } petal.computeVertexNormals(); }
  const mk = (geo, n, cols, scale) => {
    const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .55, side: THREE.DoubleSide, flatShading: geo === mari }), n);
    m.frustumCulled = false; m.castShadow = false;
    const P = [];
    for (let i = 0; i < n; i++) { P.push({ x: rr(-2.6, 2.6), z: rr(-1.6, 1.6), ph: rnd(), sp: rr(.28, .5), sw: rr(.2, .6), r: [rr(0, TAU), rr(0, TAU), rr(0, TAU)], vr: [rr(-2, 2), rr(-2, 2), rr(-2, 2)], s: scale * rr(.8, 1.25) }); m.setColorAt(i, col(cols[i % cols.length])); }
    m.instanceColor.needsUpdate = true; G.add(m);
    return { m, P, n };
  };
  const sets = [mk(rose, 60, [0xB3122E, 0xC92A45, 0xE58CA0, 0xF7F1EC], 1.25), mk(mari, 60, [0xF08A1C, 0xF6B42A], 1.1), mk(petal, 150, [0xB3122E, 0xC92A45, 0xE58CA0, 0xF3C1CC, 0xF8F2EC], .13)];
  const o = new THREE.Object3D(), TOP = 6.2, H = 5.4;
  const update = (t, amt, base) => {
    G.visible = amt > .001;
    if (!G.visible) return;
    sets.forEach(({ m, P, n }) => {
      m.count = Math.round(n * amt);
      for (let i = 0; i < m.count; i++) {
        const q = P[i], f = ((t * q.sp + q.ph) % 1);
        o.position.set(q.x + Math.sin(t * 1.3 + q.ph * 9) * q.sw * .4, base + TOP - f * H, q.z + Math.cos(t * 1.1 + q.ph * 7) * q.sw * .3);
        o.rotation.set(q.r[0] + t * q.vr[0], q.r[1] + t * q.vr[1], q.r[2] + t * q.vr[2]);
        o.scale.setScalar(q.s * (f > .96 ? (1 - f) / .04 : 1)); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    });
  };
  return { G, update };
}
// ---------------------------------------------------------------------------
// Part 5: moods, camera, choreography, public API.
// Timeline is in viewport heights (vh) of scroll through the film.
// map 0-135 · temples 135-310 · bridge 310-500 · families 500-610 · events 610-880
// sahib 880-985 · tanya 985-1090 · countdown 1090-1190
// ---------------------------------------------------------------------------
const MOODS = {
  map: { top: '#AFC6D4', hor: '#F6E9CE', bot: '#C8AE86', sun: '#FFEBCB', sunI: 2.2, el: 64, az: -25, hs: '#FFF4E4', hg: '#A07A56', hi: .8, env: .55, exp: 1.0, fn: 160, ff: 800, stars: 0, lamps: 0, sa: .5, moon: 0 },
  day: { top: '#8DB3D0', hor: '#F4E0BA', bot: '#B89A70', sun: '#FFE0AA', sunI: 2.8, el: 32, az: -38, hs: '#FFF1DC', hg: '#8E6A48', hi: .55, env: .5, exp: 1.0, fn: 120, ff: 620, stars: 0, lamps: 0, sa: 1, moon: 0 },
  afternoon: { top: '#9CB6CB', hor: '#F6D6A2', bot: '#B08F66', sun: '#FFD092', sunI: 2.7, el: 22, az: -48, hs: '#FFEACC', hg: '#8A6444', hi: .5, env: .48, exp: 1.02, fn: 100, ff: 560, stars: 0, lamps: .15, sa: 1.1, moon: 0 },
  haldi: { top: '#E6C765', hor: '#FBE39A', bot: '#C9A860', sun: '#FFD35A', sunI: 2.9, el: 30, az: 200, hs: '#FFF0B8', hg: '#9A7A3A', hi: .6, env: .5, exp: 1.02, fn: 150, ff: 640, stars: 0, lamps: .1, sa: 1.1, moon: 0 },
  mehndi: { top: '#A5B67A', hor: '#EEDF9E', bot: '#9A9460', sun: '#FFE196', sunI: 2.6, el: 18, az: 215, hs: '#EEF0C0', hg: '#6E7440', hi: .58, env: .45, exp: 1.03, fn: 150, ff: 620, stars: 0, lamps: .45, sa: 1, moon: 0 },
  dusk: { top: '#3A3D6B', hor: '#EE9868', bot: '#6A4A50', sun: '#FF9656', sunI: 1.6, el: 4, az: 18, hs: '#C79AC0', hg: '#4A3440', hi: .55, env: .3, exp: 1.1, fn: 110, ff: 520, stars: .25, lamps: 1, sa: 1.3, moon: 0 },
  morning: { top: '#EDD1C4', hor: '#FFF0DC', bot: '#D6BCA0', sun: '#FFE9C8', sunI: 3.1, el: 15, az: 160, hs: '#FFF4E8', hg: '#A08060', hi: .8, env: .6, exp: 1.1, fn: 150, ff: 640, stars: 0, lamps: .3, sa: 1.2, moon: 0 },
  evening: { top: '#272C55', hor: '#C27C64', bot: '#3E2E36', sun: '#FF8A50', sunI: .9, el: 2, az: 28, hs: '#8A7AA8', hg: '#2E2430', hi: .45, env: .2, exp: 1.12, fn: 90, ff: 440, stars: .55, lamps: 1, sa: .9, moon: 0 },
  night: { top: '#0A1128', hor: '#1E2C52', bot: '#0B0F1E', sun: '#A3B6EA', sunI: .6, el: 40, az: 150, hs: '#40508A', hg: '#1A1622', hi: .42, env: .12, exp: 1.15, fn: 40, ff: 300, stars: 1, lamps: 1, sa: 0, moon: 1 }
};
// pixar cut: blue skies, green ground, clearer air
Object.assign(MOODS.day, { top: '#5AA9E6', hor: '#E4F3F5', bot: '#7DB85A', hg: '#5E9A4A', fn: 200, ff: 1000 });
Object.assign(MOODS.afternoon, { top: '#6DB2E8', hor: '#F6EBCB', bot: '#7DB85A', hg: '#5E9A4A', fn: 180, ff: 900 });
Object.assign(MOODS.haldi, { top: '#7CC0EE', hor: '#FFF2C2', bot: '#86BC5A', hg: '#7A9A3A', fn: 220, ff: 1000 });
Object.assign(MOODS.mehndi, { top: '#7FCBE0', hor: '#EAF6CC', bot: '#74B058', hg: '#5A8A40', fn: 220, ff: 1000 });
Object.assign(MOODS.morning, { top: '#F2C4D4', hor: '#FFF0E0', bot: '#86BC5A', hg: '#6E9A50', fn: 220, ff: 1000 });
Object.assign(MOODS.dusk, { bot: '#3E5A40', hg: '#3A4A38' }); Object.assign(MOODS.evening, { bot: '#2A3E30', hg: '#26342A' }); Object.assign(MOODS.night, { bot: '#0C1A16', hg: '#141E18' });
// colour grade per mood: bloom amount and threshold, saturation, contrast, vignette, split-tone (shadow, highlight)
const GRADE = {
  map: { bloom: .25, thr: 1.1, sat: 1.04, con: .12, vig: .12, tint: .1, shT: '#5A4A70', hiT: '#FFE0A8' },
  day: { bloom: .3, thr: 1.15, sat: 1.12, con: .22, vig: .06, tint: .12, shT: '#3A5A80', hiT: '#FFE6B8' },
  afternoon: { bloom: .34, thr: 1.1, sat: 1.12, con: .24, vig: .09, tint: .18, shT: '#3E5484', hiT: '#FFD690' },
  haldi: { bloom: .36, thr: 1.1, sat: 1.14, con: .2, vig: .08, tint: .2, shT: '#6A5A30', hiT: '#FFE070' },
  mehndi: { bloom: .36, thr: 1.1, sat: 1.12, con: .22, vig: .09, tint: .16, shT: '#2E6A5A', hiT: '#FFEAA0' },
  dusk: { bloom: .6, thr: .95, sat: 1.12, con: .24, vig: .3, tint: .3, shT: '#4A3A90', hiT: '#FFB070' },
  morning: { bloom: .36, thr: 1.15, sat: 1.1, con: .2, vig: .08, tint: .16, shT: '#6A4A78', hiT: '#FFE0C0' },
  evening: { bloom: .65, thr: .9, sat: 1.1, con: .24, vig: .34, tint: .32, shT: '#3A3A98', hiT: '#FFA868' },
  night: { bloom: .75, thr: .8, sat: 1.06, con: .2, vig: .38, tint: .26, shT: '#2A40A0', hiT: '#FFD8A0' }
};
for (const k in MOODS) Object.assign(MOODS[k], GRADE[k]);
const MOOD_Y = [[0, 'map'], [115, 'map'], [178, 'day'], [300, 'day'], [430, 'afternoon'], [640, 'afternoon']];
const MOOD_S = [[0, 'afternoon'], [STATION_S[0] - 45, 'mehndi'], [STATION_S[0] + 14, 'mehndi'], [STATION_S[1] - 45, 'haldi'], [STATION_S[1] + 14, 'haldi'], [STATION_S[2] - 45, 'dusk'], [STATION_S[2] + 14, 'dusk'], [STATION_S[3] - 45, 'morning'], [STATION_S[3] + 16, 'morning'], [STATION_S[3] + 52, 'evening'], [STATION_S[3] + 94, 'night']];

function moodBlend(keys, x, out) {
  let i = 0; while (i < keys.length - 2 && x > keys[i + 1][0]) i++;
  const [x0, a] = keys[i], [x1, b] = keys[Math.min(i + 1, keys.length - 1)];
  const t = x1 === x0 ? 0 : ss(x0, x1, x);
  const A = MOODS[a], B = MOODS[b];
  for (const k in A) {
    if (typeof A[k] === 'number') out[k] = lerp(A[k], B[k], t);
    else { out[k] = out[k] || new THREE.Color(); out[k].copy(col(A[k])).lerp(col(B[k]), t); }
  }
  return out;
}

// ---------- camera tracks ----------
const CH = ['tx', 'ty', 'tz', 'el', 'az', 'fov', 'dist', 'ox', 'oy', 'up'];
function track(keys) {
  const xs = keys.map(k => k.y), fns = {};
  CH.forEach(c => { fns[c] = monotone(xs, keys.map(k => k[c])); });
  return y => { const o = {}; CH.forEach(c => { o[c] = fns[c](y); }); return o; };
}
function worldKeys(a) {
  const mob = a < .9, fit = e => Math.pow(Math.max(1, 1.55 / a), e);
  const vis0 = Math.max(38, Math.min(54, 26 / a)), oyM = mob ? 0 : .1;
  const K = [], k = (y, o) => K.push(Object.assign({ y, ox: 0, oy: 0, up: 1 }, o));
  const d = (visH, fov) => visH / (2 * Math.tan(fov * Math.PI / 360));
  k(0, { tx: 0, ty: .42, tz: -12, el: 90, az: 0, fov: 9, dist: d(vis0, 9), up: 0, oy: oyM });
  k(22, { tx: 0, ty: .42, tz: -12, el: 88.5, az: 0, fov: 9.4, dist: d(vis0 * .95, 9.4), up: .05, oy: oyM });
  k(112, { tx: 0, ty: 2, tz: -14, el: 38, az: 0, fov: 38, dist: d(66, 38) * fit(.85) });
  k(135, { tx: 0, ty: 3.5, tz: -16, el: 31, az: 0, fov: 39, dist: d(74, 39) * fit(.85) });
  if (!mob) {
    k(192, { tx: 0, ty: 8.5, tz: -22, el: 11.5, az: 0, fov: 40, dist: 88 * fit(1) });
    k(296, { tx: 0, ty: 7, tz: -17, el: 10.5, az: 4, fov: 40, dist: 72 * fit(1) });
  } else {
    k(192, { tx: GT.x + 4, ty: 7.5, tz: -22, el: 12, az: -10, fov: 46, dist: 60 });
    k(222, { tx: GT.x + 5, ty: 7.5, tz: -22, el: 11, az: -5, fov: 46, dist: 56 });
    k(272, { tx: JT.x - 4, ty: 8, tz: -22, el: 11, az: 5, fov: 46, dist: 58 });
    k(310, { tx: JT.x - 8, ty: 7, tz: -20, el: 13, az: 8, fov: 46, dist: 66 });
  }
  k(342, { tx: 0, ty: 2.2, tz: -.6, el: 14, az: 0, fov: 38, dist: 33 * fit(.85) });
  k(388, { tx: 0, ty: 2.2, tz: -.3, el: 13, az: 2, fov: 38, dist: 26 * fit(.75) });
  k(420, { tx: 0, ty: 2.35, tz: 0, el: 12, az: 8, fov: 36, dist: 14 * fit(.6) });
  k(440, { tx: 0, ty: 2.4, tz: 0, el: 11, az: 22, fov: 36, dist: 11 * fit(.5) });
  k(470, { tx: 0, ty: 2.45, tz: 0, el: 12, az: 6, fov: 36, dist: 10.8 * fit(.5) });
  k(500, { tx: 0, ty: 2.45, tz: 0, el: 12, az: 7, fov: 36, dist: 10.6 * fit(.5) });
  k(520, { tx: 0, ty: 2.4, tz: 0, el: 12, az: 10, fov: 36, dist: 10.2 * fit(.4), ox: mob ? 0 : .2, oy: mob ? .26 : 0 });
  k(594, { tx: 0, ty: 2.4, tz: 0, el: 13, az: 22, fov: 36, dist: 9.6 * fit(.4), ox: mob ? 0 : .2, oy: mob ? .26 : 0 });
  k(612, { tx: 5, ty: 1.8, tz: 2, el: 14, az: 42, fov: 38, dist: 15 * fit(.5) });
  k(630, { tx: 11.5, ty: 1.4, tz: 5.2, el: 17, az: 72, fov: 38, dist: 13 * fit(.5) });
  return K;
}
const CCH = ['d', 'phi', 'u', 'f', 'lx', 'ly', 'w', 'fov', 'ox', 'oy'];
function carTrack(a) {
  const mob = a < .9, fit = e => Math.pow(Math.max(1, 1.55 / a), e);
  const K = [], k = (y, o) => K.push(Object.assign({ y, lx: 0, ly: 1.1, w: 0, ox: 0, oy: 0, fov: 38 }, o));
  const chase = (y, o = {}) => k(y, Object.assign({ d: 12.5 * fit(.55), phi: 16, u: 4.2, f: 7, lx: 1.5 }, o));
  // at each event: from the car's right side, looking across it at the set on its left
  const reveal = (y, phi, o = {}) => k(y, Object.assign({ d: 10.5 * fit(.5), phi, u: 5.4, f: 0, lx: 0, ly: 1.6, w: 1, fov: 42, ox: mob ? 0 : .15, oy: mob ? -.15 : 0 }, o));
  k(626, { d: 12.5 * fit(.5), phi: -112, u: 4.8, f: .2, lx: -1, ly: 1.3 });
  chase(648); chase(830);
  VENUE_Y.forEach(([a, b, c], i) => { reveal(b + 1, 84); reveal(c - 3, 94); if (i < 3) chase(c + 9, { ox: mob ? 0 : .05 }); });
  chase(1066, { d: 13 * fit(.55), phi: 20, u: 4.2 });
  k(1084, { d: 17 * fit(.4), phi: 12, u: 7.5, f: 12, fov: 42 });
  k(1150, { d: 17 * fit(.4), phi: -16, u: 7, f: 12, fov: 42 });
  k(1172, { d: 11.5 * fit(.45), phi: 30, u: 3.4, f: 3, fov: 38, oy: mob ? .1 : .06 });
  k(1220, { d: 11 * fit(.4), phi: 0, u: 2.7, f: 0, ly: 1.5, fov: 34, oy: mob ? .2 : .17 });
  k(1260, { d: 9.8 * fit(.4), phi: 0, u: 2.6, f: 0, ly: 1.5, fov: 33, oy: mob ? .2 : .18 });
  const xs = K.map(q => q.y), fns = {};
  CCH.forEach(c => { fns[c] = monotone(xs, K.map(q => q[c])); });
  return y => { const o = {}; CCH.forEach(c => { o[c] = fns[c](y); }); return o; };
}
// each venue: [approach starts, arrives, leaves]; the car cruises fast between them
const VENUE_Y = [[836, 848, 878], [890, 902, 932], [944, 956, 986], [998, 1010, 1046]];   // pixar cut: after the two character posters
const CAR_S = () => {
  const xs = [600, 628], ys = [0, 0];
  VENUE_Y.forEach(([a, b, c], i) => { xs.push(a, b, c); ys.push(STATION_S[i] - 24, STATION_S[i] - 4, STATION_S[i] + 3); });
  xs.push(1074, 1120, 1165, 1212, 1260); ys.push(STATION_S[3] + 26, STATION_S[3] + 60, STATION_S[3] + 96, STATION_S[3] + 116, STATION_S[3] + 117);
  return monotone(xs, ys);
};

// ---------- init ----------
async function initWorld(canvas, opts = {}) {
  THREE = window.THREE;
  if (!THREE) throw new Error('three.js missing');
  const small = Math.min(innerWidth, innerHeight) < 700;
  try { await Promise.race([Promise.all(['400 40px Marcellus', 'italic 600 40px "Cormorant Garamond"', '400 20px Jost', '300 40px Jost'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]); } catch (e) { }
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let PR = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.4);
  renderer.setPixelRatio(PR);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const post = buildPost(renderer, small); patchShadows(small);
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  makeMaterials(aniso, small);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xF4E3C3, 100, 600);
  const camera = new THREE.PerspectiveCamera(40, 1, .3, 2400);
  scene.add(camera); camera.layers.enable(1);   // layer 1: small things the pools do not reflect
  // image-based light
  const env = pbEnv(renderer, scene);
  // lights
  const hemi = new THREE.HemisphereLight(0xffffff, 0x886644, .6); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 2.5);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 1024 : 4096);
  sun.shadow.bias = -.0004; sun.shadow.normalBias = .04; sun.shadow.camera.near = 1; sun.shadow.camera.far = 420;
  scene.add(sun, sun.target);
  // sky
  const SK = buildSky(); scene.add(SK.sky, SK.stars);
  const ridges = buildRidges(); scene.add(ridges);
  // world
  const ground = buildGround(); scene.add(ground);
  const temple = buildGoldenTemple(); temple.position.set(GT.x, 0, GT.z); temple.scale.setScalar(GS); scene.add(temple);
  const sarovar = buildSarovar(); scene.add(sarovar);
  const jain = buildJainTemple(); jain.position.set(JT.x, 0, JT.z); jain.scale.setScalar(JS); scene.add(jain);
  const gardens = buildGardens(); scene.add(gardens);
  const bridge = buildBridge(); scene.add(bridge);
  const road = buildRoad(); scene.add(road.G);
  const roadside = buildRoadside(road); scene.add(roadside);
  const stations = ['mehndi', 'haldi', 'engagement', 'wedding'].map((kd, i) => {
    const g = buildStation(kd); const { p, l } = road.at(STATION_S[i]);
    g.position.set(p.x + l.x * 13.5, 0, p.z + l.z * 13.5); g.rotation.y = Math.atan2(-l.x, -l.z); g.scale.setScalar(1.25); scene.add(g);
    g.userData.focus = new THREE.Vector3(p.x + l.x * 13.5, 3.4, p.z + l.z * 13.5);
    return g;
  });
  const car = buildCar(); scene.add(car);
  const lights = buildLightRig(scene, road, car, stations, small);
  const groom = makePerson('groom'), bride = makePerson('bride');
  scene.add(groom.G, bride.G);
  groom.G.traverse(o => { if (o.isMesh) o.castShadow = true; }); bride.G.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const map = buildMap(small ? 1536 : 2048); map.position.set(0, .42, -12); scene.add(map);
  // centre the map so the Amritsar-Meerut midpoint sits at (0, 3, -12)
  { const a = map.userData.A.position, b = map.userData.B.position; map.position.x -= (a.x + b.x) / 2; map.position.z -= (a.z + b.z) / 2; }
  const petals = buildPetals(camera, small ? 60 : 90);
  const shower = buildShower(); scene.add(shower.G);
  const particles = buildParticles(scene, stations, small);
  const water = buildWater(renderer, scene, camera, small, post.hdr, [camera, map, ground, road.G], [SK.sky, SK.stars]);

  // paths for the walk
  const gPath = polyPath([[GT.x, .65, GT.z + 4.1 * GS], [GT.x, .3, POOL.z1 + .6], [GT.x + 1.4, .06, .3], [-10.6, .06, .3], [-8.4, .3, 0], [-.85, 1.23, 0]]);
  const bPath = polyPath([[JT.x, .92, JT.z + 3.3], [JT.x, .92, JT.z + 7.4], [JT.x, .06, JT.z + 9.4], [JT.x, .06, .3], [10.6, .06, .3], [8.4, .3, 0], [.85, 1.23, 0]]);
  const gCar = polyPath([[-.85, 1.23, 0], [8.4, .3, 0], [10.4, .06, .5], [10.9, .06, 3.5]]);
  const bCar = polyPath([[.85, 1.23, 0], [8.4, .3, 0], [10.5, .06, .9], [10.9, .06, 4.7]]);
  const sAtX = (path, X) => { for (let q = 0; q <= path.L; q += .1) if (Math.abs(path.at(q).x) <= X) return q; return path.L; };
  const gWalk = monotone([248, 310, 388, 420], [0, sAtX(gPath, 24), sAtX(gPath, 10.6), gPath.L]);
  const bWalk = monotone([248, 310, 388, 420], [0, sAtX(bPath, 24), sAtX(bPath, 10.6), bPath.L]);
  const walkAt = (path, s) => {
    const p = path.at(s), a = path.at(s - .7), b = path.at(s + .7);
    let y = p.y; if (Math.abs(p.x) < 8.4 && Math.abs(p.z) < 1.7) y = deckY(p.x);
    return { x: p.x, y, z: p.z, h: Math.atan2(b.x - a.x, b.z - a.z) };
  };
  // flags
  const flags = [...sarovar.userData.flags, ...jain.userData.flags].map(f => ({ f, base: f.geometry.attributes.position.array.slice() }));
  const riseGroups = [];

  let W = 1, H = 1, aspect = 1, wTrack = null, cTrack = null, carS = CAR_S();
  const resize = (w, h) => {
    W = Math.max(1, w); H = Math.max(1, h); aspect = W / H;
    renderer.setSize(W, H, false); post.resize(); camera.aspect = aspect; camera.updateProjectionMatrix();
    wTrack = track(worldKeys(aspect)); cTrack = carTrack(aspect);
  };
  resize(canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight);

  const mood = {}, tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), up = new THREE.Vector3();
  let openT = null, lastParts = '', slow = 0, frames = 0;
  const templeH = temple.userData.height * GS;

  function frame(y, t, dt) {
    if (!(y >= 0)) y = 0; if (!(dt > 0)) dt = .016;
    dt = Math.min(dt, .1);
    // ----- mood -----
    const s = y < 628 ? 0 : carS(y);
    if (y < 628) moodBlend(MOOD_Y, y, mood); else moodBlend(MOOD_S, s, mood);
    const night = mood.stars;
    SK.u.top.value.copy(mood.top); SK.u.hor.value.copy(mood.hor); SK.u.bot.value.copy(mood.bot); SK.u.sunCol.value.copy(mood.sun);
    const el = mood.el * Math.PI / 180, az = mood.az * Math.PI / 180;
    const sd = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    SK.u.sunDir.value.copy(sd); SK.u.sunAmt.value = mood.sa; SK.u.moon.value = mood.moon;
    SK.stars.material.opacity = night;
    scene.fog.color.copy(mood.hor).lerp(col(0x9AD08A), .4 * (1 - night)); SK.clouds.rotation.y = t * .004; SK.clouds.material.color.set(0xffffff).lerp(mood.hor, .2).lerp(mood.top, night * .95); scene.fog.near = mood.fn; scene.fog.far = mood.ff;
    hemi.color.copy(mood.hs); hemi.groundColor.copy(mood.hg); hemi.intensity = mood.hi;
    sun.color.copy(mood.sun); sun.intensity = mood.sunI;
    scene.environmentIntensity = mood.env; env.update(mood);
    renderer.toneMappingExposure = mood.exp;
    const dark = col(0x3A3040);
    ridges.userData.layers.forEach(m => { m.material.color.set(0x5E9A50).lerp(mood.hor, .6 - .42 * m.userData.k).lerp(dark, night * .7); });
    M.lampGlow.color.setRGB(1, .85, .55).multiplyScalar(.7 + 1.8 * mood.lamps);
    road.G.userData.lampMat.emissiveIntensity = .15 + 5 * mood.lamps;
    // ----- camera -----
    const wv = wTrack(Math.min(y, 640)), wb = ss(624, 634, y);
    const ctgt = new THREE.Vector3(wv.tx, wv.ty, wv.tz);
    const e2 = wv.el * Math.PI / 180, a2 = wv.az * Math.PI / 180;
    const cpos = new THREE.Vector3(Math.sin(a2) * Math.cos(e2), Math.sin(e2), Math.cos(a2) * Math.cos(e2)).multiplyScalar(wv.dist).add(ctgt);
    let fov = wv.fov, ox = wv.ox, oy = wv.oy, upb = cl(wv.up);
    // car
    const R = road.at(s), F = R.t, Lv = R.l;
    R.p.add(Lv.clone().multiplyScalar(ss(20, 60, s) * 1.9));   // keep to the left lane
    car.position.copy(R.p); car.rotation.y = Math.atan2(F.x, F.z);
    if (wb > 0) {
      const cv = cTrack(Math.max(y, 626));
      const ph = cv.phi * Math.PI / 180;
      const back = F.clone().multiplyScalar(-Math.cos(ph)).add(Lv.clone().multiplyScalar(-Math.sin(ph)));
      const p2 = R.p.clone().add(back.multiplyScalar(cv.d)); p2.y += cv.u;
      let t2 = R.p.clone().add(F.clone().multiplyScalar(cv.f)).add(Lv.clone().multiplyScalar(cv.lx)); t2.y += cv.ly;
      if (cv.w > .001) {
        let best = stations[0], bd = 1e9;
        stations.forEach(g => { const d2 = g.userData.focus.distanceTo(R.p); if (d2 < bd) { bd = d2; best = g; } });
        t2.lerp(best.userData.focus, cl(cv.w) * ss(40, 18, bd));
      }
      cpos.lerp(p2, wb); ctgt.lerp(t2, wb);
      fov = lerp(fov, cv.fov, wb); ox = lerp(ox, cv.ox, wb); oy = lerp(oy, cv.oy, wb); upb = 1;
    }
    camera.position.copy(cpos);
    up.set(0, 0, -1).lerp(new THREE.Vector3(0, 1, 0), ss(0, 1, upb)).normalize();
    camera.up.copy(up); camera.lookAt(ctgt);
    if (Math.abs(camera.fov - fov) > .001) { camera.fov = fov; }
    camera.near = cl(cpos.distanceTo(ctgt) * .02, .3, 6);
    if (Math.abs(ox) > .001 || Math.abs(oy) > .001) camera.setViewOffset(W, H, -ox * W, -oy * H, W, H); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    SK.sky.position.copy(camera.position); SK.stars.position.copy(camera.position);
    ridges.position.x = camera.position.x * .6;
    // sun follows the focus
    fitShadow(sun, sd, cpos, ctgt, small);
    // ----- the map -----
    const introDraw = openT === null ? 0 : easeIO(cl((t - openT - .35) / 1.9));
    const lift = ss(38, 108, y);
    const mu = cl((y - 134) / 36);
    map.visible = mu < 1;
    if (map.visible) {
      const op = 1 - ss(0, 1, mu);
      map.userData.pm.opacity = op; map.userData.edge.opacity = op; map.userData.threadMat.opacity = op;
      const fading = op < .999;
      [map.userData.pm, map.userData.edge, map.userData.threadMat].forEach(m2 => { if (m2.transparent !== fading) { m2.transparent = fading; m2.depthWrite = !fading; m2.needsUpdate = true; } });
      map.userData.edge.visible = op > .4;
      map.userData.setThread(Math.max(introDraw, ss(0, 18, y)), lift);
      [map.userData.A, map.userData.B].forEach((p, i) => {
        const pop = openT === null ? 0 : easeIO(cl((t - openT - (i ? 2.0 : .15)) / .5));
        const k = Math.max(pop, ss(0, 10, y)) * op;
        p.scale.setScalar(Math.max(.001, k)); p.userData.halo.material.opacity = k * (.65 + .35 * Math.sin(t * 3 + i));
        p.userData.halo.scale.setScalar(4.5 + Math.sin(t * 2.4 + i) * .6);
      });
    }
    // ----- temples rise -----
    const showWorld = y > 132 && y < 720;
    [temple, jain, gardens, bridge].forEach(g => { g.visible = showWorld; });
    groom.G.visible = bride.G.visible = showWorld;
    if (showWorld) {
      const gr = easeIO(cl((y - 146) / 40)), jr = easeIO(cl((y - 156) / 40));
      temple.position.y = -(templeH + 1) * (1 - gr); sarovar.userData.rise.position.y = -24 * (1 - gr); sarovar.userData.rise.visible = gr > .01;
      jain.position.y = -30 * (1 - jr);
      const gw = ss(158, 196, y), ge = ss(166, 204, y), gm = ss(162, 200, y);
      gardens.userData.west.scale.y = Math.max(.001, gw); gardens.userData.east.scale.y = Math.max(.001, ge); gardens.userData.mid.scale.y = Math.max(.001, gm);
      gardens.userData.west.visible = gw > .002; gardens.userData.east.visible = ge > .002;
      // bridge assembles from both ends to the centre
      bridge.userData.chh.forEach((c, i) => { const k = easeIO(cl((y - 312 - i * 2) / 14)); c.position.y = -8 * (1 - k); c.visible = k > .01 && !(y > 620 && Math.hypot(camera.position.x - c.position.x, camera.position.z) < 9); });   // on phones the car camera swings right through the pavilion
      bridge.userData.segs.forEach(sg => {
        const k = easeIO(cl((y - (322 + sg.userData.order * 9.5)) / 13));
        const h = sg.userData.home, side = Math.sign(h.x) || 1;
        sg.visible = k > .005;
        sg.position.set(h.x + side * 3 * (1 - k), h.y - 7 * (1 - k) * (1 - k), h.z);
        sg.rotation.set((1 - k) * .9 * side, 0, sg.userData.rot + (1 - k) * .5 * side);
        (sg.userData.lamps || []).forEach(l => { l.material.color.setRGB(1, .85, .55).multiplyScalar(k > .98 ? .7 + 1.8 * Math.max(mood.lamps, .35) : .15); });
      });
      // the walk
      const gd = gWalk(y), bd = bWalk(y);
      const walkAmt = ss(246, 252, y) * (1 - ss(414, 421, y));
      let gp = walkAt(gPath, gd), bp = walkAt(bPath, bd);
      let gh = gp.h, bh = bp.h, gW = walkAmt, bW = walkAmt, gPh = gd / .55 * Math.PI, bPh = bd / .55 * Math.PI;
      let vis = y > 246;
      // meet, bow to each other, then turn and wave to the guests
      const bow = ss(426, 433, y) * (1 - ss(443, 450, y));
      const wave = ss(459, 464, y) * (1 - ss(490, 497, y));
      let nam = 0;
      const hold = ss(497, 507, y) * (1 - ss(605, 610, y));
      const close = ss(452, 462, y) * (1 - ss(605, 610, y));
      if (y > 420 && y < 611) { const tc2 = ss(451, 459, y) * (1 - ss(606, 611, y)); gh = lerp(Math.PI / 2, .12, tc2); bh = lerp(-Math.PI / 2, -.12, tc2); gp.x += .45 * close; bp.x -= .45 * close; }
      shower.update(t, ss(424, 434, y) * (1 - ss(512, 530, y)), deckY(0));
      let gk = 0, bk = 0;
      if (y >= 611) {
        const bu = cl((y - 611) / 10), gu = cl((y - 612.5) / 10);
        const b2 = walkAt(bCar, easeIO(bu) * bCar.L), g2 = walkAt(gCar, easeIO(gu) * gCar.L);
        bp = b2; gp = g2; bh = b2.h; gh = g2.h; bW = Math.pow(Math.sin(Math.PI * bu), .3); gW = Math.pow(Math.sin(Math.PI * gu), .3);
        bPh = easeIO(bu) * bCar.L / .55 * Math.PI; gPh = easeIO(gu) * gCar.L / .55 * Math.PI;
        bk = ss(620.5, 624.5, y); gk = ss(622, 626, y); nam = 0;
      }
      groom.G.position.set(gp.x, gp.y - gk * 1.2, gp.z); groom.G.rotation.y = gh; groom.G.scale.setScalar(1 - gk * .85);
      bride.G.position.set(bp.x, bp.y - bk * 1.2, bp.z); bride.G.rotation.y = bh; bride.G.scale.setScalar(1 - bk * .85);
      groom.G.visible = vis && gk < .99; bride.G.visible = vis && bk < .99;
      const bw = y < 611 ? bow : 0;
      const step = y > 452 && y < 463 ? .35 : 0;
      posePerson(groom, { walk: Math.max(gW, step), phase: y > 452 && y < 463 ? y * 1.6 : gPh, wave, bow: bw, namaste: nam, t, waveSide: -1, hold, holdSide: 1 });
      posePerson(bride, { walk: Math.max(bW, step), phase: y > 452 && y < 463 ? y * 1.6 + 1 : bPh + .8, wave: wave * .95, bow: bw, namaste: nam, t: t + 1.3, waveSide: 1, hold, holdSide: -1 });
    }
    if (!showWorld) shower.G.visible = false;
    // seated couple
    car.userData.seated.forEach((p, i) => { p.G.visible = y > 623.5; posePerson(p, { t: t + i, namaste: 0 }); });
    // ----- the drive -----
    const showRoad = y > 590;
    roadside.visible = showRoad; stations.forEach((g, i) => { g.visible = showRoad && Math.abs(STATION_S[i] - s) < 150; });
    car.userData.wheels.forEach(w => { w.rotation.x = s / .5; });
    car.visible = y > 198;
    const spd = cl(Math.abs(carS(y + .5) - s) / 3);
    if (y > 560) car.userData.ribbons.forEach((m, i) => {
      const p = m.geometry.attributes.position, b = m.userData.base;
      for (let j = 0; j < p.count; j++) {
        const z0 = b[j * 3 + 2], v = -z0 / 1.1;
        p.setX(j, b[j * 3] + Math.sin(t * 9 + v * 5 + i) * .06 * v * (.4 + spd));
        p.setY(j, b[j * 3 + 1] - .35 * v * v * (1 - spd * .6) + Math.sin(t * 7 + v * 6 + i) * .05 * v);
      }
      p.needsUpdate = true;
    });
    const ud = car.userData;
    ud.headMat.emissiveIntensity = .2 + 5 * night; ud.tailMat.emissiveIntensity = .25 + 3.6 * night;
    stations.forEach(g => {
      g.userData.lights.forEach(l => { if (l.material.emissive) l.material.emissiveIntensity = .3 + 3.6 * mood.lamps; });
      if (g.userData.fire) { g.userData.fire.flames.forEach((f, i) => { f.scale.set(1, .85 + .25 * Math.sin(t * 11 + i * 2) + .1 * Math.sin(t * 23 + i), 1); }); }
    });
    lights(mood, t, s);
    // flags
    if (showWorld) flags.forEach(({ f, base }, i) => {
      const p = f.geometry.attributes.position;
      for (let j = 0; j < p.count; j++) { const x = base[j * 3]; p.setZ(j, Math.sin(x * 1.6 - t * 3.2 + i) * .22 * x / 2); }
      p.needsUpdate = true;
    });
    // petals
    const dens = y < 135 ? .3 : y < 620 ? 1 : y < 1070 ? .85 : y < 1165 ? .45 : .3;
    petals.update(dt, t, dens, aspect < 1 ? .6 : 1);
    petals.mesh.material.emissiveIntensity = .3 + night * .4;
    particles.update(renderer, camera, t, y);
    natTick(t, camera);
    water.update(t, y < 720);
    post.render(scene, camera, api.grade || mood);
    // adapt resolution on slow GPUs
    if (!api.warm) return;
    frames++; slow = slow * .95 + dt * .05;
    if (frames > 90 && slow > .0195 && PR > .7) { PR = Math.max(.7, PR - .2); renderer.setPixelRatio(PR); renderer.setSize(W, H, false); post.resize(); frames = 0; slow = .016; }
  }
  const api = {
    frame, resize,
    open(t) { openT = t; },
    setCountdown() { },
    dispose() { renderer.dispose(); },
    _renderer: renderer, _post: post, _scene: scene, _camera: camera, _people: { groom, bride }
  };
  // Warm up in the background: compile every shader off the main thread, then draw each act once into the offscreen
  // target only. Without this the film stalls the first time each act comes on screen. The film never waits for it.
  (async () => {
    const nap = ms => new Promise(r => setTimeout(r, ms));
    await nap(50);
    renderer.setRenderTarget(post.hdr || null); const ready = renderer.compileAsync(scene, camera); renderer.setRenderTarget(null);
    await ready;
    if (post.hdr) for (const y of [150, 200, 40, 330, 470, 600, 700, 850, 905, 958, 1012, 1100, 1200]) { post.hold = true; frame(y, 0, 0); post.hold = false; await nap(120); }
    api.warm = true;
  })().catch(e => console.warn('warm-up skipped', e));
  window.__swtApi = api;
  return api;
}
window.SWT = { init: initWorld, version: 1 };
// ---------------------------------------------------------------------------
// Part 6: post-processing. HDR scene target -> bloom mip chain -> tone map + colour grade.
// ---------------------------------------------------------------------------
function buildPost(renderer, small) {
  const gl = renderer.getContext();
  // no renderable half-float target: the film still plays, drawn straight to the canvas
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return { render: (s, c) => renderer.render(s, c), resize() { } };
  const LEVELS = small ? 4 : 6;
  const rt = (o = {}) => new THREE.WebGLRenderTarget(1, 1, Object.assign({ type: THREE.HalfFloatType, depthBuffer: false }, o));
  // multisampling this target is the dearest thing in the frame: dense screens hide the difference between 2 and 4
  const hdr = rt({ depthBuffer: true, resolveDepthBuffer: false, samples: renderer.getPixelRatio() > 1.2 ? 2 : 4 });
  const mips = Array.from({ length: LEVELS }, () => rt());
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene();
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const quad = new THREE.Mesh(tri); quad.frustumCulled = false; scene.add(quad);
  const vertexShader = 'varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
  const pass = (uniforms, fragmentShader, o = {}) => new THREE.ShaderMaterial(Object.assign({ uniforms, vertexShader, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false }, o));
  // 13-tap downsample; the first one also keeps only what is brighter than white, after exposure
  const down = pass({ src: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 }, exposure: { value: 1 }, thr: { value: 1 } }, `
    uniform sampler2D src; uniform vec2 px; uniform float first, exposure, thr; varying vec2 vUv;
    vec3 t(float x, float y){
      vec3 c = min(max(texture2D(src, vUv + vec2(x, y) * px).rgb, 0.), 60.);
      if (first > .5) { c *= exposure; float l = max(c.r, max(c.g, c.b)), k = clamp(l - thr + .25, 0., .5); c *= max(k * k * 2., l - thr) / max(l, 1e-4); c /= 1. + max(c.r, max(c.g, c.b)) * .12; }
      return c; }
    void main(){
      vec3 c = t(0.,0.) * .125 + (t(-1.,-1.) + t(1.,-1.) + t(-1.,1.) + t(1.,1.)) * .125;
      c += (t(-2.,0.) + t(2.,0.) + t(0.,-2.) + t(0.,2.)) * .0625 + (t(-2.,-2.) + t(2.,-2.) + t(-2.,2.) + t(2.,2.)) * .03125;
      gl_FragColor = vec4(c, 1.); }`);
  const up = pass({ src: { value: null }, px: { value: new THREE.Vector2() }, amt: { value: .8 } }, `
    uniform sampler2D src; uniform vec2 px; uniform float amt; varying vec2 vUv;
    vec3 t(float x, float y){ return texture2D(src, vUv + vec2(x, y) * px).rgb; }
    void main(){ gl_FragColor = vec4((t(0.,0.) * 4. + (t(-1.,0.) + t(1.,0.) + t(0.,-1.) + t(0.,1.)) * 2. + t(-1.,-1.) + t(1.,-1.) + t(-1.,1.) + t(1.,1.)) / 16. * amt, 1.); }`,
    { blending: THREE.AdditiveBlending, transparent: true });
  // the only pass that reaches the canvas: three.js adds ACES and sRGB here, then the grade works on display values
  const final = pass({ src: { value: hdr.texture }, glow: { value: mips[0].texture }, bloom: { value: 0 }, sat: { value: 1 }, con: { value: 1 }, vig: { value: 0 }, shTint: { value: new THREE.Color(0, 0, 0) }, hiTint: { value: new THREE.Color(0, 0, 0) }, tint: { value: 0 } }, `
    uniform sampler2D src, glow; uniform float bloom, sat, con, vig, tint; uniform vec3 shTint, hiTint; varying vec2 vUv;
    void main(){
      gl_FragColor = vec4(max(texture2D(src, vUv).rgb, 0.) + texture2D(glow, vUv).rgb * bloom / toneMappingExposure, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      vec3 c = gl_FragColor.rgb; float l = dot(c, vec3(.2126, .7152, .0722));
      c = mix(vec3(l), c, sat);
      c = mix(c, c * c * (3. - 2. * c), con);                                          // filmic S-curve
      c += (shTint - dot(shTint, vec3(.3333))) * tint * (1. - l) * (1. - l) * l * 4.;     // split tone, balance only
      c += (hiTint - dot(hiTint, vec3(.3333))) * tint * l * l * .6;
      vec2 d = vUv - .5; c *= 1. - vig * smoothstep(.25, .95, dot(d, d) * 2.2);
      c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.; // dither: no banding in the skies
      gl_FragColor = vec4(c, 1.); }`, { toneMapped: true });
  const draw = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(scene, cam); };
  const size = new THREE.Vector2();
  const resize = () => {
    renderer.getDrawingBufferSize(size); hdr.setSize(size.x, size.y);
    mips.forEach((m, i) => m.setSize(Math.max(1, size.x >> i + 1), Math.max(1, size.y >> i + 1)));
  };
  const render = (world, camera, g) => {
    const shadows = renderer.shadowMap.autoUpdate, clear = renderer.autoClear;
    renderer.setRenderTarget(hdr); renderer.render(world, camera);
    renderer.shadowMap.autoUpdate = false;
    if (g.bloom > .001) {
      let src = hdr;
      mips.forEach((m, i) => { down.uniforms.src.value = src.texture; down.uniforms.px.value.set(1 / src.width, 1 / src.height); down.uniforms.first.value = i ? 0 : 1; down.uniforms.exposure.value = renderer.toneMappingExposure; down.uniforms.thr.value = g.thr; draw(down, m); src = m; });
      renderer.autoClear = false;
      for (let i = LEVELS - 1; i > 0; i--) { up.uniforms.src.value = mips[i].texture; up.uniforms.px.value.set(1 / mips[i].width, 1 / mips[i].height); draw(up, mips[i - 1]); }
      renderer.autoClear = clear;
    }
    const u = final.uniforms; u.bloom.value = g.bloom > .001 ? g.bloom : 0; ['sat', 'con', 'vig', 'tint'].forEach(k => { u[k].value = g[k]; }); u.shTint.value.copy(g.shT); u.hiTint.value.copy(g.hiT);
    if (!api.hold) draw(final, null); else renderer.setRenderTarget(null);
    renderer.shadowMap.autoUpdate = shadows;
  };
  const api = { render, resize, hdr, hold: false };   // hold: do everything but touch the canvas
  return api;
}
// ---------------------------------------------------------------------------
// Part 7: water. One shared material for the sarovar, the channel and the lotus pools:
// world-space ripples, one planar reflection for all of them, sun glitter.
// ---------------------------------------------------------------------------
function waterMaterial() {
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.lights, THREE.UniformsLib.fog]);
  const rects = [POOL, CHAN, ...LOTUS].map(r => new THREE.Vector4(r.x0, r.z0, r.x1, r.z1));
  Object.assign(uniforms, { refl: { value: null }, reflM: { value: new THREE.Matrix4() }, reflAmt: { value: 0 }, time: { value: 0 }, rects: { value: rects } });
  return new THREE.ShaderMaterial({
    uniforms, lights: true, fog: true, defines: { OCT: 4 },
    vertexShader: `
      #include <common>
      #include <fog_pars_vertex>
      #include <shadowmap_pars_vertex>
      varying vec3 vW;
      void main(){
        #include <beginnormal_vertex>
        #include <defaultnormal_vertex>
        #include <begin_vertex>
        #include <project_vertex>
        #include <worldpos_vertex>
        #include <shadowmap_vertex>
        #include <fog_vertex>
        vW = (modelMatrix * vec4(position, 1.)).xyz;
      }`,
    fragmentShader: `
      #include <common>
      #include <packing>
      #include <fog_pars_fragment>
      #include <bsdfs>
      #include <lights_pars_begin>
      #include <shadowmap_pars_fragment>
      #include <shadowmask_pars_fragment>
      uniform sampler2D refl; uniform mat4 reflM; uniform float reflAmt, time; uniform vec4 rects[4];
      varying vec3 vW;
      float hash(vec2 p){ vec3 q = fract(p.xyx * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      vec2 noiseGrad(vec2 p){
        vec2 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6. - 15.) + 10.), du = 30. * f * f * (f * (f - 2.) + 1.);
        float a = hash(i), b = hash(i + vec2(1., 0.)), c = hash(i + vec2(0., 1.)), d = hash(i + 1.);
        return du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx);
      }
      void main(){
        // slope of the surface; every octave fades out before it gets smaller than a pixel
        float px = max(length(dFdx(vW.xz)), length(dFdy(vW.xz))), f = .5, a = 1.;
        vec2 g = vec2(0.); mat2 r = mat2(.8, .6, -.6, .8), m = r;
        for (int i = 0; i < OCT; i++) {
          g += noiseGrad(m * vW.xz * f + time * vec2(.32, .21) * (1. + float(i) * .45)) * m * a * (1. - smoothstep(.35, 1.1, px * f));
          f *= 2.1; a *= .68; m = r * m;
        }
        vec3 V = normalize(cameraPosition - vW), n = normalize(vec3(-g.x * .021, 1., -g.y * .021));
        vec3 L = normalize((vec4(directionalLights[0].direction, 0.) * viewMatrix).xyz), sun = directionalLights[0].color;
        float lit = getShadowMask();
        // body: teal green, deeper towards the middle of each pool
        float edge = 0.;
        for (int i = 0; i < 4; i++) { vec2 q = min(vW.xz - rects[i].xy, rects[i].zw - vW.xz); edge = max(edge, min(q.x, q.y)); }
        vec3 body = mix(vec3(.10, .42, .36), vec3(.02, .17, .18), smoothstep(0., 4.5, edge));
        body *= (hemisphereLights[0].skyColor * 1.6 + sun * L.y * mix(.45, 1., lit)) * RECIPROCAL_PI * (1. + dot(g, L.xz) * .35);
        // reflection: follow the bent ray a few metres and look that point up in the mirrored view
        vec3 R = reflect(-V, n); R.y = abs(R.y);
        vec4 q = reflM * vec4(vW + R * 9., 1.);
        vec3 mirror = mix(fogColor, min(texture2D(refl, q.xy / q.w).rgb, 4.), reflAmt) * vec3(.8, 1., .93);
        vec3 c = mix(body, mirror, mix(.08, .86, pow(1. - clamp(dot(V, n), 0., 1.), 2.6)));
        // glitter: the mood's sun, but swung round to the far side (it stands behind the camera most of the day)
        vec2 h = normalize(L.xz), away = -normalize(V.xz); h = normalize(h + away * (abs(dot(h, away)) - dot(h, away) + 1.5));
        vec2 s = g * .15 + noiseGrad(vW.xz * 6. - time * .7) * .06 * (1. - smoothstep(.15, .6, px * 6.));
        vec3 G = normalize(vec3(h.x, V.y + L.y * .22, h.y)), Rg = reflect(-V, normalize(vec3(-s.x, 1., -s.y)));
        c += sun * pow(max(dot(Rg, G), 0.), 900.) * 4. * pow2(1. - V.y) * lit;
        // soft bright line where the water meets the stone
        c += (hemisphereLights[0].skyColor + sun * lit) * .06 * smoothstep(.3, 0., edge + dot(g, vec2(.05)));
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
}

// The mirror pass: the scene seen from below the water, once a frame, only while water is in view.
// hide: things a pool never reflects; follow: the sky objects that ride with the camera
function buildWater(renderer, scene, camera, small, hdr, hide, follow) {
  const Y = -.28, u = M.water.uniforms;
  if (small) M.water.defines.OCT = 3;
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  u.refl.value = rt.texture;
  const boxes = [POOL, CHAN, ...LOTUS].map(r => new THREE.Box3(new THREE.Vector3(r.x0, -.4, r.z0), new THREE.Vector3(r.x1, .4, r.z1)));
  const eye = new THREE.PerspectiveCamera(); eye.matrixWorldAutoUpdate = false;
  const flipY = new THREE.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * Y, 0, 0, 1, 0, 0, 0, 0, 1), flipX = new THREE.Matrix4().makeScale(-1, 1, 1);
  const bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
  const plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4(), fr = new THREE.Frustum(), m4 = new THREE.Matrix4(), size = new THREE.Vector2(), was = [];
  return {
    update(t, on) {
      u.time.value = t; u.reflAmt.value = 0;
      camera.updateMatrixWorld();
      fr.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      if (!on || !boxes.some(b => fr.intersectsBox(b))) return;
      u.reflAmt.value = 1;
      renderer.getDrawingBufferSize(size).multiplyScalar(small ? .45 : .5).ceil(); rt.setSize(size.x, size.y);
      // mirrored camera; flipping x as well keeps triangle winding, so the off-centre shift changes sign too
      eye.matrixWorld.copy(flipY).multiply(camera.matrixWorld).multiply(flipX); eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
      const P = eye.projectionMatrix.copy(camera.projectionMatrix), e = P.elements; e[8] *= -1;
      u.reflM.value.multiplyMatrices(bias, P).multiply(eye.matrixWorldInverse);
      // near plane laid on the water (Lengyel), so nothing below it shows
      plane.normal.set(0, 1, 0); plane.constant = -Y; plane.applyMatrix4(eye.matrixWorldInverse);
      clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
      clip.multiplyScalar(2 / clip.dot(q)); e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w;
      const shadows = renderer.shadowMap.autoUpdate, target = renderer.getRenderTarget();
      hide.forEach((o, i) => { was[i] = o.visible; o.visible = false; });
      follow.forEach(o => o.position.setFromMatrixPosition(eye.matrixWorld));
      renderer.shadowMap.autoUpdate = false; M.water.visible = false;
      renderer.setRenderTarget(rt); renderer.render(scene, eye); renderer.setRenderTarget(target);
      renderer.shadowMap.autoUpdate = shadows; M.water.visible = true;
      follow.forEach(o => o.position.copy(camera.position));
      hide.forEach((o, i) => { o.visible = was[i]; });
    }
  };
}
// ---------------------------------------------------------------------------
// Part 8: GPU particles. One shader, five emitters; every position is a pure function of time.
// ---------------------------------------------------------------------------
const PX_VERT = `
  uniform float t, H, amt, mode, gain, cover, R; uniform vec3 tint, ctr, box; uniform vec4 win; uniform vec2 fr;
  attribute vec4 s; varying vec4 vC;
  float h1(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
  void main(){
    vec3 q = position, p = vec3(0.), c = tint; float k = 0., sz = 0., a = cover, near = .4;
    if (mode < .5) {                                   // fire: tongues, a little smoke, embers
      if (s.w < .34) {
        float u = fract(t * (.8 + .5 * s.x) + s.y), w = 1. - .8 * u;
        p = vec3((q.x - .5) * .5 * w + sin(t * 4. + s.z * 6.3 + u * 5.) * .07 * u, .02 + u * (.95 + .5 * s.x), (q.z - .5) * .5 * w + cos(t * 3.3 + s.y * 6.3 + u * 4.) * .07 * u);
        sz = .5 * (1. - .7 * u); k = smoothstep(0., .15, u) * (1. - u) * .55; c = mix(vec3(2.6, 1.15, .2), vec3(2.6, .32, .03), smoothstep(0., .6, u));
      } else if (s.w < .42) {
        float u = fract(t * .16 + s.y);
        p = vec3(sin(t * .7 + s.z * 6.3) * .3 * u + (s.x - .5) * .3, .9 + u * 2.3, cos(t * .6 + s.x * 6.3) * .3 * u);
        sz = .5 + 1.1 * u; k = sin(u * 3.1416) * .1; c = vec3(1., .72, .5) / gain; a = 1.;
      } else {
        float u = fract(t * (.22 + .2 * s.x) + s.y), g = s.z * 6.3 + t * (1. + s.x) + u * 5.;
        p = vec3((q.x - .5) * .4 + cos(g) * (.08 + .5 * u), .3 + 2.7 * u * (.5 + .5 * q.y), (q.z - .5) * .4 + sin(g) * (.08 + .5 * u));
        sz = .06 * (1. - .5 * u); k = smoothstep(0., .05, u) * (1. - u) * (.7 + .3 * sin(t * 17. + s.z * 40.)) * 1.6; c = mix(vec3(3.6, 1.7, .4), vec3(3., .5, .05), u);
      }
    } else if (mode < 1.5) {                           // cold-pyro fountains, a pair either side of ctr
      float sd = s.x < .5 ? -1. : 1.; p = vec3(ctr.x * sd, ctr.y, ctr.z);
      if (s.w < .015) { sz = 1.1; k = .16 + .03 * sin(t * 19. + s.y * 9.); p.y += .12; }
      else {
        float u = fract(t * .85 + s.y), e = u * 1.15, v = (4. + 2.4 * sqrt(s.z)) * (1. + .07 * sin(t * 1.7 + sd)), g = q.x * 6.2832, o = q.y * q.y * .6 + .05;
        p += vec3(cos(g) * o * e, v * e - 3.1 * e * e, sin(g) * o * e);
        sz = .085 * (1.1 - .5 * u); k = smoothstep(0., .04, u) * pow(1. - u, .8) * (.55 + .45 * sin(t * 31. + s.w * 90.)); c = mix(vec3(1., .8, .46), tint, smoothstep(.0, .5, u));
      }
    } else if (mode < 2.5) {                           // motes: a world-fixed field that wraps around ctr
      p = q * box + vec3(sin(t * .31 + s.x * 6.3), sin(t * .43 + s.y * 6.3) * .4, cos(t * .27 + s.z * 6.3)) * .7;
      p = ctr + mod(p - ctr, box) - box * .5;
      vec3 f = abs(p - ctr) / box * 2.; k = (1. - smoothstep(.7, 1., max(f.x, max(f.y, f.z)))) * smoothstep(.05, .3, p.y);
      k *= pow(.5 + .5 * sin(t * (.7 + s.x) + s.y * 6.3), win.x) * mix(1., smoothstep(4.6, 5.6, abs(p.x - 5.)), win.y);
      sz = win.z * (.6 + .8 * s.w); near = 5.;
    } else {                                           // fireworks: s = slot, star, trail, random
      const float PER = 5.2, UP = .9;
      float cy = t / PER + s.x * .382, n = s.x * 17. + mod(floor(cy), 89.) * 3.7, e0 = fract(cy) * PER - UP, e = e0 - s.z * min(.6, e0 * .55), side = mod(s.x, 2.) * 2. - 1.;
      float rad = R * fr.y * (.7 + .5 * h1(n + 3.));
      float u = side * mix(win.x, win.y, h1(n + 1.)), v = mix(win.z, win.w, h1(n + 2.));
      vec3 o = vec3(u * fr.x, v * fr.y, box.z);
      if (e0 < 0.) { if (s.y < .12) { float w = clamp((e0 + UP) / UP - s.z * .16 - s.y * .13, 0., 1.); o.y *= 1. - (1. - w) * (1. - w); o.x += sin(w * 9. + n) * .25; p = o; k = (1. - s.z) * .3 * (1. - w * .6); sz = .5; c = vec3(1.6, 1., .4); } }
      else if (e > 0.) {
        float core = step(s.w, .22), L = 3.4 * (.8 + .2 * s.w), x = 1. - exp(-2.1 * e);
        p = o + q * rad * x * mix(1., .45, core) * (.93 + .1 * s.w); p.y -= rad * .075 * e * e;
        float z = clamp(1. - e0 / L, 0., 1.); k = z * sqrt(z) * (1. - s.z) * (1. - s.z) * mix(.25, 1., smoothstep(0., .4, e0));
        k *= mix(1., .35 + .65 * step(.45, fract(e0 * 5. + s.w * 13. + s.y * 7.)), smoothstep(1.1, 2., e0));
        float pal = h1(n + 4.) * 4.; c = pal < 1.3 ? vec3(1.5, .7, .13) : pal < 2.2 ? vec3(1.5, .2, .5) : pal < 3.2 ? vec3(1.6, .4, .03) : vec3(1.25, 1.12, .95);
        c = mix(c, vec3(1.4, .95, .45), max(core, .5 * exp(-4. * e0))); sz = .72 * (1. - .6 * s.z);
      }
    }
    vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
    float px = sz * length(modelMatrix[0].xyz) * H * .5 * projectionMatrix[1][1] / max(-mv.z, .1), m = max(px, 1.6);
    k *= amt * gain * smoothstep(near * .4, near, -mv.z) * px * px / (m * m);
    if (k < .002) gl_Position = vec4(2., 2., 2., 1.);
    gl_PointSize = min(m, H * .22); vC = vec4(c * k, a * min(k, 1.));
  }`;
const PX_FRAG = `
  varying vec4 vC;
  void main(){
    float d = 1. - length(gl_PointCoord - .5) * 2.; if (d <= 0.) discard;
    gl_FragColor = vC * d * d * (1. + d);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
function buildParticles(scene, stations, small) {
  seed(404);
  const uT = { value: 0 }, uH = { value: 800 }, size = new THREE.Vector2(), fwd = new THREE.Vector3();
  const V = (...a) => new THREE['Vector' + a.length](...a);
  const mk = (parent, mode, n, o, fill) => {
    const p = [], s = [];
    for (let i = 0; i < n; i++) { if (fill) fill(i, p, s); else { p.push(rnd(), rnd(), rnd()); s.push(rnd(), rnd(), rnd(), rnd()); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('s', new THREE.Float32BufferAttribute(s, 4));
    const u = { t: uT, H: uH, mode: { value: mode } };
    for (const [k, v] of Object.entries(Object.assign({ amt: 1, gain: 1, cover: 0, R: 1, tint: V(1, 1, 1), ctr: V(0, 0, 0), box: V(1, 1, 1), win: V(0, 0, 0, 0), fr: V(1, 1) }, o))) u[k] = { value: v };
    // premultiplied: cover 0 adds light, cover 1 also hides what is behind (needed against bright morning marble)
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: PX_VERT, fragmentShader: PX_FRAG, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    m.frustumCulled = false; m.renderOrder = 5; parent.add(m);
    return { m, u, set(a) { u.amt.value = a; m.visible = a > .001; } };
  };
  const fire = mk(stations[3], 0, small ? 110 : 200, { gain: 1.5, cover: .75 }); fire.m.position.set(0, .92, -.4);
  stations[3].userData.fire.flames.forEach(f => { f.material.color.set(0xFF7A1A); f.material.opacity = .4; f.material.depthWrite = false; });   // the old cones become the flame's core
  const N = small ? 420 : 900;
  const pyroE = mk(stations[2], 1, N, { gain: 3.2, cover: .1, tint: V(1, .55, .16), ctr: V(3.45, .3, 3.3) });
  const pyroW = mk(stations[3], 1, N, { gain: 5, cover: .7, tint: V(1, .5, .1), ctr: V(4.3, .15, 4.3) });
  const flies = mk(scene, 2, small ? 110 : 240, { gain: 3, tint: V(1, .8, .25), ctr: V(0, 1.5, 0), box: V(44, 2.8, 50), win: V(3, 1, .13, 0) });
  const pollen = mk(scene, 2, small ? 90 : 220, { gain: 1.7, tint: V(1, .85, .5), box: V(22, 12, 22), win: V(1.5, 0, .036, 0) });
  const bursts = small ? 5 : 8, stars = small ? 72 : 110, trail = small ? 8 : 10;
  const works = mk(scene, 3, bursts * stars * trail, { gain: 2.2 }, (i, p, s) => {
    const st = Math.floor(i / trail) % stars, b = Math.floor(i / trail / stars), y = 1 - 2 * (st + .5) / stars, r = Math.sqrt(1 - y * y), a = st * 2.39996;
    p.push(Math.cos(a) * r, y, Math.sin(a) * r); s.push(b, st / stars, i % trail / trail, (st * .618034) % 1);
  });
  const FAR = 150, win = (y, a, b, c, d) => ss(a, b, y) * (1 - ss(c, d, y));
  let warm = false;
  return {
    update(renderer, camera, t, y) {
      uT.value = t; uH.value = renderer.getDrawingBufferSize(size).y;
      pyroE.set(win(y, 944, 952, 978, 986)); pyroW.set(win(y, 1000, 1009, 1036, 1046));
      flies.set(Math.max(win(y, 938, 950, 988, 998), ss(1080, 1100, y))); pollen.set(Math.max(win(y, 190, 215, 590, 620), win(y, 836, 846, 915, 930)));
      works.set(ss(1164, 1172, y));
      camera.getWorldDirection(fwd);
      flies.u.ctr.value.set(camera.position.x + fwd.x * 20, 1.5, camera.position.z + fwd.z * 20);
      pollen.u.ctr.value.copy(camera.position).addScaledVector(fwd, 10);
      const wide = camera.aspect >= .9, h = FAR * Math.tan(camera.fov * Math.PI / 360);
      pyroE.u.ctr.value.x = wide ? 3.45 : 2.9; pyroW.u.ctr.value.x = wide ? 4.3 : 2.4;
      // the bursts hang over the horizon the camera faces, clear of the countdown card: either side of it on wide screens, under it on phones
      works.m.position.copy(camera.position); works.m.rotation.y = Math.atan2(fwd.x, fwd.z);
      camera.updateMatrixWorld(); fwd.y = 0; const hz = fwd.normalize().multiplyScalar(FAR).add(camera.position).project(camera).y;
      works.u.fr.value.set(h * camera.aspect, h); works.u.box.value.z = FAR; works.u.R.value = wide ? .36 : .21;
      if (wide) works.u.win.value.set(.66, .86, .5 - hz, .84 - hz); else works.u.win.value.set(.12, .6, .06 - hz, .3 - hz);
      if (!warm) { flies.m.visible = true; warm = true; }   // compile the shared program with the first frame, not mid-film
    }
  };
}
// ---------------------------------------------------------------------------
// Part 9b: everything that grows. Modelled in code once, instanced everywhere, drawn with one material:
// colour attribute = baked light and shade, uv.x = how much of the instance colour (it.c) a vertex takes,
// uv.y = how far it sways in the wind.
// ---------------------------------------------------------------------------
const NAT_T = { value: 0 }, NAT_FAR = 50;
let NAT = null;

function natMaterial(grass) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .85, vertexColors: true, side: THREE.DoubleSide, shadowSide: THREE.BackSide });
  m.onBeforeCompile = s => {
    s.uniforms.natT = NAT_T;
    s.vertexShader = 'uniform float natT;\n' + s.vertexShader
      .replace('#include <color_vertex>', `vColor = color;
        #ifdef USE_INSTANCING_COLOR
          vColor *= mix(vec3(1.), instanceColor, uv.x);
        #endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 natP = (modelMatrix * instanceMatrix[3]).xyz; float natA = natP.x * .31 + natP.z * .23;
          ${grass ? `transformed *= 1. - smoothstep(${(NAT_FAR * .55).toFixed(1)}, ${NAT_FAR.toFixed(1)}, distance(cameraPosition, natP));` : ''}
          transformed.xz += uv.y * (vec2(sin(natT * 1.1 + natA), cos(natT * .83 + natA * 1.4)) + .4 * sin(natT * 2.9 + natA * 3. + position.yx * 3.));
        #endif`);
    // leaves are lit by the crown they belong to, whichever way each one faces
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;');
  };
  m.customProgramCacheKey = () => 'nature' + (grass ? 'G' : '');
  return m;
}

// ---------- mesh buffer ----------
const natBuf = () => ({ p: [], n: [], c: [], u: [], i: [] });
const natPut = (b, p, n, c, tint = 1, sway = 0) => { b.p.push(p.x, p.y, p.z); b.n.push(n.x, n.y, n.z); b.c.push(c[0], c[1], c[2]); b.u.push(tint, sway); return b.p.length / 3 - 1; };
function natGeo(b) {
  const g = new THREE.BufferGeometry();
  [['position', b.p, 3], ['normal', b.n, 3], ['color', b.c, 3], ['uv', b.u, 2]].forEach(([k, a, n]) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)));
  g.setIndex(b.i); return g;
}
const natV = (x, y, z) => new THREE.Vector3(x, y, z);
const natMul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const natShade = k => [lerp(.2, 1.3, k), lerp(.32, 1.2, k), lerp(.36, .8, k)];     // cool and deep inside, warm where the sun lands
const natFib = (i, n) => { const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; return natV(Math.cos(a) * r, y, Math.sin(a) * r); };
// domed clumps spread over a sphere, 0 in the seams and 1 on top of each clump
function natClumps(n) {
  const cs = Array.from({ length: n }, (_, i) => natFib(i, n).add(natV(rr(-.12, .12), rr(-.12, .12), rr(-.12, .12))).normalize()), w = 5.2 / n;
  return d => { let m = 1; for (const c of cs) m = Math.min(m, 2 - 2 * d.dot(c)); return Math.sqrt(Math.max(0, 1 - m / w)); };
}
function natLeaf(b, p, n, dir, len, wid, c, sway, tint = 1) {
  const s = natV().crossVectors(n, dir).normalize().multiplyScalar(wid / 2), m = p.clone().addScaledVector(dir, len * .5).addScaledVector(n, len * .1);
  const a = natPut(b, p, n, natMul(c, .8), tint, sway), l = natPut(b, m.clone().add(s), n, c, tint, sway), r = natPut(b, m.sub(s), n, c, tint, sway);
  b.i.push(a, r, l, l, r, natPut(b, p.clone().addScaledVector(dir, len), n, natMul(c, 1.12), tint, sway));
}
// a closed blob: at(d) gives the surface point in direction d. Shaded by height, facing and how deep a crease it sits in.
function natBlob(b, at, nu, nv, o) {
  const X = natV(1, 0, 0), Y = natV(0, 1, 0), look = d => {
    const t = natV().crossVectors(Math.abs(d.y) > .9 ? X : Y, d).normalize(), q = natV().crossVectors(d, t), e = o.eps || .1;
    const p = at(d), step = (k, l) => at(d.clone().addScaledVector(t, k * e).addScaledVector(q, l * e).normalize());
    const a = step(1, 0), a2 = step(-1, 0), c = step(0, 1), c2 = step(0, -1);
    const n = natV().crossVectors(a.clone().sub(a2), c.clone().sub(c2)).normalize(); if (n.dot(d) < 0) n.negate();
    const cav = p.clone().sub(a.add(a2).add(c).add(c2).multiplyScalar(.25)).dot(n) / o.size;       // above its neighbours: a clump, below: a seam
    return { p, n, k: cl((.16 + .4 * ss(-.7, .9, n.y) + .34 * cl((p.y - o.y0) / (o.y1 - o.y0))) * (1 + cl(cav * 14, -.6, .35))) };
  };
  const base = b.p.length / 3;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const a = i % nu / nu * TAU, h = (j / nv) * Math.PI, v = look(natV(Math.sin(h) * Math.cos(a), Math.cos(h), Math.sin(h) * Math.sin(a)));
    natPut(b, v.p, v.n, natShade(v.k), 1, o.sway || 0);
    if (i < nu && j < nv) { const q = base + j * (nu + 1) + i; if (j) b.i.push(q, q + 1, q + nu + 1); if (j < nv - 1) b.i.push(q + 1, q + nu + 2, q + nu + 1); }
  }
  for (let i = 0; i < o.leaves; i++) {
    const d = natFib(i, o.leaves); d.add(natV(rr(-.1, .1), rr(-.1, .1), rr(-.1, .1))).normalize();
    if (d.y < -.75) continue;
    const v = look(d), dir = natV(rr(-1, 1), rr(-1, 1) + o.hang, rr(-1, 1)); dir.addScaledVector(v.n, -dir.dot(v.n)).normalize().addScaledVector(v.n, rr(.15, .6)).normalize();
    natLeaf(b, v.p.addScaledVector(v.n, -.02 * o.size), v.n.clone().add(natV(rr(-.4, .4), rr(-.2, .5), rr(-.4, .4))).normalize(), dir, o.leaf * rr(.75, 1.25), o.leaf * .62, natShade(cl(v.k * rr(.85, 1.45))), o.sway || 0);
  }
}
// ---------- trunk and boughs ----------
function natLimb(b, p, q, r0, r1, sides, segs, bend, shade) {
  const m = p.clone().lerp(q, .5).add(bend), bark = col(0x7A5538).toArray(), X = natV(1, 0, 0), base = b.p.length / 3;
  for (let j = 0; j <= segs; j++) {
    const t = j / segs, c = p.clone().lerp(m, t).lerp(m.clone().lerp(q, t), t), dir = m.clone().sub(p).lerp(q.clone().sub(m), t).normalize();
    const s = natV().crossVectors(dir, X).normalize(), u = natV().crossVectors(s, dir), r = lerp(r0, r1, t) * (shade[2] && !j ? 1.3 : 1);
    for (let i = 0; i <= sides; i++) {
      const a = i % sides / sides * TAU, n = s.clone().multiplyScalar(Math.cos(a)).addScaledVector(u, Math.sin(a));
      natPut(b, c.clone().addScaledVector(n, r), n, natMul(bark, lerp(shade[0], shade[1], t) * (i % 2 ? .88 : 1.06)), 0, 0);
      if (i < sides && j < segs) { const k = base + j * (sides + 1) + i; b.i.push(k, k + 1, k + sides + 1, k + 1, k + sides + 2, k + sides + 1); }
    }
  }
}
function natBough(b, p, q, r, depth) {
  const L = p.distanceTo(q), bend = natV(rr(-.1, .1), -.12, rr(-.1, .1)).multiplyScalar(L);
  natLimb(b, p, q, r, r * .45, depth ? 5 : 3, depth ? 3 : 2, bend, [.75, .4]);
  if (depth) for (let i = 0; i < 2; i++) { const s = p.clone().lerp(q, .55 + i * .2).addScaledVector(bend, .5); natBough(b, s, s.clone().add(natV(rr(-.5, .5), rr(.35, .6), rr(-.5, .5)).multiplyScalar(L)), r * .5, depth - 1); }
}
// lobes: [x, y, z, rx, ry, rz], all of them reachable from the centre c
function natTree(q, { h, r, c, lobes, boughs, clumps, leaf, hang = -.5 }) {
  const b = natBuf(), C = natV(...c), top = natV(rr(-.15, .15), h, rr(-.15, .15));
  natLimb(b, natV(0, -.05, 0), top, r, r * .62, 7, 4, natV(rr(-.16, .16), 0, rr(-.16, .16)), [1, .6, 1]);
  lobes.slice(0, boughs).forEach(l => natBough(b, top.clone().add(natV(0, -.1, 0)), natV(l[0] * .8, l[1], l[2] * .8), r * .5, q.lite ? 0 : 1));
  const cf = natClumps(clumps), ys = lobes.flatMap(l => [l[1] - l[4], l[1] + l[4]]), sz = Math.max(...lobes.map(l => Math.hypot(l[0], l[2]) + l[3]));
  const kx = sz, ky = (Math.max(...ys) - Math.min(...ys)) / 2, e = natV();
  const at = d => {
    e.set(d.x * kx, d.y * ky, d.z * kx); let t = .2;
    for (const [x, y, z, a, f, g] of lobes) {       // the farthest way out through any lobe
      const ox = (C.x - x) / a, oy = (C.y - y) / f, oz = (C.z - z) / g, dx = e.x / a, dy = e.y / f, dz = e.z / g;
      const A = dx * dx + dy * dy + dz * dz, B = ox * dx + oy * dy + oz * dz, D = B * B - A * (ox * ox + oy * oy + oz * oz - 1);
      if (D > 0) t = Math.max(t, (Math.sqrt(D) - B) / A);
    }
    return C.clone().addScaledVector(e, t * (.87 + .15 * cf(d)));
  };
  natBlob(b, at, ...q.crown, { y0: Math.min(...ys), y1: Math.max(...ys), size: sz, leaves: q.leaves, leaf, hang, sway: .035 });
  return natGeo(b);
}
const natRing = (n, R, y, r, ry, dy = .15) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU + rr(-.25, .25), k = rr(.88, 1.12); return [Math.cos(a) * R, y + rr(-dy, dy), Math.sin(a) * R, r * k, ry * k, r * k]; });

// cypress: a slim flame of overlapping, slightly irregular tiers
function natCypress(q) {
  const b = natBuf(), H = 6.3, T = 8; natLimb(b, natV(0, -.05, 0), natV(0, 1, 0), .13, .1, 5, 1, natV(), [.9, .5, 1]);
  const [nu, nv] = q.cyp, base = b.p.length / 3, ph = Array.from({ length: nu }, () => rr(0, .5));
  const prof = v => .82 * Math.pow(Math.sin(Math.PI * Math.pow(cl(v * .97 + .03), .5)), .75) * (1 - v * .35) + .015;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const k = i % nu, v = j / nv, f = (v * T + ph[k]) % 1, r = prof(v) * (1.1 - .3 * f + .07 * Math.sin(k * 2.4 + j)), a = (i + j * .5) / nu * TAU;
    natPut(b, natV(Math.cos(a) * r, .45 + v * H, Math.sin(a) * r), natV(Math.cos(a), .35, Math.sin(a)).normalize(), natShade(cl(.2 + .45 * v + .38 * (1 - f))), 1, .05 * v * v);
    if (i < nu && j < nv) { const p = base + j * (nu + 1) + i; b.i.push(p, p + nu + 1, p + 1, p + 1, p + nu + 1, p + nu + 2); }
  }
  for (let i = 0; i < q.cypLeaves; i++) {
    const v = Math.pow((i + .5) / q.cypLeaves, 1.25) * .97, a = i * 2.39996, n = natV(Math.cos(a), .3, Math.sin(a)).normalize(), r = prof(v);
    natLeaf(b, natV(Math.cos(a) * r * .93, .4 + v * H, Math.sin(a) * r * .93), n, natV(Math.cos(a) * .28, 1, Math.sin(a) * .28).normalize(), rr(.42, .66) * (1.15 - .5 * v), .24, natShade(cl(rr(.25, .85) + .25 * v)), .05 * v * v);
  }
  return natGeo(b);
}
// one length of clipped hedge, unit sized; ends meet the next length without a step
function natHedge(q) {
  const b = natBuf(), nz = q.hedge, L = q.hedgeLen, W = .24, P = [[-1, 0, -1, 0], [-1.06, .5, -1, .05], [-1, .82, -.8, .5], [-.5, 1, -.2, 1], [.5, 1, .2, 1], [1, .82, .8, .5], [1.06, .5, 1, .05], [1, 0, 1, 0]];
  P.forEach(([x, y, nx, ny], i) => {
    const lump = Array.from({ length: nz }, () => y ? rr(-1, 1) : 0);
    for (let j = 0; j <= nz; j++) {
      const k = lump[j % nz], d = (lump[(j + nz - 1) % nz] - lump[(j + 1) % nz]) * .35, n = natV(nx, ny, d).normalize();
      natPut(b, natV(x * W + nx * .035 * k, (y + ny * .08 * k) * .5, (j / nz - .5) * L), n, natShade(cl(.06 + .46 * y + .24 * k * y + .2 * ny)));
      if (i < 7 && j < nz) { const a = i * (nz + 1) + j; b.i.push(a, a + 1, a + nz + 1, a + 1, a + nz + 2, a + nz + 1); }
    }
  });
  [-.5, .5].forEach(z => { const n = natV(0, .3, z).normalize(), f = natPut(b, natV(0, .25, z * L), n, natShade(.4)) + 1; P.forEach(([x, y]) => natPut(b, natV(x * W, y * .5, z * L), n, natShade(.1 + .5 * y))); for (let i = 0; i < 7; i++) b.i.push(f - 1, f + i, f + i + 1); });
  for (let i = 0; i < q.hedgeLeaves; i++) {
    const s = i % 3 - 1, y = s ? rr(.2, .85) : 1, n = natV(s, s ? .3 : 1, rr(-.3, .3)).normalize();
    natLeaf(b, natV(s ? s * W : rr(-.7, .7) * W, y * .5 - .01, rr(-.48, .48) * L), n, natV(s * .4 + rr(-.4, .4), .8, rr(-.6, .6)).normalize(), rr(.13, .2), .1, natShade(cl(.25 + .45 * y + rr(-.15, .35))));
  }
  return natGeo(b).scale(.5 / W, 2, 1 / L);
}

// ---------- blooms, all of radius about 1, facing up ----------
const NAT_GREEN = [.075, .24, .05];
function natSkirt(b) {             // the leaves a bed flower sits in
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + rr(-.2, .2), d = natV(Math.cos(a), rr(-.1, .25), Math.sin(a)).normalize(); natLeaf(b, natV(d.x * .3, -.75, d.z * .3), natV(d.x * .3, 1, d.z * .3).normalize(), d, rr(1.25, 1.75), .85, natMul(NAT_GREEN, rr(.75, 1.4)), .03, 0); }
}
function natMarigold(q, bed) {     // ruffled tiers, a pompom from any side
  const b = natBuf(), n = q.petals;
  if (bed) natSkirt(b);
  [[-.8, .92], [-.3, 1.05], [.18, 1.02], [.62, .9], [1.08, .66]].slice(q.lite ? 2 : bed ? 1 : 0).forEach(([e, R], k) => {
    const y = Math.sin(e) * .82, r = Math.cos(e) * R + .1, m = natPut(b, natV(0, y - .12, 0), natV(0, 1, 0), [.4, .26, .16], 1, .02);
    for (let i = 0; i < n * 2; i++) {
      const o = i % 2, a = (i + k * .7) / (n * 2) * TAU, f = o ? 1 + .07 * Math.sin(i * 2.6 + k) : .85, c = Math.cos(a), s = Math.sin(a);
      natPut(b, natV(c * r * f, y + (o ? .12 : -.06) + .05 * Math.sin(i * 1.9), s * r * f), natV(c * r, y * 1.2 + (o ? .5 : -.1), s * r).normalize(), natMul(o ? [1, 1, 1] : [.62, .5, .4], lerp(.84, 1, k / 4)), 1, .02);
      b.i.push(m, m + 1 + (i + 1) % (n * 2), m + 1 + i);
    }
  });
  return natGeo(b);
}
function natPetal(b, a, o) {       // cupped petal: root, two shoulders, a centre and a tip
  const at = (r, y, w) => natV(Math.cos(a) * r - Math.sin(a) * w, y, Math.sin(a) * r + Math.cos(a) * w), n = natV(Math.cos(a) * o.nr, 1, Math.sin(a) * o.nr).normalize();
  const root = natPut(b, at(o.r0, o.y0, 0), n, o.c0, o.tint ?? 1, .02), m = natPut(b, at(o.r1 + o.cup, o.y1 - o.cup * .6, 0), n, o.c1, o.tint ?? 1, .02);
  const l = natPut(b, at(o.r1, o.y1, -o.w), n, o.c2, o.tint ?? 1, .02), r = natPut(b, at(o.r1, o.y1, o.w), n, o.c2, o.tint ?? 1, .02), t = natPut(b, at(o.r2, o.y2, 0), n, o.c2, o.tint ?? 1, .02);
  b.i.push(root, m, l, root, r, m, l, m, t, m, r, t);
}
function natRose(q, bed) {         // petals wound in a spiral, tighter and taller towards the heart
  const b = natBuf(), N = q.lite ? 7 : 12;
  if (bed) natSkirt(b);
  for (let i = 0; i < N; i++) {
    const u = i / N, R = lerp(1, .34, u), y = lerp(.08, .62, u), k = lerp(1, .66, u) * (i % 2 ? .9 : 1);
    natPetal(b, i * 2.39996, { r0: .06, y0: -.45, r1: R * .86, y1: y, r2: R * lerp(1.12, .9, u), y2: y + lerp(-.02, .12, u), w: R * .8, cup: .12, nr: lerp(1.2, .5, u), c0: [.2, .13, .16], c1: natMul([.62, .5, .54], k), c2: natMul([1, 1, 1], k) });
  }
  const m = natPut(b, natV(0, .74, 0), natV(0, 1, 0), [.7, .62, .64], 1, .02);     // the furled heart
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, r = i % 2 ? .44 : .36; natPut(b, natV(Math.cos(a) * r, i * .06 + .3, Math.sin(a) * r), natV(Math.cos(a), .8, Math.sin(a)).normalize(), [.4, .3, .33], 1, .02); b.i.push(m, m + 1 + (i + 1) % 5, m + 1 + i); }
  return natGeo(b);
}
function natDaisy(q, bed) {        // two rings of white petals round a yellow eye
  const b = natBuf(), n = q.lite ? 7 : 8;
  if (bed) natSkirt(b);
  for (let k = 0; k < (q.lite ? 1 : 2); k++) for (let i = 0; i < n; i++) natPetal(b, (i + k * .5) / n * TAU, { r0: .12, y0: k * .1, r1: .68 - k * .12, y1: .16 + k * .16, r2: 1.05 - k * .22, y2: .1 + k * .26, w: .3, cup: .02, nr: .5, c0: [.62, .66, .5], c1: [.9, .9, .87], c2: [1, 1, 1] });
  const m = natPut(b, natV(0, .5, 0), natV(0, 1, 0), [1, .6, .06], 0, .02);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; natPut(b, natV(Math.cos(a) * .3, .24, Math.sin(a) * .3), natV(Math.cos(a), .8, Math.sin(a)).normalize(), [.72, .3, .02], 0, .02); b.i.push(m, m + 1 + (i + 1) % 6, m + 1 + i); }
  return natGeo(b);
}
function natLotus(q) {             // three rings of pointed petals, white at the root and pink at the tip
  const b = natBuf(), p = [1, .5, .62], w = [1, .93, .9];
  [[8, 1.12, .22, 1.5], [8, .85, .62, .9], [5, .5, .95, .5]].slice(q.lite ? 1 : 0).forEach(([n, R, y, nr], k) => { for (let i = 0; i < n; i++) natPetal(b, (i + k * .5) / n * TAU, { r0: .1, y0: 0, r1: R * .68, y1: y * .55, r2: R, y2: y, w: R * .3, cup: .07, nr, c0: [.75, .72, .5], c1: w, c2: natMul(p, 1).map((v, j) => lerp(v, w[j], .35)) }); });
  const m = natPut(b, natV(0, .45, 0), natV(0, 1, 0), [1, .62, .1], 0);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; natPut(b, natV(Math.cos(a) * .24, .32, Math.sin(a) * .24), natV(0, 1, 0), [.85, .45, .05], 0); b.i.push(m, m + 1 + (i + 1) % 6, m + 1 + i); }
  return natGeo(b);
}
function natPad() {                // notched leaf with a lifted rim
  const b = natBuf(), n = 14, U = natV(0, 1, 0), m = natPut(b, natV(.12, 0, 0), U, [1.25, 1.2, .9]);
  for (let i = 0; i <= n; i++) { const a = .2 + i / n * (TAU - .4), k = i % 2 ? 1 : .8; natPut(b, natV(Math.cos(a) * .82, .01, Math.sin(a) * .82), U, natMul([.95, 1, .9], k)); natPut(b, natV(Math.cos(a), .06, Math.sin(a)), U, [1.25, 1.1, .75]); }
  for (let i = 0; i < n; i++) { const a = m + 1 + i * 2; b.i.push(m, a + 2, a, a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  return natGeo(b);
}
function natMustard(q) {           // a stand of thin stems, each with a loose yellow head
  const b = natBuf(), n = natV(0, 1, 0);
  for (let i = 0; i < (q.lite ? 7 : 12); i++) {
    const a = i * 2.39996, r = .18 * Math.sqrt(i) * 1.5, h = rr(1.1, 1.7), p = natV(Math.cos(a) * r, 0, Math.sin(a) * r), t = natV(p.x * .25 + rr(-.1, .1), 1, p.z * .25 + rr(-.1, .1)).normalize();
    natLeaf(b, p, n, t, h, .16, natMul(NAT_GREEN, 1.5), .05, 0);
    const top = p.clone().addScaledVector(t, h * .85);
    for (let j = 0; j < 4; j++) { const f = j * 1.57 + a; natLeaf(b, top.clone().setY(top.y + rr(-.15, .1)), n, natV(Math.cos(f), rr(-.1, .7), Math.sin(f)).normalize(), .34, .3, natMul([1, 1, 1], rr(.8, 1.1)), .05); }
  }
  return natGeo(b);
}
function natBanana(q) {            // broad arching leaves with a pale midrib
  const b = natBuf(), G = [.09, .34, .06], n = q.lite ? 4 : 6;
  natLimb(b, natV(0, 0, 0), natV(.08, 2.5, 0), .16, .1, 7, 2, natV(-.1, 0, 0), [1, 1]);
  for (let i = 0; i < b.c.length; i += 3) { const k = b.c[i] * 6; b.c[i] = .2 * k; b.c[i + 1] = .36 * k; b.c[i + 2] = .08 * k; }
  for (let k = 0; k < 9; k++) {
    const a = k * 2.39996, L = rr(1.7, 2.3), up = lerp(.55, 1.35, k / 8), base = b.p.length / 3, c = Math.cos(a), s = Math.sin(a), sh = rr(.8, 1.25);
    for (let j = 0; j <= n; j++) {
      const t = j / n, r = L * t * Math.cos(up * (1 - t * .5)), y = 2.4 + L * t * Math.sin(up) - 1.25 * t * t * (1.5 - up * .6), w = .3 * Math.pow(Math.sin(Math.PI * Math.min(1, .1 + t * .92)), .6) * (j === n ? 0 : 1);
      [-1, 0, 1].forEach(e => natPut(b, natV(c * r - s * w * e, y - Math.abs(e) * w * .3 + (e ? (j % 2) * .04 : 0), s * r + c * w * e), natV(-s * e * .5 + c * .3, 1, c * e * .5 + s * .3).normalize(), natMul(e ? G : [.3, .55, .14], sh * lerp(.7, 1.2, t)), 0, .06 * t));
      if (j < n) [0, 1].forEach(e => { const p = base + j * 3 + e; b.i.push(p, p + 1, p + 3, p + 1, p + 4, p + 3); });
    }
  }
  return natGeo(b);
}
function natTuft(q) {              // tapered blades, lit like the lawn they stand in
  const b = natBuf(), n = natV(0, 1, 0);
  for (let i = 0; i < q.blades; i++) {
    const a = i * 2.39996, r = .1 + .22 * (i % 3), h = rr(.65, 1.1), c = natV(Math.cos(a) * r, 0, Math.sin(a) * r), f = a + rr(-1, 1), w = natV(Math.sin(f), 0, -Math.cos(f)).multiplyScalar(.075), o = natV(Math.cos(a), 0, Math.sin(a)).multiplyScalar(rr(.15, .4));
    const p = (k, y, l, c2, s) => natPut(b, c.clone().addScaledVector(w, k).addScaledVector(o, l).setY(y * h), n, c2, 1, s);
    const x = p(-1, 0, 0, [.62, .66, .6], 0), y = p(1, 0, 0, [.62, .66, .6], 0), z = p(-.75, .55, .35, [.95, .97, .85], .03), u = p(.75, .55, .35, [.95, .97, .85], .03), t = p(0, 1, 1, [1.22, 1.2, .85], .09);
    b.i.push(x, y, z, z, y, u, z, u, t);
  }
  return natGeo(b);
}

// ---------- the kit, built on first use; leaves the random sequence of the layouts untouched ----------
function natKit() {
  if (NAT) return NAT;
  const small = Math.min(innerWidth, innerHeight) < 700, keep = _seed; seed(91);
  const q = small ? { lite: true, crown: [18, 11], leaves: 150, ball: [12, 8], ballLeaves: 16, cyp: [7, 11], cypLeaves: 20, hedge: 5, hedgeLeaves: 6, hedgeLen: 2.4, petals: 6, blades: 4, grass: .25 }
    : { crown: [28, 16], leaves: 260, ball: [18, 11], ballLeaves: 64, cyp: [10, 18], cypLeaves: 50, hedge: 9, hedgeLeaves: 22, hedgeLen: 1.5, petals: 8, blades: 6, grass: 1 };
  const broad = (n, R, o = {}) => natTree(q, Object.assign({ h: 2.9, r: .25, c: [0, 4.1, 0], boughs: n, clumps: 46, leaf: .42, lobes: [...natRing(n, R, 3.85, 1.45, .95), ...natRing(3, .75, 4.7, 1.35, .95), [0, 4.2, 0, 1.6, 1.1, 1.6]] }, o));
  const cf = natClumps(small ? 14 : 22), ball = natBuf();
  natBlob(ball, d => d.clone().multiplyScalar(.86 + .16 * cf(d)), ...q.ball, { y0: -1, y1: 1, size: 1, eps: .12, leaves: q.ballLeaves, leaf: .19, hang: .4 });
  NAT = {
    q, mat: natMaterial(false), grassMat: natMaterial(true), grass: [], v: natV(),
    trees: [broad(5, 1.45), broad(4, 1.3, { c: [0, 4.2, 0] }), broad(3, 1.25, { h: 3.1 }),
      natTree(q, { h: 2.2, r: .27, c: [0, 3.9, 0], boughs: 4, clumps: 60, leaf: .46, lobes: [...natRing(5, 1.35, 3.5, 1.5, 1.35, .3), ...natRing(3, .8, 4.8, 1.4, 1.2, .2), [0, 4, 0, 2, 1.9, 2]] }),                // mango: a full dome
      natTree(q, { h: 3.2, r: .2, c: [0, 5.6, 0], boughs: 3, clumps: 70, leaf: .4, hang: 1.2, lobes: [...natRing(3, .3, 3.9, .85, 1.5, .2), ...natRing(3, .22, 5.7, .8, 1.7, .25), [0, 7.3, 0, .55, 1.7, .55]] })],   // poplar
    ball: natGeo(ball), cypress: natCypress(q), hedge: natHedge(q), pad: natPad(), lotus: natLotus(q), tuft: natTuft(q), mustard: natMustard(q), banana: natBanana(q),
    bloom: [0, 1].map(bed => ({ marigold: natMarigold(q, bed), rose: natRose(q, bed), daisy: natDaisy(q, bed) }))
  };
  _seed = keep; return NAT;
}

// ---------- planting ----------
// trees: { x, z, s, ry, c, v } where v is the variant; without one it alternates between the first three (two on request)
function natPlantTrees(G, list, kinds = 3) {
  const N = natKit(), bins = N.trees.map(() => []), hsl = {};
  list.forEach((t, i) => { const c = col(t.c); c.getHSL(hsl); c.setHSL(hsl.h + Math.sin(i * 5.3) * .012, hsl.s, hsl.l * (1 + Math.sin(i * 2.7) * .1)); bins[t.v ?? i % kinds].push({ ...t, c }); });
  bins.forEach((b, v) => { if (b.length) G.add(instanced(N.trees[v], N.mat, b)); });
}
const natPlantBalls = (G, list) => G.add(instanced(natKit().ball, NAT.mat, list.map((t, i) => ({ ...t, ry: i * 2.4 }))));
const natPlantCypress = (G, list) => G.add(instanced(natKit().cypress, NAT.mat, list.map((t, i) => ({ ...t, ry: i * 2.4, sy: t.s * (1 + .05 * Math.sin(i * 3.1)), sx: t.s, sz: t.s, c: C.cypress }))));
function natPlantHedges(G, list, c = 0x44963F) {
  const N = natKit(), out = [];
  list.forEach(h => { const n = Math.max(1, Math.round(h.sz / N.q.hedgeLen)); for (let i = 0; i < n; i++) { const d = ((i + .5) / n - .5) * h.sz; out.push({ ...h, x: h.x + Math.sin(h.ry) * d, z: h.z + Math.cos(h.ry) * d, sz: h.sz / n * (n > 1 && (i === 0 || i === n - 1) ? 1 : 1.001), c }); } });
  G.add(instanced(N.hedge, N.mat, out));
}
// flowers pick their species from their colour: yellows, oranges and greens are marigolds, whites and teals daisies, pinks and reds roses
function natPlantFlowers(G, list, bed = true) {
  const N = natKit(), bins = { marigold: [], rose: [], daisy: [] }, hsl = {}, k = bed ? 1 : .078, keep = _seed; seed(17);
  list.forEach(f => {
    col(f.c).getHSL(hsl, THREE.SRGBColorSpace); const h = hsl.h * 360;
    bins[hsl.l > .88 || (h > 140 && h < 200) ? 'daisy' : h > 20 && h < 140 ? 'marigold' : 'rose'].push({ ...f, s: f.s * k, rx: bed ? rr(.1, .6) : rr(.7, 1.5), ry: rr(0, TAU), rz: rr(-.3, .3) });
  });
  for (const s in bins) if (bins[s].length) { const m = instanced(N.bloom[bed ? 1 : 0][s], N.mat, bins[s], { cast: false }); m.layers.set(1); G.add(m); }
  _seed = keep;
}
function natPlantLotus(G, pads, blooms) {
  const N = natKit();
  G.add(instanced(N.pad, N.mat, pads.map((p, i) => ({ ...p, ry: i * 2.4 })), { cast: false }));
  G.add(instanced(N.lotus, N.mat, blooms.map((p, i) => ({ ...p, ry: i * 1.7, c: [0xFFF4F4, 0xFFE3EA, 0xFFFFFF][i % 3] })), { cast: false }));
}
// tufts scattered by at(): spots are { x, z }, thinned on phones
function natPlantGrass(G, n, at, size = .3) {
  const N = natKit(), list = [], keep = _seed; seed(n + 3);
  for (let i = 0; i < n * N.q.grass; i++) { const p = at(); if (!p) continue; const s = size * rr(.6, 1.3); list.push({ ...p, y: p.y || 0, sx: s, sy: s * rr(.8, 1.25), sz: s, ry: rr(0, TAU), c: [0x6CB24A, 0x62A844, 0x7DBB50][Math.floor(rnd() * 3)] }); }
  _seed = keep;
  const m = instanced(N.tuft, N.grassMat, list, { cast: false }); m.layers.set(1); G.add(m); N.grass.push(m);
}
function natTick(t, camera) {      // wind, and no grass at all where the camera is far away
  NAT_T.value = t; const v = NAT.v;
  NAT.grass.forEach(m => { m.visible = v.copy(m.boundingSphere.center).applyMatrix4(m.matrixWorld).distanceTo(camera.position) < m.boundingSphere.radius + NAT_FAR; });
}
// ---------------------------------------------------------------------------
// Part 11: soft contact-hardening sun shadows, and the light that glowing things throw.
// ---------------------------------------------------------------------------
// Patches three's shadow lookup. Call before the first render. shadow.radius carries the penumbra growth, see fitShadow().
function patchShadows(small) {
  const K = 'shadowmap_pars_fragment', edge = 'return mix( 1.0, shadow, shadowIntensity );';
  let c = THREE.ShaderChunk[K];
  const a = c.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'), b = c.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )');
  if (a < 0 || b < a || !c.includes(edge)) return;      // another three.js build: keep its stock shadows
  // shadows melt away at the rim of the shadow map instead of stopping at a line
  c = c.replace(edge, 'vec2 rim = abs( shadowCoord.xy - 0.5 ) * 2.0; return mix( 1.0, shadow, shadowIntensity * ( 1.0 - smoothstep( 0.8, 1.0, max( rim.x, rim.y ) ) ) );');
  // PCSS: find how far away the blocker is, then blur by that distance (crisp at the foot, soft at the crown)
  if (!small) c = c.slice(0, a) + `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
      vec2 uv = shadowCoord.xy; float z = shadowCoord.z, tx = 1.0 / shadowMapSize.x, reach = shadowRadius * 0.04, slope = 0.04 / shadowRadius;   // slope: depth per unit of blur on a 45 degree face
      float spin = 6.2831853 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
      float sum = 0.0, hits = 0.0;
      for ( int i = 0; i < 10; i ++ ) {
        float th = float( i ) * 2.3999632 + spin; vec2 o = vec2( cos( th ), sin( th ) ) * sqrt( ( float( i ) + 0.5 ) / 10.0 ) * reach;
        float d = unpackRGBAToDepth( texture2D( shadowMap, uv + o ) );
        if ( d < z - length( o ) * slope ) { sum += d; hits += 1.0; }
      }
      if ( hits > 0.5 ) {
        float r = clamp( ( z - sum / hits ) * shadowRadius, tx * 1.2, reach ); shadow = 0.0;
        for ( int i = 0; i < 18; i ++ ) {
          float th = float( i ) * 2.3999632 + spin; vec2 o = vec2( cos( th ), sin( th ) ) * sqrt( ( float( i ) + 0.5 ) / 18.0 ) * r;
          shadow += texture2DCompare( shadowMap, uv + o, z - length( o ) * slope );
        }
        shadow /= 18.0;
      }
    ` + c.slice(c.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )'));
  THREE.ShaderChunk[K] = c;
}
// Frame the sun's shadow camera on what the film camera is looking at; snapped to texels so shadows do not crawl.
function fitShadow(sun, sd, eye, tgt, small) {
  const dist = eye.distanceTo(tgt), sc = sun.shadow.camera;
  const ext = Math.ceil(cl(dist * (small ? .9 : 1.5), small ? 16 : 32, small ? 72 : 104) / 8) * 8;
  sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.updateProjectionMatrix();
  sun.shadow.radius = small ? 1 : .04 * (sc.far - sc.near) / (2 * ext);
  const texel = 2 * ext / sun.shadow.mapSize.x, snap = v => Math.round(v / texel) * texel;
  // lean the frame away from the camera: nothing behind the lens needs a shadow
  const k = Math.min(.35 * ext / Math.max(dist, 1), .5);
  sun.target.position.set(snap(tgt.x + (tgt.x - eye.x) * k), 0, snap(tgt.z + (tgt.z - eye.z) * k));
  sun.position.copy(sun.target.position).addScaledVector(sd, 160);
}

// A fixed set of lights, made once and only ever dimmed: adding, removing or hiding one would recompile every shader mid-film.
function buildLightRig(scene, road, car, stations, small) {
  const fill = [new THREE.PointLight(0xFFC27A, 0, 24, 1.6), new THREE.PointLight(0xFF9A3A, 0, 15, 1.5)];
  scene.add(...fill);
  const beam = new THREE.SpotLight(0xFFF0D0, 0, 46, .5, .8, 1.1);
  beam.position.set(0, 1, 2.9); beam.target.position.set(0, -.2, 16); car.add(beam, beam.target);
  // pools of light on the ground: additive decals, no per-lamp light cost
  const pool = (c, items, w, d) => {
    const m = new THREE.MeshBasicMaterial({ map: glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)'), color: c, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const im = instanced(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), m, items, { cast: false, receive: false }); im.renderOrder = 4; return im;
  };
  const lamps = pool(0xFFC070, road.G.userData.heads.map(h => ({ x: h.x, y: .09, z: h.z, ry: h.ry })), 11, 15); scene.add(lamps);
  const tail = pool(0xFF1828, [{ x: 0, y: .1, z: -5 }], 5, 6); car.add(tail);
  const head = pool(0xFFE6B8, [{ x: 0, y: .1, z: 13 }], 8, 22); car.add(head);
  const pos = new THREE.Vector3();
  return (mood, t, s) => {
    const night = mood.stars, on = mood.lamps;
    let i = 0; STATION_S.forEach((S, k) => { if (Math.abs(S - s) < Math.abs(STATION_S[i] - s)) i = k; });
    const near = ss(70, 25, Math.abs(STATION_S[i] - s)), g = stations[i], wed = g.userData.fire;
    fill[0].position.copy(g.localToWorld(pos.set(0, 3.4, 1.2))); fill[0].intensity = 11 * on * near;
    fill[1].position.copy(g.localToWorld(pos.set(0, wed ? 1.9 : 2.2, wed ? -.4 : 3.6)));
    fill[1].intensity = near * (wed ? 5 + .9 * Math.sin(t * 13) + .5 * Math.sin(t * 29) : 3.2 * on);
    beam.intensity = 160 * ss(.15, .8, night);
    lamps.material.opacity = .34 * on * (.35 + .65 * night); lamps.visible = on > .05;
    tail.material.opacity = .18 * night; tail.visible = night > .02;
    head.material.opacity = .42 * ss(.15, .8, night); head.visible = night > .15;
  };
}
// ---------------------------------------------------------------------------
// Part 9: surface detail for the shared materials, and the image-based light.
// One small tileable 3D noise volume feeds every surface: mip-mapped, so detail melts away with distance.
// ---------------------------------------------------------------------------
const PB = { lo: false, noise: { value: null } };
const PB_KINDS = ['', 'MARBLE', 'STONE', 'PAVING', 'LAWN', 'GRASS', 'ASPHALT', 'WEAVE', 'GOLD'];

// r: soft clouds · g: distance to the nearest cell centre · b: fine grain · a: a random value per cell
function pbNoise(N) {
  const hash = (x, y, z, k) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483629) ^ Math.imul(k, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); h = Math.imul(h ^ h >>> 15, 2246822519); return ((h ^ h >>> 16) >>> 0) / 4294967295; };
  const grid = (P, k) => Float32Array.from({ length: P * P * P }, (_, i) => hash(i % P, (i / P | 0) % P, i / P / P | 0, k));
  const val = (g, P, x, y, z) => {
    x *= P; y *= P; z *= P;
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), s = t => t * t * (3 - 2 * t), u = s(x - X), v = s(y - Y), w = s(z - Z);
    const at = (a, b, c) => g[(X + a) % P + P * ((Y + b) % P + P * ((Z + c) % P))];
    return lerp(lerp(lerp(at(0, 0, 0), at(1, 0, 0), u), lerp(at(0, 1, 0), at(1, 1, 0), u), v), lerp(lerp(at(0, 0, 1), at(1, 0, 1), u), lerp(at(0, 1, 1), at(1, 1, 1), u), v), w);
  };
  const a4 = grid(4, 1), a8 = grid(8, 2), a16 = grid(16, 3), C = 8, cx = grid(C, 4), cy = grid(C, 5), cz = grid(C, 6), id = grid(C, 7);
  const d = new Uint8Array(N * N * N * 4), put = (i, v) => { d[i] = cl(v) * 255; };
  for (let z = 0, i = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, i += 4) {
    const u = (x + .5) / N, v = (y + .5) / N, w = (z + .5) / N, X = Math.floor(u * C), Y = Math.floor(v * C), Z = Math.floor(w * C);
    let best = 9, who = 0;
    for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let l = -1; l < 2; l++) {
      const q = (X + l + C) % C + C * ((Y + j + C) % C + C * ((Z + k + C) % C));
      const dx = X + l + cx[q] - u * C, dy = Y + j + cy[q] - v * C, dz = Z + k + cz[q] - w * C, r = dx * dx + dy * dy + dz * dz;
      if (r < best) { best = r; who = q; }
    }
    put(i, .5 + (val(a4, 4, u, v, w) * .6 + val(a8, 8, u, v, w) * .4 - .5) * 1.5); put(i + 1, Math.sqrt(best)); put(i + 2, val(a16, 16, u, v, w)); put(i + 3, id[who]);
  }
  const t = new THREE.Data3DTexture(d, N, N, N);
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

const PB_PARS = `
  varying vec3 vPb; uniform highp sampler3D pbNoise;
  vec4 pbT(vec3 p){ return texture(pbNoise, p); }
  float pbSee(float size, float px){ return 1. - smoothstep(.12, .5, px / size); }        // 1 while a feature of this size covers a few pixels
  vec4 pbTG(vec3 p, out vec3 g){ vec2 k = vec2(1., -1.) / 64.; vec4 a = pbT(p + k.xyy), b = pbT(p + k.yyx), c = pbT(p + k.yxy), d = pbT(p + k.xxx);   // cell distance with a smooth gradient
    g = (vec3(1., -1., -1.) * a.g + vec3(-1., -1., 1.) * b.g + vec3(-1., 1., -1.) * c.g + d.g) * 16.; return (a + b + c + d) * .25; }
  vec3 pbBump(vec3 n, float h, vec3 G){ vec3 X = dFdx(-vViewPosition), Y = dFdy(-vViewPosition), a = cross(Y, n), b = cross(n, X); float d = max(dot(X, a), 1e-9);
    vec3 g = ((dFdx(h) + dot(G, dFdx(vPb))) * a + (dFdy(h) + dot(G, dFdy(vPb))) * b) / d; return normalize(n - g / max(1., length(g) * 1.4)); }
`;
// pbC: colour multiplier, pbR: roughness multiplier, pbH: height in metres, pbN: height gradient where it is known
const PB_BODY = `
  vec3 pbC = vec3(1.), pbN = vec3(0.); float pbR = 1., pbH = 0., px = max(length(dFdx(vPb)), length(dFdy(vPb)));
  #if defined(PB_MARBLE) || defined(PB_PAVING)
    vec3 pbG = normalize(cross(dFdx(vPb), dFdy(vPb))); float pbUp = step(.97, abs(pbG.y));
  #endif
  {
  #ifdef PB_MARBLE
    vec4 a = pbT(vPb * .045);
    float slab = 0.;
    vec2 g = vPb.xz / 1.6, e = min(fract(g), 1. - fract(g)) * 1.6; vec3 cell = vec3(floor(g), 0.) * pbUp;   // floors are laid in slabs, each cut from another part of the block
    slab = pbUp * (1. - smoothstep(.008, .008 + max(px * 1.2, .012), min(e.x, e.y))) * pbSee(.09, px);
    vec4 b = pbT(vPb * .085 + (a.rgb - .5) * .5 + cell * .37);
    float v = pow(1. - abs(b.r - .5) * 2., 16.) * smoothstep(.3, .6, a.b), w = pow(1. - abs(b.b - .5) * 2., 10.) * smoothstep(.45, .7, b.r);
    float tone = (fract(sin(dot(cell.xy, vec2(12.99, 78.23))) * 437.5) - .5) * pbUp;
    pbC = (1. + (a.r - .5) * .07 + tone * .05) * mix(vec3(1.), vec3(.68, .69, .71), clamp(v * pbSee(.5, px) + w * .4 * pbSee(.2, px), 0., 1.) * .7);
    pbC *= 1. - .3 * slab; pbR = 1. + (a.b - .5) * .3 + slab * .6; pbH = -.004 * slab;
  #endif
  #ifdef PB_STONE
    vec4 a = pbT(vPb * vec3(.07, .5, .07)), b = pbT(vPb * 2.1);
    float gr = (b.b - .5) * pbSee(.04, px);
    pbC = mix(vec3(.94, .91, .89), vec3(1.07, 1.09, 1.1), a.r) * (1. + gr * .18 + (b.r - .5) * .08); pbR = 1. + gr * .25; pbH = gr * .004;
  #endif
  #ifdef PB_PAVING
    vec2 g = vPb.xz / .8; g.x += step(1., mod(g.y, 2.)) * .5; vec2 id = floor(g), e = min(fract(g), 1. - fract(g)) * .8;
    float j = pbUp * (1. - smoothstep(.012, .012 + max(px * 1.2, .02), min(e.x, e.y))) * pbSee(.1, px), t = fract(sin(dot(id, vec2(12.99, 78.23))) * 437.5) - .5;
    vec4 b = pbT(vPb * .6);
    pbC = (1. + t * .16 * pbUp * pbSee(.8, px) + (b.r - .5) * .12 + (b.b - .5) * .14 * pbSee(.1, px)) * vec3(1. + t * .03, 1., 1. - t * .05); pbC *= 1. - .32 * j; pbH = -.008 * j + (b.b - .5) * .004 * pbSee(.1, px);
  #endif
  #if defined(PB_LAWN) || defined(PB_GRASS)
    vec4 a = pbT(vPb * vec3(.03, 0., .03)), b = pbT(vPb * vec3(.7, 0., .7) + a.r), f = pbT(vPb * vec3(2.6, 0., 2.6));
    float t = (b.r - .5) * pbSee(.35, px), k = (f.b - .5) * pbSee(.05, px);
    pbC = vec3(1. + (a.r - .5) * .16 + t * .22 + (b.b - .5) * .24 * pbSee(.09, px) + k * .3) * mix(vec3(.96, 1., 1.02), vec3(1.07, 1.01, .92), a.b);
    #ifdef PB_LAWN
      float st = sin(vPb.x * 3.14159 / 1.5); st = clamp(st / max(fwidth(st), .12), -1., 1.); pbC *= 1. + st * .055 * pbSee(3., px); pbR = 1. - st * .06;
    #endif
    pbH = t * .03 + k * .02;
  #endif
  #ifdef PB_ASPHALT
    vec4 a = pbT(vPb * 2.4), b = pbT(vPb * vec3(.05, 0., .05));
    float s = pbSee(.055, px), chip = smoothstep(.5, .15, a.g) * s;
    pbC = vec3(1. + (b.r - .5) * .22 + chip * (a.a - .35) * .8); pbR = 1. + (b.r - .5) * .1; pbH = chip * .0016;
    #ifdef USE_MAP
      float x = abs(abs(vMapUv.x - .5) - .25), side = abs(x - .1), worn = 1. - smoothstep(.02, .075, side);          // two lanes, two wheels each
      pbR *= 1. - worn * .2; pbH *= 1. - worn * .7; pbC *= 1. + worn * .1;
    #endif
  #endif
  #ifdef PB_WEAVE
    vec4 a = pbT(vPb * vec3(1.6, .5, 1.6)), b = pbT(vPb * vec3(.7, 6., .7));
    float s = pbSee(.03, px); pbC = vec3(1. + (a.r - .5) * .1 + (b.b - .5) * .1 * s); pbR = 1. + (a.r - .5) * .3 + (b.b - .5) * .3 * s; pbH = (a.r - .5) * .012 * pbSee(.1, px) + (b.b - .5) * .0015 * s;
  #endif
  #ifdef PB_GOLD
    vec3 N; vec4 a = pbT(vPb * .3), b = PB_CELL(vPb * 2.2, N);
    pbC = mix(vec3(.97, .94, .88), vec3(1.05, 1.04, 1.02), a.r); pbR = 1. + (a.r - .5) * .4; pbN = N * (2. * b.g * .003 * 2.2 * pbSee(.057, px));
  #endif
  }
  diffuseColor.rgb *= pbC; roughnessFactor = clamp(roughnessFactor * pbR, .04, 1.);
`;
// Detail is anchored to the baked/instanced geometry (metres, before modelMatrix): identical to world space for
// everything that stands still, and it does not swim on what moves (rising temples, bridge parts, the couple).
function pbSurface(m, kind) {
  const n = PB_KINDS.indexOf(kind), before = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.defines = Object.assign({}, m.defines, { ['PB_' + kind]: '' });
  if (PB.lo) m.defines['PB_CELL(p, g)'] = 'pbT(p)'; else m.defines.PB_BUMP = m.defines['PB_CELL(p, g)'] = 'pbTG(p, g)';
  m.onBeforeCompile = function (s, r) {
    before.call(this, s, r);
    const put = (stage, at, code) => { const t = s[stage]; s[stage] = t.replace(`#include <${at}>`, `#include <${at}>\n` + code); if (s[stage] === t) console.error('pbr: no', at); };
    s.uniforms.pbNoise = PB.noise;
    put('vertexShader', 'common', 'varying vec3 vPb;');
    put('vertexShader', 'project_vertex', 'vPb = position;\n#ifdef USE_INSTANCING\n vPb = (instanceMatrix * vec4(position, 1.)).xyz;\n#endif');
    put('fragmentShader', 'clipping_planes_pars_fragment', PB_PARS);
    put('fragmentShader', 'roughnessmap_fragment', PB_BODY);
    put('fragmentShader', 'normal_fragment_maps', '#ifdef PB_BUMP\n normal = pbBump(normal, pbH, pbN);\n#endif');
  };
  m.customProgramCacheKey = function () { return 'pbr' + n + '|' + (before === THREE.Material.prototype.onBeforeCompile ? '' : key.call(this)); };
  return m;
}
const pbPhys = o => PB.lo ? new THREE.MeshStandardMaterial(o) : new THREE.MeshPhysicalMaterial(o);

// called at the end of makeMaterials
function pbDress(M, small) {
  PB.lo = small; PB.noise.value = pbNoise(small ? 32 : 64);
  M.marble = pbPhys({ color: M.marble.color, roughness: .42 });
  if (!small) { M.marble.clearcoat = .55; M.marble.clearcoatRoughness = .12; }
  M.gold.color.set(0xE8AE44); M.goldSoft.color.set(0xD9A632);
  Object.entries({ marble: 'MARBLE', marbleShade: 'MARBLE', inlay: 'MARBLE', jaali: 'MARBLE', jain: 'MARBLE', jainShade: 'MARBLE', sandstone: 'STONE', paving: 'PAVING', lawn: 'LAWN', lawnDeep: 'LAWN', earth: 'GRASS', gold: 'GOLD', goldSoft: 'GOLD', goldRep: 'GOLD' })
    .forEach(([k, kind]) => pbSurface(M[k], kind));
  return M;
}
// the couple's clothes: a soft silk sheen on computers, plain cloth on phones
function pbSilk(color, sheen, roughness) {
  const m = pbPhys({ color, roughness });
  if (!PB.lo) { m.sheen = .35; m.sheenRoughness = .35; m.sheenColor.set(sheen); }
  return pbSurface(m, 'WEAVE');
}

// ---------- image-based light: day, dusk and night, blended into one map ----------
// scene.environment is always the same texture, so there is nothing to swap, pop or recompile.
function pbEnv(renderer, scene) {
  const W = { dusk: [1, 0], evening: [.65, .35], night: [0, 1] };
  for (const k in MOODS) { const w = W[k] || [0, 0]; MOODS[k].envDusk = w[0]; MOODS[k].envNight = w[1]; }
  const u = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, far: { value: new THREE.Color() }, gnd: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, k: { value: 1 }, cloud: { value: 1 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 top, hor, far, gnd, sun; uniform float k, cloud; varying vec3 d;
      void main(){ vec3 n = normalize(d); float h = n.y, a = atan(n.x, n.z), g = max(dot(n, normalize(vec3(0., .45, 1.))), 0.);
        vec3 c = mix(hor, top, pow(clamp(h, 0., 1.), .6));
        float puff = smoothstep(.45, .85, sin(a * 3. + 1.) * .3 + sin(a * 7. + h * 9.) * .2 + .5) * smoothstep(.12, .3, h) * smoothstep(.75, .45, h);
        c = mix(c, hor * 1.5, puff * cloud);
        c += sun * (pow(g, 24.) * 5. + pow(g, 4.) * .6);
        float line = .035 + .02 * sin(a * 5.) + .012 * sin(a * 13. + 2.);
        vec3 land = mix(far, gnd, smoothstep(0., -.35, h));
        gl_FragColor = vec4(mix(land, c, smoothstep(line - .015, line + .015, h)) * k, 1.); }` }));
  const es = new THREE.Scene(); es.add(sky);
  const pm = new THREE.PMREMGenerator(renderer);
  const maps = [
    ['#D2DAE0', '#FFE8C4', '#CCAE74', '#B48C5C', '#FFDCA4', 1.05, 1],
    ['#B0A4B8', '#FFD0A8', '#C09C78', '#A88464', '#FFB878', 1.7, .5],
    ['#8C98C8', '#D0D0E0', '#A09890', '#847868', '#C8D0F0', 1.8, .2]
  ].map(([t, h, f, g, s, k, c]) => { u.top.value.set(t); u.hor.value.set(h); u.far.value.set(f); u.gnd.value.set(g); u.sun.value.set(s); u.k.value = k; u.cloud.value = c; return pm.fromScene(es, .02); });
  const { width, height } = maps[0];
  const out = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false }); out.texture.mapping = THREE.CubeUVReflectionMapping;
  const w = new THREE.Vector3(-1, 0, 0), tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const mix = new THREE.Mesh(tri, new THREE.ShaderMaterial({
    uniforms: { a: { value: maps[0].texture }, b: { value: maps[1].texture }, c: { value: maps[2].texture }, w: { value: w } }, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 v; void main(){ v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: 'uniform sampler2D a, b, c; uniform vec3 w; varying vec2 v; void main(){ gl_FragColor = texture2D(a, v) * w.x + texture2D(b, v) * w.y + texture2D(c, v) * w.z; }' }));
  mix.frustumCulled = false; const ms = new THREE.Scene(), cam = new THREE.Camera(); ms.add(mix);
  scene.environment = out.texture;
  const update = mood => {
    scene.environmentRotation.y = mood.az * Math.PI / 180;       // the bright side of the map follows the sun
    const d = Math.round(mood.envDusk * 64) / 64, n = Math.round(mood.envNight * 64) / 64;
    if (w.y === d && w.z === n && w.x >= 0) return;
    w.set(1 - d - n, d, n); renderer.setRenderTarget(out); renderer.render(ms, cam); renderer.setRenderTarget(null);
  };
  update(MOODS.map);
  return { update };
}
})();
