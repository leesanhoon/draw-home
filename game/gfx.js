// Draw Home — painters. All functions draw in world units (420 x 760).
(function (root) {
  'use strict';
  const G = {};
  const FONT = "'Be Vietnam Pro', system-ui, sans-serif";
  G.FONT = FONT;
  const rnd = (a, b, s) => { const v = Math.sin(a * 127.1 + b * 311.7 + (s || 0) * 74.7) * 43758.5453; return v - Math.floor(v); };
  G.rnd = rnd;
  const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); };
  G.rr = rr;
  const shade = (hex, f) => {
    const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; } else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
    return `rgb(${r | 0},${g | 0},${b | 0})`;
  };
  G.shade = shade;

  // ---------- paper background (prerendered) ----------
  G.buildPaper = (W, H, scale) => {
    const c = document.createElement('canvas'); c.width = W * scale; c.height = H * scale;
    const x = c.getContext('2d'); x.scale(scale, scale);
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#f7f4ec'); g.addColorStop(1, '#efeadf');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(80,120,200,.07)'; x.lineWidth = 1;
    for (let y = 120; y < H; y += 28) { x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); }
    x.strokeStyle = 'rgba(230,90,90,.13)'; x.beginPath(); x.moveTo(34, 84); x.lineTo(34, H); x.stroke();
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(90,70,40,${0.03 + rnd(i, 1) * 0.05})`; x.fillRect(rnd(i, 2) * W, rnd(i, 3) * H, 1, 1); }
    const v = x.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(90,70,40,.16)');
    x.fillStyle = v; x.fillRect(0, 0, W, H);
    return c;
  };

  // ---------- static scenery ----------
  G.road = (ctx, r, W) => {
    ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fillRect(0, r.y + 4, W, r.h);
    ctx.fillStyle = '#6b6f7a'; ctx.fillRect(0, r.y, W, r.h);
    ctx.fillStyle = '#d9d5c8'; ctx.fillRect(0, r.y - 4, W, 4); ctx.fillRect(0, r.y + r.h, W, 4);
    ctx.strokeStyle = '#f4f1e6'; ctx.lineWidth = 3; ctx.setLineDash([18, 14]);
    if (r.h > 90) { ctx.beginPath(); ctx.moveTo(0, r.y + r.h / 2); ctx.lineTo(W, r.y + r.h / 2); ctx.stroke(); }
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,.06)';
    for (let i = 0; i < 40; i++) ctx.fillRect(rnd(i, r.y) * W, r.y + rnd(i, 9) * r.h, 2, 2);
  };
  G.wall = (ctx, w, seed) => {
    if (w.type === 'pond') {
      ctx.save();
      ctx.fillStyle = 'rgba(40,80,60,.15)'; rr(ctx, w.x + 2, w.y + 6, w.w, w.h, 34); ctx.fill();
      const g = ctx.createLinearGradient(0, w.y, 0, w.y + w.h); g.addColorStop(0, '#7cc6e8'); g.addColorStop(1, '#3f8fc4');
      ctx.fillStyle = g; rr(ctx, w.x, w.y, w.w, w.h, 34); ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = '#b9a77e'; ctx.stroke();
      ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const x = w.x + 16 + rnd(i, seed, 1) * (w.w - 32), y = w.y + 14 + rnd(i, seed, 2) * (w.h - 28);
        ctx.beginPath(); ctx.moveTo(x - 9, y); ctx.quadraticCurveTo(x, y - 4, x + 9, y); ctx.stroke();
      }
      for (let i = 0; i < 4; i++) {
        const x = w.x + 20 + rnd(i, seed, 3) * (w.w - 40), y = w.y + 20 + rnd(i, seed, 4) * (w.h - 40);
        ctx.fillStyle = '#5daa52'; ctx.beginPath(); ctx.arc(x, y, 9, 0.4, Math.PI * 2 - 0.1); ctx.lineTo(x, y); ctx.fill();
        if (i % 2 === 0) { ctx.fillStyle = '#f39ac0'; ctx.beginPath(); ctx.arc(x + 3, y - 3, 4, 0, 7); ctx.fill(); ctx.fillStyle = '#fff3a8'; ctx.beginPath(); ctx.arc(x + 3, y - 3, 1.6, 0, 7); ctx.fill(); }
      }
      ctx.restore();
    } else {
      ctx.fillStyle = 'rgba(30,60,20,.18)'; rr(ctx, w.x + 1, w.y + 6, w.w, w.h, 14); ctx.fill();
      const g = ctx.createLinearGradient(0, w.y, 0, w.y + w.h); g.addColorStop(0, '#6cc15a'); g.addColorStop(1, '#3f8f3a');
      ctx.fillStyle = g; rr(ctx, w.x, w.y, w.w, w.h, 14); ctx.fill();
      ctx.save(); rr(ctx, w.x, w.y, w.w, w.h, 14); ctx.clip();
      const n = Math.max(3, Math.round((w.w * w.h) / 500));
      for (let i = 0; i < n; i++) {
        const x = w.x + rnd(i, seed, 5) * w.w, y = w.y + rnd(i, seed, 6) * w.h, r = 7 + rnd(i, seed, 7) * 8;
        ctx.fillStyle = rnd(i, seed, 8) > 0.5 ? 'rgba(140,220,110,.45)' : 'rgba(30,90,30,.25)';
        ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      }
      ctx.restore();
      ctx.strokeStyle = '#2f6e2c'; ctx.lineWidth = 2.5; rr(ctx, w.x, w.y, w.w, w.h, 14); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(w.x + 12, w.y + 4); ctx.lineTo(w.x + w.w - 12, w.y + 4); ctx.stroke();
    }
  };

  // ---------- house ----------
  G.house = (ctx, h, color, t, glow, happy) => {
    const x = h.x, y = h.y;
    if (glow) {
      const a = 0.25 + 0.15 * Math.sin(t * 4);
      const g = ctx.createRadialGradient(x, y - 10, 10, x, y - 10, 62);
      g.addColorStop(0, shade(color, 0.3).replace('rgb', 'rgba').replace(')', `,${a})`)); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 10, 62, 0, 7); ctx.fill();
    }
    ctx.fillStyle = 'rgba(60,40,20,.18)'; ctx.beginPath(); ctx.ellipse(x, y + 24, 40, 7, 0, 0, 7); ctx.fill();
    // walls
    const wg = ctx.createLinearGradient(0, y - 14, 0, y + 22); wg.addColorStop(0, '#fffaf0'); wg.addColorStop(1, '#eadfca');
    ctx.fillStyle = wg; rr(ctx, x - 28, y - 14, 56, 36, 3); ctx.fill();
    ctx.strokeStyle = '#3a3340'; ctx.lineWidth = 2; ctx.stroke();
    // roof
    ctx.fillStyle = color; ctx.beginPath();
    ctx.moveTo(x - 37, y - 10); ctx.lineTo(x - 25, y - 38); ctx.lineTo(x + 25, y - 38); ctx.lineTo(x + 37, y - 10); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.moveTo(x - 23, y - 35); ctx.lineTo(x + 23, y - 35); ctx.lineTo(x + 25, y - 31); ctx.lineTo(x - 25, y - 31); ctx.fill();
    ctx.strokeStyle = shade(color, -0.35); ctx.lineWidth = 1.5;
    for (let i = 1; i < 3; i++) { const yy = y - 38 + i * 9; ctx.beginPath(); ctx.moveTo(x - 25 - i * 4, yy); ctx.lineTo(x + 25 + i * 4, yy); ctx.stroke(); }
    // door + window
    ctx.fillStyle = shade(color, -0.25); rr(ctx, x - 7, y + 2, 14, 20, [7, 7, 0, 0]); ctx.fill();
    ctx.fillStyle = '#ffd86b'; ctx.beginPath(); ctx.arc(x + 4, y + 13, 1.6, 0, 7); ctx.fill();
    for (const wx of [x - 20, x + 12]) {
      ctx.fillStyle = happy ? '#ffe28a' : '#bfe3f5'; ctx.fillRect(wx, y - 6, 9, 9);
      ctx.strokeStyle = '#3a3340'; ctx.lineWidth = 1.5; ctx.strokeRect(wx, y - 6, 9, 9);
    }
    // flag dot so colour-blind players can match by shape too
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y - 46, 5, 0, 7); ctx.fill();
    ctx.strokeStyle = '#3a3340'; ctx.lineWidth = 1.5; ctx.stroke();
  };

  // ---------- chibi character ----------
  // st: { t, walk (bool), dir (+1/-1), face: 'idle'|'dizzy'|'happy'|'scared', jump }
  G.person = (ctx, kind, color, x, y, st) => {
    const t = st.t || 0, walk = st.walk, dir = st.dir || 1;
    const bob = walk ? Math.abs(Math.sin(t * 12)) * 3 : Math.sin(t * 2.5) * 0.8;
    const jy = st.jump || 0;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = 'rgba(40,30,20,.22)'; ctx.beginPath(); ctx.ellipse(0, 13, 12 - jy * 0.1, 4, 0, 0, 7); ctx.fill();
    ctx.translate(0, -bob - jy);
    if (dir < 0) ctx.scale(-1, 1);
    const ink = '#2f2a36';
    ctx.lineWidth = 1.8; ctx.strokeStyle = ink;
    // legs
    const sw = walk ? Math.sin(t * 12) * 4 : 0;
    ctx.fillStyle = '#3a3340';
    rr(ctx, -6 + sw * 0.5, 6, 5, 7, 2); ctx.fill(); rr(ctx, 1 - sw * 0.5, 6, 5, 7, 2); ctx.fill();
    // body (robe / shirt)
    const bg = ctx.createLinearGradient(0, -6, 0, 10); bg.addColorStop(0, shade(color, 0.15)); bg.addColorStop(1, shade(color, -0.2));
    ctx.fillStyle = bg; ctx.beginPath();
    ctx.moveTo(-7, -5); ctx.lineTo(7, -5); ctx.lineTo(kind === 'girl' || kind === 'granny' ? 11 : 9, 9); ctx.lineTo(kind === 'girl' || kind === 'granny' ? -11 : -9, 9); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-3, -4); ctx.lineTo(1, 2); ctx.lineTo(4, -4); ctx.stroke();
    // arms
    ctx.strokeStyle = shade(color, -0.25); ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    const as = walk ? Math.sin(t * 12) * 0.6 : (st.face === 'happy' ? -2.2 : 0.2);
    ctx.beginPath(); ctx.moveTo(-6, -3); ctx.lineTo(-6 - Math.sin(as) * 7, -3 + Math.cos(as) * 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6, -3); ctx.lineTo(6 + Math.sin(as) * 7, -3 + Math.cos(as) * 7); ctx.stroke();
    ctx.lineCap = 'butt';
    // head
    const skin = '#ffe0c4';
    ctx.fillStyle = skin; ctx.strokeStyle = ink; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(0, -14, 10.5, 0, 7); ctx.fill(); ctx.stroke();
    // hair per kind
    if (kind === 'boy') {
      ctx.fillStyle = '#2b2430'; ctx.beginPath(); ctx.arc(0, -16, 10.8, Math.PI * 1.02, Math.PI * 1.98); ctx.lineTo(9, -15); ctx.quadraticCurveTo(2, -19, -9, -14); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -26.5, 3.2, 0, 7); ctx.fill();
    } else if (kind === 'girl') {
      ctx.fillStyle = '#2b2430'; ctx.beginPath(); ctx.arc(0, -15, 11.6, Math.PI * 0.95, Math.PI * 2.05); ctx.lineTo(11, -2); ctx.lineTo(7, -2); ctx.lineTo(7, -13); ctx.quadraticCurveTo(0, -18, -7, -13); ctx.lineTo(-7, -2); ctx.lineTo(-11, -2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ff7eb3'; ctx.beginPath(); ctx.arc(7, -24, 3, 0, 7); ctx.fill();
    } else if (kind === 'grandpa') {
      ctx.fillStyle = '#d9d4cc'; ctx.beginPath(); ctx.ellipse(-9, -15, 3, 4, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(9, -15, 3, 4, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#bdb6aa'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-5, -9); ctx.quadraticCurveTo(0, 2, 5, -9); ctx.quadraticCurveTo(0, -7, -5, -9); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.ellipse(-3, -21, 4, 2, -0.4, 0, 7); ctx.fill();
    } else if (kind === 'granny') {
      ctx.fillStyle = '#c9c4cf'; ctx.beginPath(); ctx.arc(0, -16, 11, Math.PI, Math.PI * 2); ctx.quadraticCurveTo(0, -20, -11, -16); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -27, 5, 0, 7); ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1.2; ctx.stroke();
    } else {
      ctx.fillStyle = '#ffcf3f'; ctx.beginPath(); ctx.arc(0, -17, 11, Math.PI, Math.PI * 2); ctx.closePath(); ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#ffcf3f'; rr(ctx, 2, -19, 13, 4, 2); ctx.fill(); ctx.stroke();
    }
    // face
    const f = st.face || 'idle';
    ctx.fillStyle = ink; ctx.strokeStyle = ink; ctx.lineWidth = 1.6;
    if (f === 'dizzy') {
      for (const ex of [-4, 4]) { ctx.beginPath(); ctx.moveTo(ex - 2, -15); ctx.lineTo(ex + 2, -11); ctx.moveTo(ex + 2, -15); ctx.lineTo(ex - 2, -11); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(0, -7.5, 1.8, 0, 7); ctx.stroke();
    } else if (f === 'happy') {
      for (const ex of [-4, 4]) { ctx.beginPath(); ctx.arc(ex, -12.5, 2, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
      ctx.fillStyle = '#c4455a'; ctx.beginPath(); ctx.arc(0, -9, 3, 0, Math.PI); ctx.fill();
    } else {
      const blink = (Math.sin(t * 1.7 + x) > 0.97);
      for (const ex of [-4, 4]) {
        if (blink) { ctx.beginPath(); ctx.moveTo(ex - 2, -13); ctx.lineTo(ex + 2, -13); ctx.stroke(); }
        else { ctx.beginPath(); ctx.arc(ex, -13, 1.9, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex + 0.7, -13.7, 0.7, 0, 7); ctx.fill(); ctx.fillStyle = ink; }
      }
      if (f === 'scared') { ctx.beginPath(); ctx.ellipse(0, -8, 1.8, 2.4, 0, 0, 7); ctx.fill(); }
      else if (kind !== 'grandpa') { ctx.beginPath(); ctx.arc(0, -10, 2.2, 0.2, Math.PI - 0.2); ctx.stroke(); }
    }
    ctx.fillStyle = 'rgba(255,120,130,.45)'; ctx.beginPath(); ctx.arc(-7, -10, 2.2, 0, 7); ctx.arc(7, -10, 2.2, 0, 7); ctx.fill();
    ctx.restore();
    if (f === 'dizzy') {
      for (let i = 0; i < 3; i++) {
        const a = t * 5 + i * 2.1;
        G.star(ctx, x + Math.cos(a) * 14, y - 34 + Math.sin(a) * 4, 4, '#ffcf3f');
      }
    }
  };

  G.star = (ctx, x, y, r, c) => {
    ctx.fillStyle = c; ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); }
    ctx.closePath(); ctx.fill();
  };

  // ---------- hazards ----------
  const CAR = ['#e94b3c', '#3a8ee6', '#f2b630', '#7a5ce0', '#1fae7a'];
  G.car = (ctx, h) => {
    const c = CAR[h.c % CAR.length];
    ctx.save(); ctx.translate(h.x, h.y); if (h.dir < 0) ctx.scale(-1, 1);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; rr(ctx, -25, -10, 52, 26, 8); ctx.fill();
    ctx.fillStyle = '#222'; for (const wx of [-15, 13]) { rr(ctx, wx - 6, -16, 12, 5, 2); ctx.fill(); rr(ctx, wx - 6, 11, 12, 5, 2); ctx.fill(); }
    const g = ctx.createLinearGradient(0, -14, 0, 14); g.addColorStop(0, shade(c, 0.2)); g.addColorStop(1, shade(c, -0.25));
    ctx.fillStyle = g; rr(ctx, -25, -13, 50, 26, 9); ctx.fill();
    ctx.strokeStyle = '#2f2a36'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = '#bfe6fa'; rr(ctx, 4, -10, 10, 20, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; rr(ctx, -18, -9, 18, 18, 4); ctx.fill();
    ctx.fillStyle = '#fff6b0'; ctx.beginPath(); ctx.arc(23, -8, 2.5, 0, 7); ctx.arc(23, 8, 2.5, 0, 7); ctx.fill();
    ctx.restore();
  };
  G.dog = (ctx, h, t) => {
    ctx.save(); ctx.translate(h.x, h.y); if (h.dir < 0) ctx.scale(-1, 1);
    const b = Math.abs(Math.sin(t * 14)) * 2;
    ctx.fillStyle = 'rgba(40,30,20,.22)'; ctx.beginPath(); ctx.ellipse(0, 11, 14, 4, 0, 0, 7); ctx.fill();
    ctx.translate(0, -b);
    ctx.strokeStyle = '#2f2a36'; ctx.lineWidth = 1.6;
    ctx.fillStyle = '#c98b4e';
    for (const lx of [-8, -3, 4, 9]) { rr(ctx, lx - 2, 3, 4, 8, 2); ctx.fill(); }
    ctx.beginPath(); ctx.ellipse(0, 0, 13, 7.5, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.save(); ctx.translate(-12, -3); ctx.rotate(-0.6 + Math.sin(t * 18) * 0.5);
    ctx.beginPath(); ctx.ellipse(0, -5, 2.2, 6, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore();
    ctx.beginPath(); ctx.arc(13, -6, 7.5, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7a4d26'; ctx.beginPath(); ctx.ellipse(10, -11, 3, 6, 0.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#f4e1c6'; ctx.beginPath(); ctx.ellipse(18, -4, 4, 3, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#2f2a36'; ctx.beginPath(); ctx.arc(21, -5, 1.6, 0, 7); ctx.arc(15, -8, 1.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#e84a5f'; ctx.beginPath(); ctx.ellipse(18, -0.5, 1.6, 2.4, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#e84a5f'; ctx.fillRect(7, -1, 7, 2.5);
    ctx.restore();
  };

  // ---------- ink path (marker look) ----------
  G.inkPath = (ctx, pts, color, alpha, width) => {
    if (!pts || pts.length < 2) return;
    ctx.save(); ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const trace = () => { ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); };
    trace(); ctx.strokeStyle = shade(color, -0.35); ctx.lineWidth = (width || 9) + 3; ctx.globalAlpha *= 0.35; ctx.stroke();
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    trace(); ctx.strokeStyle = color; ctx.lineWidth = width || 9; ctx.stroke();
    trace(); ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.restore();
  };

  // ---------- UI ----------
  G.button = (ctx, b, label, kind, down) => {
    const cols = { go: ['#ffd84a', '#f2a51c', '#4a3200'], red: ['#ff7b6b', '#e0453a', '#fff'], blue: ['#7aa8ff', '#4c74e0', '#fff'], plain: ['#ffffff', '#ece5d6', '#3a3340'] }[kind || 'go'];
    ctx.save(); if (down) { ctx.translate(b.x + b.w / 2, b.y + b.h / 2); ctx.scale(0.95, 0.95); ctx.translate(-b.x - b.w / 2, -b.y - b.h / 2); }
    ctx.fillStyle = 'rgba(60,40,20,.25)'; rr(ctx, b.x, b.y + 4, b.w, b.h, b.r || 16); ctx.fill();
    const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h); g.addColorStop(0, cols[0]); g.addColorStop(1, cols[1]);
    ctx.fillStyle = g; rr(ctx, b.x, b.y, b.w, b.h, b.r || 16); ctx.fill();
    ctx.strokeStyle = '#3a3340'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; rr(ctx, b.x + 6, b.y + 4, b.w - 12, b.h * 0.32, 10); ctx.fill();
    ctx.fillStyle = cols[2]; ctx.font = `800 ${b.fs || 20}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + 1);
    ctx.restore();
  };

  root.Gfx = G;
})(window);
