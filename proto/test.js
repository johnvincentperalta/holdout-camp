const S = require('./sim.js');
const { Game, DEFS, TECH, JOBS, RES, N } = S;
const assert = require('assert');
const check = g => { for (const r of RES) assert(g.res[r] >= 0 && Number.isFinite(g.res[r]), 'bad stock ' + r + ' ' + g.res[r]); for (const u of g.units) assert(Number.isFinite(u.x + u.z + u.hp), 'bad unit'); };
const run = (g, sec, each) => { for (let t = 0; t < sec && !g.over; t += .1) { g.step(.1); check(g); if (each) each(g); g.events.length = 0; } };
/* put a building on the nearest free cells to (i,j) */
const put = (g, type, i, j, rot = 0) => { for (let r = 0; r < 9; r++) for (let y = j - r; y <= j + r; y++) for (let x = i - r; x <= i + r; x++) { const b = g.place(type, x, y, rot); if (b) return b; } return null; };
const done = (g, type) => g.buildings.filter(b => b.type === type && b.done).length;
let g;

// building, moving, upgrading
g = new Game(7);
const tent = g.place('tent', 16, 23, 0); assert(tent, 'place'); assert(!g.place('tent', 16, 23, 0), 'overlap');
assert(!g.place('turret', 16, 14, 0), 'locked'); assert(!g.place('wall', 2, 2, 0), 'outside claim');
run(g, 60); assert(tent.done, 'tent built');
assert(g.move(tent, 22, 23, 0)); assert(!tent.done); run(g, 40); assert(tent.done, 'rebuilt after move');
assert(g.grid[23 * N + 16] !== tent && g.grid[23 * N + 22] === tent);

// every production chain
g = new Game(5);
Object.assign(g.res, { wood: 150, stone: 150, metal: 120, parts: 30, food: 100, fuel: 30, water: 40 });
for (const t in TECH) g.tech[t] = true;
for (const [t, i, j] of [['warehouse', 11, 11], ['well', 24, 19], ['kitchen', 24, 21], ['workshop', 15, 20], ['lab', 15, 22], ['medbay', 24, 24], ['generator', 14, 19], ['turret', 20, 14], ['lamp', 18, 14], ['solar', 12, 20], ['greenhouse', 12, 23]]) assert(put(g, t, i, j), 'place ' + t);
['builder', 'builder', 'engineer', 'worker', 'medic', 'hunter'].forEach((job, k) => k < g.units.length ? g.setJob(g.units[k], job) : g.spawnUnit(job));
g.tech.rifles = false; assert(g.startResearch('rifles'), 'research starts');
const seen = new Set();
run(g, 500, q => q.units.forEach(u => u.task && seen.add(u.task.type + (u.task.make || ''))));
console.log('tasks seen:', [...seen].sort().join(' '));
for (const t of ['well', 'kitchen', 'workshop', 'lab', 'generator', 'turret']) assert(done(g, t), t + ' not built');
for (const t of ['draw', 'craftmeals', 'study', 'service', 'hunt', 'haul', 'build', 'sleep', 'eat']) assert(seen.has(t), 'never did ' + t);

// medic treats the hurt
g = new Game(3); g.setJob(g.units[5], 'medic'); const patient = g.units[0]; patient.hp = 40; run(g, 40); assert(patient.hp > 90, 'healed ' + patient.hp);

// counterattack clears a nest
g = new Game(9); g.units.length = 0; for (let k = 0; k < 6; k++) g.spawnUnit('soldier');
g.res.food = 150; g.res.water = 150; g.tech.rifles = true;
g.order = g.nodes.find(n => n.type === 'nest');
run(g, 70); assert(g.nodes.filter(n => n.type === 'nest').length === 2, 'nest cleared, hp ' + (g.order && g.order.hp) + ' units ' + g.units.length);

// expedition leaves and returns
g = new Game(2); g.spawnUnit('soldier'); g.spawnUnit('soldier'); const before = g.units.length, metal = g.res.metal;
assert(g.launch('yard', 3)); assert(g.units.length === before - 3); run(g, 80); assert(!g.expedition && g.res.metal > metal, 'loot');

// save and load keep the camp, and it keeps running
g = new Game(4); put(g, 'tower', 20, 24); put(g, 'wall', 18, 14); run(g, 200); assert(g.launch('town', 1) || true);
const copy = new Game(0, g.save());
for (const k of ['day', 'kills', 'built']) assert.strictEqual(copy[k], g[k]);
assert.strictEqual(copy.buildings.length, g.buildings.length); assert.strictEqual(copy.units.length, g.units.length);
run(copy, 200); assert(copy.day > g.day);

// an untouched camp should last the first days
for (const seed of [1, 2, 3, 7, 11]) {
  g = new Game(seed); run(g, S.DAY * 3);
  console.log('idle   seed', seed, 'day', g.day, 'people', g.units.length, 'kills', g.kills, 'water', g.res.water, 'food', g.res.food);
  assert(g.units.length >= 4, 'idle camp too fragile');
}
// a sensible player: walls, towers, well, kitchen, research, turrets
for (const seed of [1, 7, 11]) {
  g = new Game(seed);
  put(g, 'well', 24, 19); put(g, 'kitchen', 24, 21); put(g, 'tower', 20, 24); put(g, 'lab', 15, 22); put(g, 'cabin', 23, 23);
  for (let i = 13; i < 28; i++) { if (i !== 19 && i !== 20) put(g, 'wall', i, 27); put(g, 'wall', i, 13); }
  for (let j = 14; j < 27; j++) { g.place('wall', 13, j, 1); g.place('wall', 27, j, 1); }
  g.place('gate', 19, 27, 0);
  let stage = 0;
  const order = ['stonework', 'electricity', 'metalwork', 'rifles', 'turrets', 'medicine'];
  run(g, S.DAY * 11, q => {
    const next = order.find(t => !q.tech[t]); if (next) q.startResearch(next);
    if (q.day >= 2 && stage === 0) { stage = 1; put(q, 'tower', 20, 14); put(q, 'workshop', 15, 20); put(q, 'tent', 16, 14); }
    if (q.day >= 4 && stage === 1) { stage = 2; put(q, 'tower', 14, 20); put(q, 'tower', 25, 17); put(q, 'farm', 20, 22); put(q, 'farm', 21, 22); const u = q.units.find(u => u.job === 'worker' || u.job === 'builder'); if (u) q.setJob(u, 'guard'); }
  });
  console.log('player seed', seed, 'day', g.day, 'over', g.over, 'people', g.units.length, 'lost', g.lost, 'kills', g.kills, 'tech', Object.keys(g.tech).join(','));
  assert(g.day >= 10 && g.units.length >= 4, 'a defended camp should survive two sieges');
}
// sealed stores must not crash
g = new Game(3);
for (let i = 18; i <= 20; i++) for (let j = 18; j <= 20; j++) if (i !== 19 || j !== 19) g.add('wall', i, j, 0, true);
run(g, 200);
console.log('ALL PASS');
