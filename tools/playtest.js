// Browser playtest: real pointer drags + solution replay on every level, phone viewport, screenshots.
// run: python3 -m http.server 8799 -d game &  node tools/playtest.js
const { chromium } = require(process.env.PWC || 'playwright-core');
const EV = __dirname + '/../game/evidence/';
require('fs').mkdirSync(EV, { recursive: true });
const URL = process.env.URL || 'http://127.0.0.1:8799/index.html';
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'], executablePath: process.env.CHS });
  const errs = [];
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(URL); await p.waitForTimeout(1200);
  await p.screenshot({ path: EV + 'title.png' });
  const W = (x, y) => p.evaluate(([x, y]) => window.__game.toWorld(x, y), [x, y]);
  const tap = async (x, y) => { const q = await W(x, y); await p.mouse.click(q.x, q.y); await p.waitForTimeout(250); };
  await tap(210, 555);                       // CHƠI NGAY
  await p.screenshot({ path: EV + 'select.png' });
  await tap(90, 250);                        // level 1 tile
  let st = await p.evaluate(() => window.__game.state);
  console.log('after tap level1:', st.scene, st.lvI);
  // real drag on level 1: from char (210,210) to home (210,640)
  const a = await W(210, 205), z = await W(210, 640);
  await p.mouse.move(a.x, a.y); await p.mouse.down();
  for (let i = 1; i <= 30; i++) { await p.mouse.move(a.x + Math.sin(i / 5) * 30, a.y + (z.y - a.y) * i / 30); await p.waitForTimeout(10); }
  await p.mouse.up();
  await p.waitForTimeout(800);
  await p.screenshot({ path: EV + 'l1-walking.png' });
  await p.waitForTimeout(5500);
  st = await p.evaluate(() => window.__game.state);
  console.log('L1 real drag result:', st.result && st.result.type);
  await p.screenshot({ path: EV + 'l1-win.png' });
  // every level: naive straight lines crash? and stored solution wins in the real game loop
  const n = await p.evaluate(() => LEVELS.length);
  const rows = [];
  for (let i = 0; i < n; i++) {
    await p.evaluate(i => window.__game.load(i), i);
    await p.waitForTimeout(300);
    if (i === 2 || i === 14) await p.screenshot({ path: EV + `l${i + 1}-start.png` });
    await p.evaluate(i => window.__game.setPaths(SOLUTIONS[i]), i);
    let r = null;
    for (let k = 0; k < 60 && !r; k++) { await p.waitForTimeout(250); const s = await p.evaluate(() => window.__game.state); if (s.phase === 'result') r = s.result.type; if (i === 13 && k === 10) await p.screenshot({ path: EV + 'l14-run.png' }); }
    rows.push(`#${i + 1}: ${r}`);
    if (i === 7) await p.screenshot({ path: EV + 'l8-win.png' });
  }
  console.log(rows.join('  '));
  await p.evaluate(() => { const g = window.__game; }); await p.evaluate(() => localStorage.getItem('drawhome.v1'));
  await p.keyboard.press('Escape'); await p.waitForTimeout(400); await p.screenshot({ path: EV + 'select-all.png' });
  // crash demo on level 3 with straight lines
  await p.evaluate(() => window.__game.load(1)); await p.waitForTimeout(200);
  await p.evaluate(() => window.__game.setPaths({ a: [[70, 200], [210, 418], [350, 650]], b: [[350, 200], [210, 418], [70, 650]] }));
  for (let k = 0; k < 40; k++) { await p.waitForTimeout(200); const s = await p.evaluate(() => window.__game.state); if (s.phase === 'result') { console.log('L2 straight lines ->', s.result.type); break; } }
  await p.waitForTimeout(900);
  await p.screenshot({ path: EV + 'l3-crash.png' });
  // hint
  await p.evaluate(() => window.__game.load(9)); await p.waitForTimeout(300);
  await tap(W ? 385 : 0, 42); await p.waitForTimeout(400);
  await p.screenshot({ path: EV + 'l10-hint.png' });
  // desktop 1920x1080
  const d = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  d.on('pageerror', e => errs.push('desk: ' + e.message));
  await d.goto(URL); await d.waitForTimeout(900);
  await d.evaluate(() => window.__game.load(11)); await d.waitForTimeout(500);
  await d.screenshot({ path: EV + 'desktop-1920.png' });
  console.log('errors:', errs.length ? errs : 'none');
  await b.close();
})();
