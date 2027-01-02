/* Scripted "players" shared by the tests and the balance report. */
const S = require('./sim.js');
/* put a building on the nearest free cells to (i,j) */
const put = (g, type, i, j, rot = 0) => { for (let r = 0; r < 9; r++) for (let y = j - r; y <= j + r; y++) for (let x = i - r; x <= i + r; x++) { const b = g.place(type, x, y, rot); if (b) return b; } return null; };

/* does nothing at all */
const idle = () => () => {};

/* a sensible player: walls, towers, well, kitchen, research, turrets */
function defender(g) {
  put(g, 'well', 44, 39); put(g, 'kitchen', 44, 41); put(g, 'tower', 40, 44); put(g, 'lab', 35, 42); put(g, 'cabin', 43, 43);
  for (let i = 33; i < 48; i++) { if (i !== 39 && i !== 40) put(g, 'wall', i, 47); put(g, 'wall', i, 33); }
  for (let j = 34; j < 47; j++) { g.place('wall', 33, j, 1); g.place('wall', 47, j, 1); }
  g.place('gate', 39, 47, 0);
  let stage = 0;
  const order = ['stonework', 'electricity', 'metalwork', 'rifles', 'turrets', 'medicine'];
  return q => {
    const next = order.find(t => !q.tech[t]); if (next) q.startResearch(next);
    // replace lost beds
    if (q.beds() < q.units.length && !q.buildings.some(b => !b.done && b.type === 'tent')) put(q, 'tent', 36, 36);
    if (q.day >= 2 && stage === 0) { stage = 1; put(q, 'tower', 40, 34); put(q, 'workshop', 35, 40); put(q, 'tent', 36, 34); }
    if (q.day >= 4 && stage === 1) { stage = 2; put(q, 'tower', 34, 40); put(q, 'tower', 45, 37); put(q, 'farm', 40, 42); put(q, 'farm', 41, 42); const u = q.units.find(u => u.job === 'worker' || u.job === 'builder'); if (u) q.setJob(u, 'guard'); }
  };
}
module.exports = { put, idle, defender, STRATEGIES: { idle, defender } };
