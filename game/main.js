// Draw Home — game shell: scaling, input, states, sound, progress.
(function () {
  'use strict';
  const L = window.Logic, G = window.Gfx, LEVELS = window.LEVELS, SOL = window.SOLUTIONS || [];
  const W = L.W, H = L.H, TOP = L.TOP, FONT = G.FONT;
  const cv = document.getElementById('c'), ctx = cv.getContext('2d');
  let DPR = 1, S = 1, OX = 0, OY = 0, paper = null;

  // ---------- persistence ----------
  const KEY = 'drawhome.v1';
  let save = { stars: [] };
  try { save = Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };
  const unlocked = i => i === 0 || (save.stars[i - 1] || 0) > 0;

  // ---------- sound ----------
  let AC = null, muted = save.muted || false;
  const tone = (f, d, type, vol, slide) => {
    if (muted) return;
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime;
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
      g.gain.setValueAtTime(vol || 0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
      o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + d);
    } catch (e) {}
  };
  const sfx = {
    tap: () => tone(660, 0.07, 'triangle', 0.1),
    pen: () => tone(880 + Math.random() * 200, 0.03, 'sine', 0.025),
    done: () => { tone(660, 0.1, 'triangle'); setTimeout(() => tone(990, 0.14, 'triangle'), 80); },
    bad: () => tone(200, 0.18, 'square', 0.06, 120),
    crash: () => { tone(160, 0.35, 'sawtooth', 0.12, 50); tone(90, 0.4, 'square', 0.06, 40); },
    win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.12), i * 110)),
    home: () => tone(1180, 0.12, 'sine', 0.08),
  };

  // ---------- layout ----------
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 3);
    const vw = window.innerWidth, vh = window.innerHeight;
    S = Math.min(vw / W, vh / H);
    cv.style.width = (W * S) + 'px'; cv.style.height = (H * S) + 'px';
    cv.width = Math.round(W * S * DPR); cv.height = Math.round(H * S * DPR);
    paper = G.buildPaper(W, H, S * DPR);
    const r = cv.getBoundingClientRect(); OX = r.left; OY = r.top;
  }
  window.addEventListener('resize', resize);

  // ---------- state ----------
  let scene = 'title', t = 0;
  let lvI = 0, lv = null, paths = {}, drawing = null, sim = null, phase = 'draw', result = null, resultT = 0;
  let hint = false, hintUsed = false, tries = 0, toast = null, parts = [], press = null, shake = 0, autoGo = 0, homeFx = {};

  function loadLevel(i) {
    lvI = i; lv = LEVELS[i]; paths = {}; drawing = null; sim = null; phase = 'draw'; result = null;
    hint = false; hintUsed = false; tries = 0; parts = []; autoGo = 0; homeFx = {};
    scene = 'play'; showToast(lv.tip, 3.2);
  }
  function resetRun() { sim = null; phase = 'draw'; result = null; autoGo = 0; homeFx = {}; }
  function showToast(text, dur) { toast = { text, t: 0, dur: dur || 2 }; }
  const complete = id => paths[id] && paths[id].done;
  const allDone = () => lv.chars.every(c => complete(c.id));

  // ---------- buttons ----------
  const topBtns = () => [
    { id: 'back', x: 10, y: 18, w: 50, h: 48, label: '◀', kind: 'plain' },
    { id: 'reset', x: W - 118, y: 18, w: 50, h: 48, label: '↺', kind: 'blue' },
    { id: 'hint', x: W - 60, y: 18, w: 50, h: 48, label: '?', kind: 'go' },
  ];
  const resultBtns = () => result && result.type === 'win'
    ? [{ id: 'replay', x: 62, y: 470, w: 130, h: 56, label: 'Chơi lại', kind: 'plain', fs: 18 },
       { id: 'next', x: 210, y: 470, w: 148, h: 56, label: lvI < LEVELS.length - 1 ? 'Màn tiếp ▶' : 'Hoàn thành', kind: 'go', fs: 18 }]
    : [{ id: 'redraw', x: 62, y: 470, w: 140, h: 56, label: 'Vẽ lại', kind: 'plain', fs: 18 },
       { id: 'retry', x: 218, y: 470, w: 140, h: 56, label: 'Thử lại', kind: 'go', fs: 18 }];
  const selTiles = () => LEVELS.map((_, i) => ({ id: 'lv' + i, i, x: 45 + (i % 3) * 120, y: 182 + Math.floor(i / 3) * 112, w: 92, h: 92 }));
  const titleBtns = () => [
    { id: 'play', x: 95, y: 520, w: 230, h: 70, label: 'CHƠI NGAY', kind: 'go', fs: 26, r: 22 },
    { id: 'mute', x: W - 66, y: 20, w: 48, h: 46, label: muted ? '🔇' : '🔊', kind: 'plain', fs: 18 },
  ];
  const hitB = (bs, p) => bs.find(b => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);

  // ---------- input ----------
  const toWorld = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / S, y: (e.clientY - r.top) / S }; };
  cv.addEventListener('pointerdown', e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); down(toWorld(e)); });
  cv.addEventListener('pointermove', e => { e.preventDefault(); move(toWorld(e)); });
  cv.addEventListener('pointerup', e => { e.preventDefault(); up(toWorld(e)); });
  cv.addEventListener('pointercancel', e => up(toWorld(e)));
  window.addEventListener('keydown', e => {
    if (e.key === 'r' && scene === 'play') { paths = {}; resetRun(); }
    if (e.key === 'Escape') scene = scene === 'play' ? 'select' : 'title';
  });

  function down(p) {
    if (scene === 'title') { const b = hitB(titleBtns(), p); if (b) press = b; return; }
    if (scene === 'select') {
      if (p.y < 80 && p.x < 70) { press = { id: 'home' }; return; }
      const b = hitB(selTiles(), p); if (b && unlocked(b.i)) press = b; return;
    }
    if (scene === 'end') { press = { id: 'endclose' }; return; }
    // play
    if (phase === 'result' && resultT > 0.5) { const b = hitB(resultBtns(), p); if (b) press = b; return; }
    const tb = hitB(topBtns(), p); if (tb) { press = tb; return; }
    if (phase !== 'draw') return;
    let best = null, bd = 30;
    for (const c of lv.chars) { const d = Math.hypot(p.x - c.x, p.y - (c.y - 8)); if (d < bd) { bd = d; best = c; } }
    if (!best) {
      // tapping on an existing path end lets you continue it
      for (const c of lv.chars) { const pa = paths[c.id]; if (pa && !pa.done) { const q = pa.pts[pa.pts.length - 1]; if (Math.hypot(p.x - q.x, p.y - q.y) < 26) { drawing = c.id; return; } } }
      return;
    }
    drawing = best.id; paths[best.id] = { pts: [{ x: best.x, y: best.y }], done: false };
    autoGo = 0; sfx.tap();
  }
  function move(p) {
    if (!drawing) return;
    const pa = paths[drawing]; if (pa.done) return;
    const q = pa.pts[pa.pts.length - 1];
    const d = Math.hypot(p.x - q.x, p.y - q.y);
    if (d < 5) return;
    // subdivide long jumps so fast swipes stay smooth; stop at the first blocked piece
    const n = Math.ceil(d / 8);
    let last = q;
    for (let i = 1; i <= n; i++) {
      const np = { x: q.x + (p.x - q.x) * i / n, y: q.y + (p.y - q.y) * i / n };
      if (!L.segFree(lv, drawing, last.x, last.y, np.x, np.y)) { if (!pa.blockT || t - pa.blockT > 0.5) { sfx.bad(); pa.blockT = t; } break; }
      pa.pts.push(np); last = np;
      if (Math.random() < 0.3) sfx.pen();
      if (L.atHome(lv, drawing, np.x, np.y)) {
        const h = L.homeOf(lv, drawing);
        pa.pts.push({ x: h.x, y: h.y - 4 }); pa.done = true; sfx.done();
        burst(h.x, h.y - 20, L.charOf(lv, drawing).color, 14);
        drawing = null;
        if (allDone()) autoGo = 0.45;
        break;
      }
    }
  }
  function up(p) {
    if (drawing) {
      const pa = paths[drawing];
      if (pa && !pa.done && pa.pts.length < 4) delete paths[drawing];
      else if (pa && !pa.done) showToast('Kéo tới tận ngôi nhà cùng màu nhé', 1.6);
      drawing = null;
    }
    if (!press) return;
    const b = press; press = null;
    let hit;
    if (scene === 'title') hit = hitB(titleBtns(), p);
    else if (scene === 'select') hit = b.id === 'home' ? (p.y < 80 && p.x < 70 ? b : null) : hitB(selTiles(), p);
    else if (scene === 'end') hit = b;
    else hit = hitB(phase === 'result' ? resultBtns() : topBtns(), p);
    if (!hit || hit.id !== b.id) return;
    sfx.tap(); action(b);
  }
  function action(b) {
    switch (b.id) {
      case 'play': scene = 'select'; break;
      case 'mute': muted = !muted; save.muted = muted; persist(); break;
      case 'home': scene = 'title'; break;
      case 'back': scene = 'select'; break;
      case 'reset': paths = {}; resetRun(); break;
      case 'hint':
        if (!SOL[lvI]) break;
        hint = !hint; if (hint) { hintUsed = true; showToast('Đi theo nét mờ — chú ý những vòng tròn!', 2.4); }
        break;
      case 'redraw': paths = {}; resetRun(); break;
      case 'retry': resetRun(); break;
      case 'replay': paths = {}; resetRun(); tries = 0; break;
      case 'next': if (lvI < LEVELS.length - 1) loadLevel(lvI + 1); else scene = 'end'; break;
      case 'endclose': scene = 'select'; break;
      default: if (b.id.startsWith('lv')) loadLevel(b.i);
    }
  }

  // ---------- run ----------
  function startRun() {
    const pp = {}; for (const c of lv.chars) pp[c.id] = paths[c.id].pts;
    sim = L.makeSim(lv, pp); phase = 'run'; tries++; hint = false;
  }
  function burst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 60 + Math.random() * 140;
      parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: 0.8 + Math.random() * 0.5, age: 0, c: color, r: 2 + Math.random() * 3, rot: Math.random() * 6, sq: Math.random() < 0.5 });
    }
  }
  function confetti() {
    const cs = ['#ffd84a', '#e8579a', '#3b7ddd', '#2fa86a', '#e0892c', '#8a5cd6'];
    for (let i = 0; i < 90; i++) parts.push({ x: Math.random() * W, y: -20 - Math.random() * 200, vx: (Math.random() - 0.5) * 60, vy: 80 + Math.random() * 120, life: 4, age: 0, c: cs[i % cs.length], r: 3 + Math.random() * 3, rot: Math.random() * 6, sq: true, conf: true });
  }

  function update(dt) {
    t += dt;
    if (toast) { toast.t += dt; if (toast.t > toast.dur) toast = null; }
    if (shake > 0) shake = Math.max(0, shake - dt * 2.5);
    for (const p of parts) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.conf ? 20 : 260) * dt; p.rot += dt * 6; if (p.conf) p.vx += Math.sin(t * 3 + p.y * 0.05) * 10 * dt; }
    parts = parts.filter(p => p.age < p.life);
    if (scene !== 'play') return;
    if (autoGo > 0) { autoGo -= dt; if (autoGo <= 0 && phase === 'draw' && allDone()) startRun(); }
    if (phase === 'run') {
      const before = sim.ch.map(c => c.done);
      for (let k = 0; k < 2; k++) L.step(sim, dt / 2);
      sim.ch.forEach((c, i) => { if (c.done && !before[i]) { sfx.home(); homeFx[c.id] = t; const h = L.homeOf(lv, c.id); burst(h.x, h.y - 30, L.charOf(lv, c.id).color, 18); } });
      if (sim.over) {
        result = sim.over; phase = 'result'; resultT = 0;
        if (result.type === 'win') {
          sfx.win(); confetti();
          const stars = hintUsed ? 1 : tries <= 1 ? 3 : 2;
          result.stars = stars;
          save.stars[lvI] = Math.max(save.stars[lvI] || 0, stars); persist();
        } else { sfx.crash(); shake = 1; burst(result.x, result.y, '#ffcf3f', 22); }
      }
    }
    if (phase === 'result') resultT += dt;
  }

  // ---------- drawing ----------
  function drawScene() {
    for (const r of lv.roads || []) G.road(ctx, r, W);
    (lv.walls || []).forEach((w, i) => G.wall(ctx, w, i + lvI * 7));
    for (const h of lv.homes) {
      const c = L.charOf(lv, h.id);
      const hp = homeFx[h.id] != null;
      const pop = hp ? Math.max(0, 1 - (t - homeFx[h.id]) * 3) : 0;
      ctx.save(); ctx.translate(h.x, h.y); ctx.scale(1 + pop * 0.15, 1 + pop * 0.15); ctx.translate(-h.x, -h.y);
      G.house(ctx, h, c.color, t, phase === 'draw' && drawing === h.id, hp);
      ctx.restore();
    }
    if (hint && SOL[lvI]) {
      for (const c of lv.chars) {
        const sp = SOL[lvI][c.id].map(a => ({ x: a[0], y: a[1] }));
        ctx.save(); ctx.setLineDash([2, 12]); G.inkPath(ctx, sp, c.color, 0.45, 6); ctx.restore();
      }
    }
    for (const c of lv.chars) {
      const pa = paths[c.id]; if (!pa) continue;
      let alpha = 1;
      if (phase !== 'draw') alpha = 0.55;
      G.inkPath(ctx, pa.pts, c.color, alpha, 9);
      if (!pa.done && pa.pts.length > 1) {
        const q = pa.pts[pa.pts.length - 1];
        ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(q.x, q.y, 7 + Math.sin(t * 8) * 1.5, 0, 7); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
      }
    }
    // walked trail
    if (sim) for (const c of sim.ch) {
      const pts = [];
      const P = c.p.pts, Cc = c.p.c;
      for (let i = 0; i < P.length && Cc[i] <= c.s; i++) pts.push(P[i]);
      pts.push({ x: c.x, y: c.y });
      G.inkPath(ctx, pts, '#ffffff', 0.55, 4);
    }
    const hz = L.hazards(lv, sim ? sim.t : t * 0.6);
    // draw dogs and people sorted by y for depth
    const actors = [];
    for (const h of hz) if (h.k === 'dog') actors.push({ y: h.y, d: () => G.dog(ctx, h, t) });
    for (const c of lv.chars) {
      const sc = sim && sim.ch.find(s => s.id === c.id);
      let x = c.x, y = c.y, walk = false, dir = 1, face = 'idle', jump = 0, vis = true;
      if (sc) {
        x = sc.x; y = sc.y; walk = !sc.done && !sim.over; dir = sc.dx < 0 ? -1 : 1;
        if (sc.done) { vis = !(result && result.type === 'win') ? (t - homeFx[c.id] < 0.25) : true; face = 'happy'; if (result && result.type === 'win') jump = Math.abs(Math.sin((t + c.x) * 6)) * 10; else if (vis) jump = 0; }
        if (result && result.type !== 'win' && result.who.includes(c.id)) face = 'dizzy';
        else if (result && result.type !== 'win' && !sc.done) face = 'scared';
        if (sc.done && result && result.type === 'win') { const h = L.homeOf(lv, c.id); x = h.x + (c.id.charCodeAt(0) % 2 ? 22 : -22) * 0; y = h.y + 36; }
      } else if (phase === 'draw' && drawing === c.id) face = 'happy';
      if (vis) actors.push({ y, d: () => G.person(ctx, c.kind, c.color, x, y, { t: t + c.x * 0.01, walk, dir, face, jump }) });
      if (!sc && phase === 'draw' && !paths[c.id]) {
        // "draw me" pulse ring
        const k = (t * 1.2 + c.x * 0.003) % 1;
        ctx.strokeStyle = c.color; ctx.globalAlpha = 1 - k; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(c.x, c.y - 4, 18 + k * 16, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
      }
    }
    actors.sort((a, b) => a.y - b.y).forEach(a => a.d());
    for (const h of hz) if (h.k === 'car') G.car(ctx, h);
    if (result && result.type !== 'win' && phase === 'result') {
      const k = Math.min(1, resultT * 4);
      ctx.save(); ctx.translate(result.x, result.y - 14); ctx.scale(k, k); ctx.rotate(Math.sin(t * 20) * 0.1 * (1 - Math.min(1, resultT)));
      G.star(ctx, 0, 0, 30, '#fff3a8'); G.star(ctx, 0, 0, 22, '#ff8a3d');
      ctx.restore();
    }
  }

  function drawTop() {
    ctx.fillStyle = 'rgba(255,253,246,.92)'; ctx.fillRect(0, 0, W, TOP);
    ctx.fillStyle = 'rgba(60,40,20,.12)'; ctx.fillRect(0, TOP, W, 3);
    ctx.strokeStyle = '#3a3340'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, TOP); ctx.lineTo(W, TOP); ctx.stroke();
    for (const b of topBtns()) {
      const lbl = b.id === 'hint' && hint ? '✕' : b.label;
      G.button(ctx, b, lbl, b.kind, press && press.id === b.id);
    }
    ctx.textAlign = 'center'; ctx.fillStyle = '#9a8f7c'; ctx.font = `800 13px ${FONT}`;
    ctx.fillText('MÀN ' + (lvI + 1) + ' / ' + LEVELS.length, 182, 34);
    ctx.fillStyle = '#3a3340'; ctx.font = `800 21px ${FONT}`;
    ctx.fillText(lv.name, 182, 60);
  }

  function drawResult() {
    const k = Math.min(1, resultT * 3), e = 1 - Math.pow(1 - k, 3);
    ctx.fillStyle = `rgba(40,30,50,${0.38 * e})`; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, 400); ctx.scale(0.6 + 0.4 * e, 0.6 + 0.4 * e); ctx.globalAlpha = e; ctx.translate(-W / 2, -400);
    ctx.fillStyle = 'rgba(40,30,20,.3)'; G.rr(ctx, 40, 268, W - 80, 290, 28); ctx.fill();
    ctx.fillStyle = '#fffaf0'; G.rr(ctx, 40, 260, W - 80, 290, 28); ctx.fill();
    ctx.strokeStyle = '#3a3340'; ctx.lineWidth = 3; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    if (result.type === 'win') {
      ctx.fillStyle = '#2fa86a'; ctx.font = `800 32px ${FONT}`; ctx.fillText('Về nhà rồi!', W / 2, 318);
      for (let i = 0; i < 3; i++) {
        const on = i < result.stars, d = Math.max(0, Math.min(1, (resultT - 0.35 - i * 0.18) * 5));
        const sx = W / 2 + (i - 1) * 70, sy = 385 - (i === 1 ? 12 : 0);
        ctx.save(); ctx.translate(sx, sy); ctx.scale(on ? 0.4 + 0.6 * d + Math.sin(d * Math.PI) * 0.3 : 1, on ? 0.4 + 0.6 * d + Math.sin(d * Math.PI) * 0.3 : 1);
        G.star(ctx, 2, 3, 30, 'rgba(60,40,20,.2)'); G.star(ctx, 0, 0, 30, on && d > 0 ? '#ffc93c' : '#e3dccd');
        if (on && d > 0) G.star(ctx, -4, -5, 10, 'rgba(255,255,255,.55)');
        ctx.restore();
      }
      ctx.fillStyle = '#8a7f6c'; ctx.font = `400 15px ${FONT}`;
      ctx.fillText(hintUsed ? 'Có dùng gợi ý — thử tự giải để được 3 sao' : tries <= 1 ? 'Giải ngay lần đầu, giỏi quá!' : 'Thử lại ít lần hơn để được 3 sao', W / 2, 448);
    } else {
      const msg = { crash: 'Ối! Đụng nhau rồi', car: 'Coi chừng xe!', dog: 'Bị chó đuổi!', timeout: 'Lạc đường rồi' }[result.type];
      ctx.fillStyle = '#e0453a'; ctx.font = `800 30px ${FONT}`; ctx.fillText(msg, W / 2, 330);
      ctx.fillStyle = '#6f6555'; ctx.font = `400 16px ${FONT}`;
      const tip = result.type === 'crash' ? ['Vẽ vài vòng tròn trên đường của một người', 'để người đó đi chậm lại, nhường đường.'] : ['Đi vòng thêm một chút để canh thời điểm', 'băng qua khi đường trống.'];
      ctx.fillText(tip[0], W / 2, 380); ctx.fillText(tip[1], W / 2, 404);
      ctx.fillStyle = '#9a8f7c'; ctx.font = `400 13px ${FONT}`; ctx.fillText('"Thử lại" giữ nguyên nét vẽ · "Vẽ lại" xoá hết', W / 2, 444);
    }
    for (const b of resultBtns()) G.button(ctx, b, b.label, b.kind, press && press.id === b.id);
    ctx.restore();
  }

  function drawTitle() {
    // a little live demo: two kids walk crossing paths forever
    const demo = { chars: [{ id: 'a', kind: 'boy', color: '#3b7ddd' }, { id: 'b', kind: 'girl', color: '#e8579a' }] };
    G.house(ctx, { x: 330, y: 440 }, '#3b7ddd', t, false, false);
    G.house(ctx, { x: 90, y: 440 }, '#e8579a', t, false, false);
    const pa = [{ x: 90, y: 250 }, { x: 330, y: 440 }], pb = [{ x: 330, y: 250 }, { x: 250, y: 280 }, { x: 290, y: 310 }, { x: 330, y: 280 }, { x: 250, y: 280 }, { x: 90, y: 440 }];
    G.inkPath(ctx, pa, '#3b7ddd', 0.85, 8); G.inkPath(ctx, pb, '#e8579a', 0.85, 8);
    const ph = (t * 0.22) % 1;
    const A = L.prep(pa), B = L.prep(pb);
    const qa = L.at(A, ph * B.len), qb = L.at(B, ph * B.len);
    G.person(ctx, 'boy', '#3b7ddd', qa.x, qa.y, { t, walk: ph * B.len < A.len, dir: 1, face: ph * B.len >= A.len ? 'happy' : 'idle' });
    G.person(ctx, 'girl', '#e8579a', qb.x, qb.y, { t: t + 0.3, walk: ph < 0.98, dir: qb.dx < 0 ? -1 : 1 });
    void demo;
    // logo
    const words = ['VẼ ĐƯỜNG', 'VỀ NHÀ'];
    words.forEach((w, wi) => {
      ctx.font = `800 ${wi ? 64 : 46}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const y = 115 + wi * 64 + Math.sin(t * 2 + wi) * 3;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#3a3340'; ctx.lineWidth = 12; ctx.strokeText(w, W / 2, y + 4);
      ctx.lineWidth = 10; ctx.strokeText(w, W / 2, y);
      const g = ctx.createLinearGradient(0, y - 30, 0, y + 30); g.addColorStop(0, wi ? '#ffe36b' : '#ffffff'); g.addColorStop(1, wi ? '#ff9f2e' : '#cfe3ff');
      ctx.fillStyle = g; ctx.fillText(w, W / 2, y);
    });
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#6f6555'; ctx.font = `400 16px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText('Vẽ đường cho mọi người về đúng nhà.', W / 2, 620);
    ctx.fillText('Đừng để ai đụng nhau!', W / 2, 644);
    const total = save.stars.reduce((s, v) => s + (v || 0), 0);
    if (total) { G.star(ctx, W / 2 - 34, 690, 11, '#ffc93c'); ctx.fillStyle = '#3a3340'; ctx.font = `800 18px ${FONT}`; ctx.fillText(total + ' / ' + LEVELS.length * 3, W / 2 + 10, 696); }
    for (const b of titleBtns()) {
      G.button(ctx, b, b.id === 'mute' ? '' : b.label, b.kind, press && press.id === b.id);
      if (b.id === 'mute') {
        const cx = b.x + b.w / 2 - 4, cy = b.y + b.h / 2;
        ctx.fillStyle = '#3a3340'; ctx.beginPath();
        ctx.moveTo(cx - 10, cy - 5); ctx.lineTo(cx - 5, cy - 5); ctx.lineTo(cx + 2, cy - 11); ctx.lineTo(cx + 2, cy + 11); ctx.lineTo(cx - 5, cy + 5); ctx.lineTo(cx - 10, cy + 5); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = muted ? '#e0453a' : '#3a3340'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
        if (muted) { ctx.beginPath(); ctx.moveTo(cx + 7, cy - 6); ctx.lineTo(cx + 15, cy + 6); ctx.moveTo(cx + 15, cy - 6); ctx.lineTo(cx + 7, cy + 6); ctx.stroke(); }
        else { ctx.beginPath(); ctx.arc(cx + 3, cy, 7, -0.8, 0.8); ctx.stroke(); ctx.beginPath(); ctx.arc(cx + 3, cy, 12, -0.8, 0.8); ctx.stroke(); }
        ctx.lineCap = 'butt';
      }
    }
  }

  function drawSelect() {
    ctx.fillStyle = 'rgba(255,253,246,.92)'; ctx.fillRect(0, 0, W, TOP);
    ctx.strokeStyle = '#3a3340'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, TOP); ctx.lineTo(W, TOP); ctx.stroke();
    G.button(ctx, { x: 10, y: 18, w: 50, h: 48 }, '◀', 'plain', press && press.id === 'home');
    ctx.fillStyle = '#3a3340'; ctx.font = `800 24px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('Chọn màn', W / 2, 52);
    ctx.fillStyle = '#8a7f6c'; ctx.font = `400 15px ${FONT}`; ctx.fillText('Qua màn để mở khoá màn tiếp theo', W / 2, 140);
    for (const b of selTiles()) {
      const un = unlocked(b.i), st = save.stars[b.i] || 0;
      const pr = press && press.id === b.id;
      ctx.save(); if (pr) { ctx.translate(b.x + b.w / 2, b.y + b.h / 2); ctx.scale(0.94, 0.94); ctx.translate(-b.x - b.w / 2, -b.y - b.h / 2); }
      ctx.fillStyle = 'rgba(60,40,20,.2)'; G.rr(ctx, b.x, b.y + 5, b.w, b.h, 22); ctx.fill();
      const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
      if (un) { g.addColorStop(0, st ? '#fff3c4' : '#ffffff'); g.addColorStop(1, st ? '#ffd86b' : '#eee6d6'); } else { g.addColorStop(0, '#d8d2c6'); g.addColorStop(1, '#bdb6a8'); }
      ctx.fillStyle = g; G.rr(ctx, b.x, b.y, b.w, b.h, 22); ctx.fill();
      ctx.strokeStyle = '#3a3340'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.textAlign = 'center';
      if (un) {
        ctx.fillStyle = '#3a3340'; ctx.font = `800 34px ${FONT}`; ctx.fillText(b.i + 1, b.x + b.w / 2, b.y + 52);
        for (let s = 0; s < 3; s++) G.star(ctx, b.x + b.w / 2 - 22 + s * 22, b.y + 74, 8, s < st ? '#ffb020' : 'rgba(60,40,20,.18)');
      } else {
        const mx = b.x + b.w / 2;
        ctx.fillStyle = '#7d7568'; G.rr(ctx, mx - 14, b.y + 42, 28, 22, 5); ctx.fill();
        ctx.strokeStyle = '#7d7568'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(mx, b.y + 42, 9, Math.PI, 0); ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawEnd() {
    ctx.fillStyle = 'rgba(40,30,50,.35)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fffaf0'; G.rr(ctx, 40, 230, W - 80, 300, 28); ctx.fill(); ctx.strokeStyle = '#3a3340'; ctx.lineWidth = 3; ctx.stroke();
    ctx.textAlign = 'center'; ctx.fillStyle = '#e8579a'; ctx.font = `800 30px ${FONT}`; ctx.fillText('Hoàn thành!', W / 2, 300);
    const total = save.stars.reduce((s, v) => s + (v || 0), 0);
    G.star(ctx, W / 2 - 46, 360, 22, '#ffc93c');
    ctx.fillStyle = '#3a3340'; ctx.font = `800 34px ${FONT}`; ctx.fillText(total + ' / ' + LEVELS.length * 3, W / 2 + 18, 372);
    ctx.fillStyle = '#6f6555'; ctx.font = `400 16px ${FONT}`; ctx.fillText('Mọi người đã về nhà an toàn.', W / 2, 425);
    ctx.fillText('Chạm để quay lại chọn màn.', W / 2, 452);
  }

  function frame() {
    ctx.setTransform(DPR * S, 0, 0, DPR * S, 0, 0);
    ctx.drawImage(paper, 0, 0, W, H);
    ctx.save();
    if (shake > 0) ctx.translate(Math.sin(t * 60) * shake * 6, Math.cos(t * 47) * shake * 4);
    if (scene === 'title') drawTitle();
    else if (scene === 'select' || scene === 'end') drawSelect();
    else { drawScene(); }
    ctx.restore();
    for (const p of parts) {
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life); ctx.fillStyle = p.c;
      if (p.sq) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2); ctx.restore(); }
      else { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    if (scene === 'play') {
      drawTop();
      if (phase === 'result') drawResult();
      if (toast && phase === 'draw') {
        const a = Math.min(1, toast.t * 5, (toast.dur - toast.t) * 4);
        ctx.globalAlpha = a; ctx.font = `800 15px ${FONT}`;
        const lines = [], words = toast.text.split(' ');
        let cur = '';
        for (const w of words) { const n = cur ? cur + ' ' + w : w; if (ctx.measureText(n).width > 330 && cur) { lines.push(cur); cur = w; } else cur = n; }
        lines.push(cur);
        const tw = Math.max(...lines.map(s => ctx.measureText(s).width)) + 36, th = 16 + lines.length * 21;
        ctx.fillStyle = 'rgba(58,51,64,.88)'; G.rr(ctx, W / 2 - tw / 2, 98, tw, th, 18); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
        lines.forEach((s, i) => ctx.fillText(s, W / 2, 120 + i * 21)); ctx.globalAlpha = 1;
      }
    }
    if (scene === 'end') drawEnd();
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    update(dt); frame();
    requestAnimationFrame(loop);
  }
  // test hooks
  window.__game = {
    get state() { return { scene, phase, lvI, result, paths: Object.keys(paths).filter(k => paths[k].done) }; },
    load: i => loadLevel(i),
    setPaths: obj => { paths = {}; for (const k in obj) paths[k] = { pts: obj[k].map(a => ({ x: a[0], y: a[1] })), done: true }; autoGo = 0.01; },
    toWorld: (x, y) => ({ x: x * S + cv.getBoundingClientRect().left, y: y * S + cv.getBoundingClientRect().top }),
  };
  resize();
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { paper = G.buildPaper(W, H, S * DPR); });
  requestAnimationFrame(loop);
})();
