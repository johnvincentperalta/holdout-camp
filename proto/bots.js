/* Scripted "players" shared by the tests and the balance report. */
const S = require('./sim.js');
/* put a building on the nearest free cells to (i,j) */
const put = (g, type, i, j, rot = 0) => { for (let r = 0; r < 9; r++) for (let y = j - r; y <= j + r; y++) for (let x = i - r; x <= i + r; x++) { const b = g.place(type, x, y, rot); if (b) return b; } return null; };

/* does nothing at all */
const idle = () => () => {};

/* a sensible player: walls, towers, well, kitchen, research, turrets */
function defender(g) {
  put(g, 'well', 24, 19); put(g, 'kitchen', 24, 21); put(g, 'tower', 20, 24); put(g, 'lab', 15, 22); put(g, 'cabin', 23, 23);
  for (let i = 13; i < 28; i++) { if (i !== 19 && i !== 20) put(g, 'wall', i, 27); put(g, 'wall', i, 13); }
  for (let j = 14; j < 27; j++) { g.place('wall', 13, j, 1); g.place('wall', 27, j, 1); }
  g.place('gate', 19, 27, 0);
  let stage = 0;
  const order = ['stonework', 'electricity', 'metalwork', 'rifles', 'turrets', 'medicine'];
  return q => {
    const next = order.find(t => !q.tech[t]); if (next) q.startResearch(next);
    // replace lost beds
    if (q.beds() < q.units.length && !q.buildings.some(b => !b.done && b.type === 'tent')) put(q, 'tent', 16, 16);
    if (q.day >= 2 && stage === 0) { stage = 1; put(q, 'tower', 20, 14); put(q, 'workshop', 15, 20); put(q, 'tent', 16, 14); }
    if (q.day >= 4 && stage === 1) { stage = 2; put(q, 'tower', 14, 20); put(q, 'tower', 25, 17); put(q, 'farm', 20, 22); put(q, 'farm', 21, 22); const u = q.units.find(u => u.job === 'worker' || u.job === 'builder'); if (u) q.setJob(u, 'guard'); }
  };
}
module.exports = { put, idle, defender, STRATEGIES: { idle, defender } };
