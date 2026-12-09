// node tools/difficulty.js -> for each level: share of random "loop delay" plans that win (lower = harder).
const L = require('../game/logic.js');
const LEVELS = require('../game/levels.js');
const only = process.argv[2] ? +process.argv[2] - 1 : -1;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
LEVELS.forEach((lv, i) => {
  if (only >= 0 && i !== only) return;
  const base = {};
  for (const c of lv.chars) base[c.id] = L.astar(lv, c.id, c.x, c.y);
  if (Object.values(base).some(v => !v)) { console.log(`#${i + 1} no route`); return; }
  let win = 0, n = 0;
  const N = 400;
  for (let k = 0; k < N; k++) {
    const paths = {}; let bad = false;
    for (const c of lv.chars) { const D = Math.round(rnd() * 38) * 20; const p = L.withDelay(lv, c.id, base[c.id], D); if (!p) { bad = true; break; } paths[c.id] = p; }
    if (bad) continue;
    n++; if (L.simulate(lv, paths).type === 'win') win++;
  }
  console.log(`#${i + 1} ${lv.name.padEnd(18)} chars=${lv.chars.length} win=${(100 * win / Math.max(1, n)).toFixed(1)}% (${win}/${n})`);
});
