// Draw Home — pure game logic (no DOM). Works in the browser (window.Logic) and node (require).
(function (root) {
  'use strict';
  const L = { W: 420, H: 760, TOP: 84, R: 14, SPEED: 95, WM: 10, HM: 4 };

  L.homeRect = h => ({ x: h.x - 36, y: h.y - 40, w: 72, h: 62 });
  const inR = (x, y, r, m) => x > r.x - m && x < r.x + r.w + m && y > r.y - m && y < r.y + r.h + m;
  L.inRect = inR;
  L.homeOf = (lv, id) => lv.homes.find(h => h.id === id);
  L.charOf = (lv, id) => lv.chars.find(c => c.id === id);

  // Can a walker for `id` stand at (x,y)? Walls block with margin, other people's homes block too.
  L.pointFree = (lv, id, x, y) => {
    if (x < 12 || x > L.W - 12 || y < L.TOP + 8 || y > L.H - 10) return false;
    for (const w of lv.walls || []) if (inR(x, y, w, L.WM)) return false;
    for (const h of lv.homes) if (h.id !== id && inR(x, y, L.homeRect(h), L.HM)) return false;
    return true;
  };
  L.segFree = (lv, id, ax, ay, bx, by) => {
    const d = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(d / 3));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      if (!L.pointFree(lv, id, ax + (bx - ax) * t, ay + (by - ay) * t)) return false;
    }
    return true;
  };
  L.atHome = (lv, id, x, y) => inR(x, y, L.homeRect(L.homeOf(lv, id)), 0);

  // ---- path helpers ----
  L.prep = pts => {
    const c = [0];
    for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    return { pts, c, len: c[c.length - 1] };
  };
  L.at = (p, s) => {
    const P = p.pts, C = p.c;
    if (s <= 0 || P.length < 2) return { x: P[0].x, y: P[0].y, dx: 0 };
    if (s >= p.len) { const q = P[P.length - 1]; return { x: q.x, y: q.y, dx: 0 }; }
    let lo = 0, hi = C.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (C[m] <= s) lo = m; else hi = m; }
    const seg = C[hi] - C[lo] || 1, t = (s - C[lo]) / seg;
    return { x: P[lo].x + (P[hi].x - P[lo].x) * t, y: P[lo].y + (P[hi].y - P[lo].y) * t, dx: P[hi].x - P[lo].x };
  };

  // ---- moving hazards ----
  L.hazards = (lv, t) => {
    const out = [];
    for (const ln of lv.lanes || []) {
      const P = ln.n * ln.sp;
      for (let i = 0; i < ln.n; i++) {
        const u = (((ln.off || 0) + i * ln.sp + ln.speed * t) % P + P) % P;
        const x = ln.dir > 0 ? u - 60 : L.W + 60 - u;
        out.push({ k: 'car', x, y: ln.y, w: 50, h: 28, dir: ln.dir, c: (ln.color || 0) + i });
      }
    }
    for (const d of lv.dogs || []) {
      const len = Math.hypot(d.bx - d.ax, d.by - d.ay), per = 2 * len / d.speed;
      const ph = (((t + (d.ph || 0)) % per) + per) % per / per;
      const u = ph < 0.5 ? ph * 2 : 2 - ph * 2;
      out.push({ k: 'dog', x: d.ax + (d.bx - d.ax) * u, y: d.ay + (d.by - d.ay) * u, r: 12,
        dir: (ph < 0.5 ? 1 : -1) * (Math.sign(d.bx - d.ax) || 1) });
    }
    return out;
  };

  // ---- simulation (shared by the game and the solver) ----
  L.makeSim = (lv, paths) => ({
    t: 0, lv, over: null,
    ch: lv.chars.map(c => {
      const p = L.prep(paths[c.id]);
      return { id: c.id, p, s: 0, x: p.pts[0].x, y: p.pts[0].y, dx: 0, done: false, doneT: 0 };
    })
  });
  L.step = (sim, dt) => {
    if (sim.over) return;
    sim.t += dt;
    for (const c of sim.ch) {
      if (c.done) continue;
      c.s += L.SPEED * dt;
      const q = L.at(c.p, c.s);
      c.x = q.x; c.y = q.y; if (q.dx) c.dx = q.dx;
      if (c.s >= c.p.len) { c.done = true; c.doneT = sim.t; }
    }
    const act = sim.ch.filter(c => !c.done);
    for (let i = 0; i < act.length; i++) for (let j = i + 1; j < act.length; j++) {
      const a = act[i], b = act[j];
      if (Math.hypot(a.x - b.x, a.y - b.y) < 2 * L.R + 2) {
        sim.over = { type: 'crash', who: [a.id, b.id], x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, t: sim.t };
        return;
      }
    }
    for (const h of L.hazards(sim.lv, sim.t)) for (const c of act) {
      let hit;
      if (h.k === 'car') {
        const cx = Math.max(h.x - h.w / 2, Math.min(c.x, h.x + h.w / 2));
        const cy = Math.max(h.y - h.h / 2, Math.min(c.y, h.y + h.h / 2));
        hit = Math.hypot(c.x - cx, c.y - cy) < L.R;
      } else hit = Math.hypot(c.x - h.x, c.y - h.y) < L.R + h.r;
      if (hit) { sim.over = { type: h.k, who: [c.id], x: c.x, y: c.y, t: sim.t }; return; }
    }
    if (sim.ch.every(c => c.done)) sim.over = { type: 'win', t: sim.t };
  };
  L.simulate = (lv, paths, maxT) => {
    const s = L.makeSim(lv, paths), lim = maxT || 60;
    while (!s.over && s.t < lim) L.step(s, 1 / 60);
    return s.over || { type: 'timeout' };
  };

  // ---- solver helpers (used by tools/solve.js to prove every level is solvable and to make hints) ----
  L.astar = (lv, id, sx, sy) => {
    const G = 6, cols = Math.ceil(L.W / G) + 1, rows = Math.ceil(L.H / G) + 1, N = cols * rows;
    const free = new Int8Array(N).fill(-1);
    const isFree = k => { if (free[k] < 0) free[k] = L.pointFree(lv, id, (k % cols) * G, ((k / cols) | 0) * G) ? 1 : 0; return free[k] === 1; };
    const home = L.homeOf(lv, id), gx = home.x, gy = home.y - 8;
    const dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1);
    // start: nearest free grid cell reachable in a straight line
    let start = -1, bd = 1e9;
    for (let j = Math.floor(sy / G) - 2; j <= Math.ceil(sy / G) + 2; j++) for (let i = Math.floor(sx / G) - 2; i <= Math.ceil(sx / G) + 2; i++) {
      if (i < 0 || j < 0 || i >= cols || j >= rows) continue;
      const k = j * cols + i, d = Math.hypot(i * G - sx, j * G - sy);
      if (isFree(k) && d < bd && L.segFree(lv, id, sx, sy, i * G, j * G)) { bd = d; start = k; }
    }
    if (start < 0) return null;
    const heap = [];
    const push = (k, f) => { heap.push([f, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    dist[start] = 0; push(start, 0);
    let goal = -1;
    while (heap.length) {
      const [, k] = pop();
      const x = (k % cols) * G, y = ((k / cols) | 0) * G;
      if (L.atHome(lv, id, x, y) && Math.hypot(x - gx, y - gy) < 14) { goal = k; break; }
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const i2 = (k % cols) + di, j2 = ((k / cols) | 0) + dj;
        if (i2 < 0 || j2 < 0 || i2 >= cols || j2 >= rows) continue;
        const k2 = j2 * cols + i2;
        if (!isFree(k2)) continue;
        if (di && dj && (!isFree(k + di) || !isFree(k + dj * cols))) continue;
        const nd = dist[k] + (di && dj ? 1.4142 : 1) * G;
        if (nd < dist[k2]) { dist[k2] = nd; prev[k2] = k; push(k2, nd + Math.hypot(i2 * G - gx, j2 * G - gy)); }
      }
    }
    if (goal < 0) return null;
    const raw = [];
    for (let k = goal; k >= 0; k = prev[k]) raw.push({ x: (k % cols) * G, y: ((k / cols) | 0) * G });
    raw.push({ x: sx, y: sy });
    raw.reverse();
    // string pulling
    const out = [raw[0]];
    let i = 0;
    while (i < raw.length - 1) {
      let j = raw.length - 1;
      while (j > i + 1 && !L.segFree(lv, id, raw[i].x, raw[i].y, raw[j].x, raw[j].y)) j--;
      out.push(raw[j]); i = j;
    }
    return out;
  };

  // Delay a walker by `D` px of path: small loops drawn right at the start (what a player would scribble).
  L.withDelay = (lv, id, path, D) => {
    if (D <= 0) return path;
    const a = path[0], b = path[1];
    let dx = b.x - a.x, dy = b.y - a.y; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const n = Math.max(1, Math.round(D / 90)), r = D / (2 * Math.PI * n);
    for (const [ux, uy] of [[-dy, dx], [dy, -dx], [-dx, -dy], [dx, dy]]) {
      const cx = a.x + ux * r, cy = a.y + uy * r, a0 = Math.atan2(a.y - cy, a.x - cx);
      const loop = [];
      let ok = true;
      for (let k = 1; k <= n * 20; k++) {
        const ang = a0 + (k / 20) * Math.PI * 2;
        const p = { x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r };
        if (!L.pointFree(lv, id, p.x, p.y)) { ok = false; break; }
        loop.push(p);
      }
      if (ok) return [a].concat(loop, path.slice(1));
    }
    return null;
  };

  L.solve = (lv, opts) => {
    opts = opts || {};
    const ids = lv.chars.map(c => c.id), base = {};
    for (const c of lv.chars) { base[c.id] = L.astar(lv, c.id, c.x, c.y); if (!base[c.id]) return { error: 'no route for ' + c.id }; }
    const naive = L.simulate(lv, base);
    const cand = opts.cand || [0, 40, 80, 120, 160, 200, 240, 280, 320, 360, 400, 440, 480, 540, 600, 680, 760];
    const combos = [];
    const rec = (i, acc) => { if (i === ids.length) { combos.push(acc.slice()); return; } for (const d of cand) { acc.push(d); rec(i + 1, acc); acc.pop(); } };
    rec(0, []);
    combos.sort((p, q) => p.reduce((s, v) => s + v, 0) - q.reduce((s, v) => s + v, 0));
    let tried = 0;
    for (const combo of combos) {
      const paths = {}; let bad = false;
      ids.forEach((id, i) => { const p = L.withDelay(lv, id, base[id], combo[i]); if (!p) bad = true; paths[id] = p; });
      if (bad) continue;
      tried++;
      if (L.simulate(lv, paths).type === 'win') return { paths, delays: combo, naive: naive.type, tried };
    }
    return { error: 'no delay combo works', naive: naive.type, tried };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = L; else root.Logic = L;
})(typeof window !== 'undefined' ? window : this);
