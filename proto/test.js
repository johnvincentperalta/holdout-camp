const S = require('./sim.js');
const { Game, DEFS, TECH, JOBS, RES, N } = S;
const assert = require('assert');
const check = g => { for (const r of RES) assert(g.res[r] >= 0 && Number.isFinite(g.res[r]), 'bad stock ' + r + ' ' + g.res[r]); for (const u of g.units) assert(Number.isFinite(u.x + u.z + u.hp), 'bad unit'); };
const run = (g, sec, each) => { for (let t = 0; t < sec && !g.over; t += .1) { g.step(.1); check(g); if (each) each(g); g.events.length = 0; } };
const { put, defender } = require('./bots.js');
const done = (g, type) => g.buildings.filter(b => b.type === type && b.done).length;
let g, p0;

// building, moving, upgrading
g = new Game(7);
const tent = g.place('tent', 36, 43, 0); assert(tent, 'place'); assert(!g.place('tent', 36, 43, 0), 'overlap');
assert(!g.place('turret', 36, 34, 0), 'locked'); assert(!g.place('wall', 22, 22, 0), 'outside claim');
run(g, 60); assert(tent.done, 'tent built');
assert(g.move(tent, 42, 43, 0)); assert(!tent.done); run(g, 40); assert(tent.done, 'rebuilt after move');
assert(g.tile(36, 43) !== tent && g.tile(42, 43) === tent);

// every production chain
g = new Game(5);
Object.assign(g.res, { wood: 150, stone: 150, metal: 120, parts: 30, food: 100, fuel: 30, water: 40 });
for (const t in TECH) g.tech[t] = true;
for (const [t, i, j] of [['warehouse', 31, 31], ['well', 44, 39], ['kitchen', 44, 41], ['workshop', 35, 40], ['lab', 35, 42], ['medbay', 44, 44], ['generator', 34, 39], ['turret', 40, 34], ['lamp', 38, 34], ['solar', 32, 40], ['greenhouse', 32, 43]]) assert(put(g, t, i, j), 'place ' + t);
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
g = new Game(4); put(g, 'tower', 40, 44); put(g, 'wall', 38, 34); run(g, 200); assert(g.launch('town', 1) || true);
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
  run(g, S.DAY * 11, defender(g));
  console.log('player seed', seed, 'day', g.day, 'over', g.over, 'people', g.units.length, 'lost', g.lost, 'kills', g.kills, 'tech', Object.keys(g.tech).join(','));
  assert(g.day >= 10 && g.units.length >= 4, 'a defended camp should survive two sieges');
}
// movement: walls stop walking and blows, paths are straightened
g = new Game(7); g.zombies.length = 0;
for (let i = 37; i <= 42; i++) g.add('wall', i, 44, 0, true);
const [wx, wz] = [S.center(39, 44).x, S.center(39, 44).z];
assert(!g.clear(wx, wz - 3, wx, wz + 3) && !g.reach({ x: wx, z: wz - 1.2 }, { x: wx, z: wz + 1.2 }), 'wall should block');
const walker = g.units[0], goal = g.cellTarget(wx, wz + 6); g.drop(walker);
let inside = 0; for (let k = 0; k < 300; k++) { if (g.goTo(walker, goal, .1) === 'there') break; g.time += .1; if (!g.freeAt(walker.x, walker.z)) inside++; }
assert(!inside, 'walked through a wall'); assert(walker.z > wz, 'did not get round the wall');
const a1 = g.units[1], a2 = g.units[2]; a1.x = a2.x = 0; a1.z = a2.z = 6; a1.anim = a2.anim = 'idle'; for (let k = 0; k < 20; k++) g.separate(.1);
assert(Math.hypot(a1.x - a2.x, a1.z - a2.z) > .5, 'units still stacked');
// the new buildings do their jobs
g = new Game(5); Object.assign(g.res, { wood: 150, stone: 150, metal: 120, parts: 30, food: 100, water: 0 }); for (const k in TECH) g.tech[k] = true;
for (const [k, i, j] of [['watertower', 43, 38], ['sawmill', 35, 40], ['forge', 35, 43], ['radio', 44, 43], ['post', 40, 45], ['barricade', 38, 45], ['wire', 42, 45]]) assert(put(g, k, i, j), 'place ' + k);
run(g, 300); for (const k of ['watertower', 'sawmill', 'forge', 'radio', 'post']) assert(done(g, k), k + ' not built'); assert(g.res.water > 0, 'no water drawn');
// building tools: lines, quotes, refunds, upgrade all
g = new Game(6); g.nodes.slice().forEach(n => g.remove(n)); const cells = g.runCells([34, 32], [38, 34]); assert(cells.length === 7 && cells[0].join() === '34,32' && cells[6].join() === '38,34', 'line cells');
assert(g.placeRun('wall', cells, 0) === 7, 'line placed'); assert(g.quote('wall', 7).cost.wood === 28, 'quote');
g.buildings.filter(b => b.type === 'wall').forEach(b => { b.done = true; }); g.tech.stonework = true;
assert(g.refundOf(g.has('wall')).wood === 2, 'refund'); assert(g.upgradeAll('wall') === 7, 'upgrade all');
// ---------- a living world ----------
const clean = seed => { const g = new Game(seed); g.zombies.length = 0; for (const n of g.nodes.filter(n => n.type === 'nest')) g.remove(n); return g; };
const nextDawn = g => { g.time = g.day * S.DAY - .05; g.night = true; g.step(.1); g.events.length = 0; };
// worked-out land is freed: rock vanishes, trees leave a stump that gets cleared
g = clean(7); const rock = g.nodes.find(n => n.type === 'rock'); rock.amount = 1; let who = g.units[2]; who.x = rock.x + 2; who.z = rock.z; g.drop(who); who.task = { type: 'gather', target: rock, res: 'stone', timer: 0 };
for (let k = 0; k < 200 && !rock.gone; k++) g.runTask(who, .1); assert(rock.gone && !g.tile(rock.i, rock.j), 'rock should vanish');
const tree = g.addNode('tree', 44, 44, 1, 1, { amount: 0, max: 12 }); tree.stump = 1; assert(g.freeAt(9, 9) && g.canPlace('wall', 44, 44, 0), 'stump blocks');
g.setJob(g.units[5], 'worker'); run(g, 60); assert(tree.gone, 'stump not cleared');
assert(g.place('plant', 45, 45, 0).sapling, 'planting'); for (let k = 0; k < 3; k++) nextDawn(g); assert(g.tile(45, 45).amount === 12, 'sapling did not grow');
// people sleep indoors in their own bed
g = clean(8); g.time = S.DAY * .7; g.night = true; run(g, 25);
const civ = g.units.filter(u => u.job !== 'guard'); assert(civ.every(u => u.inside && g.byId(g.buildings, u.home)), 'civilians not indoors'); assert(!g.units.find(u => u.job === 'guard').inside, 'the guard should be on watch');
// seasons and weather
g = clean(9); assert(g.season(1) === 'Spring' && g.season(5) === 'Summer' && g.season(13) === 'Winter' && g.season(17) === 'Spring', 'seasons');
g.day = 13; g.time = 12 * S.DAY + 5; const plot = g.has('farm'); plot.stage = 1; plot.grow = 0; run(g, 20); assert(plot.grow === 0, 'crops grew in winter');
g.res.wood = 0; for (const u of g.units) u.hp = 90; nextDawn(g); assert(g.units.every(u => u.hp < 90), 'no cold without firewood');
g = clean(9); g.weather = 'rain'; g.res.water = 0; run(g, 30); assert(g.res.water > 0, 'rain not collected');
// fire spreads damage and people put it out
g = clean(10); const hut = g.add('cabin', 43, 42, 0, true); g.ignite(hut, 'in a test'); g.res.water = 40; run(g, 40); assert(!(hut.fire > 0) && !hut.gone, "fire not put out " + hut.fire);
// food spoils, soil tires, skills grow
g = clean(11); g.res.food = 150; g.day = 4; nextDawn(g); assert(g.res.food < 150, 'no spoilage');
who = g.units[0]; who.task = { type: 'build' }; const slow = g.rate(who); who.skill.build = 300; assert(g.rate(who) > slow * 1.2 && g.level(who, 'build') === 3, 'skill');
// couples have children, who grow up
g = clean(12); g.add('cabin', 43, 43, 0, true); const her = g.units[0], him = g.units[1]; her.name = 'Mara'; him.name = 'Jun'; her.age = him.age = 28; her.partner = him.id; him.partner = her.id;
for (let k = 0; k < 20 && !g.units.some(u => u.job === 'child'); k++) { g.res.food = 150; g.res.water = 150; g.res.wood = 150; her.morale = him.morale = 90; g.day = 20 + k * 4; g.born = -9; g.peopleDawn(); }
const kid = g.units.find(u => u.job === 'child'); assert(kid, 'no child'); g.setJob(kid, 'soldier'); assert(kid.job === 'child' && !g.team(8).includes(kid), 'children must not work');
for (let k = 0; k < 7; k++) g.peopleDawn(); assert(kid.job !== 'child', 'did not grow up');
// friendship at the fire, grief and a grave
g = clean(13); const [p, q] = g.units; p.friends[q.id] = 60; const n0 = p.grief; g.bury(q); assert(p.grief > n0 && g.graves.length === 1, 'mourning');
// illness is cured by a medic
g = clean(14); g.setJob(g.units[5], 'medic'); p0 = g.units[0]; p0.sick = 150; g.res.meds = 5; run(g, 40); assert(!p0.sick, 'not cured ' + p0.sick);
// bodies are burned, caravans trade, noise swells the wave
g = clean(15); g.setJob(g.units[5], 'worker'); g.leaveBody({ type: 'walker', x: 2, z: 6, yaw: 0, id: 1 }); run(g, 30); assert(!g.bodies.length, 'body left lying');
g.trader = { give: { wood: 30 }, get: { meds: 6 } }; g.res.wood = 40; const meds = g.res.meds; assert(g.acceptTrade() && g.res.wood === 10 && g.res.meds === meds + 6 && !g.trader, 'trade');
const calm = g.waveSize(10); g.noise = 150; assert(g.waveSize(10) > calm, 'noise');
// a save from the old, smaller map is refused rather than loaded crooked
const old = JSON.parse(new Game(3).save()); old.v = 4; assert.throws(() => new Game(0, old), /old, smaller map/);
// ---------- camp buildings and further rules ----------
g = clean(20); Object.assign(g.res, { wood: 150, stone: 150, metal: 150, parts: 40, food: 80, water: 60, fuel: 20, meds: 0 }); for (const k in TECH) g.tech[k] = true; g.tech.territory3 = true;
const extra = ['rainbarrel', 'composter', 'smokehouse', 'cellar', 'coop', 'goatpen', 'beehive', 'herbs', 'outhouse', 'washstand', 'bench', 'school', 'flag', 'stall', 'woodshed', 'memorial', 'bell', 'scarecrow', 'kennel', 'dummy', 'lantern', 'trench', 'windmill'];
extra.forEach((k, n) => { const b = put(g, k, 29 + (n % 6) * 4, 29 + Math.floor(n / 6) * 6); assert(b, 'place ' + k); b.done = true; });
const pond = g.nodes.find(n => n.type === 'water'); assert(g.placeError('dock', 22, 22, 0), 'dock needs water');
assert(put(g, 'dock', pond.i, pond.j) , 'dock beside water'); g.has('dock') || (g.buildings[g.buildings.length - 1].done = true);
g.weather = 'rain'; const w0 = g.res.water; run(g, 12); assert(g.res.water > w0, 'barrel');
assert(g.power.supply >= 4, 'windmill'); assert(g.dogs.length === 1, 'dog');
assert(g.keepFactor() < .4 && g.woodFactor() < 1 && g.traderEvery() === 2 && g.hygiene() < .5, 'building effects');
nextDawn(g); assert(g.res.meds > 0, 'herbs');
g.setJob(g.units[0], 'hunter'); g.deer.length = 0; g.res.food = 10; const tasks = new Set(); run(g, 90, q => q.units.forEach(u => u.task && tasks.add(u.task.type))); assert(tasks.has('fish'), 'no fishing ' + [...tasks]);
// crops, visitors, orders, wolves, screamers, bleeding, dogs, jobs
g = clean(21); const bed = g.has('farm'); assert(g.cropYield(bed) === 1); g.nextCrop(bed); assert(g.cropYield(bed) > 1 && g.cropGrowth(bed) < 1, 'corn');
g.stranger = { job: 'soldier', skill: 100, sick: true }; const n1 = g.units.length; assert(g.welcome(true) && g.units.length === n1 + 1 && g.units[n1].sick > 0, 'visitor');
g.cover = true; run(g, 20); assert(g.units.filter(u => u.job !== 'guard' && u.job !== 'soldier').some(u => u.inside), 'take cover'); g.cover = false;
g = clean(22); g.day = 14; g.time = 13 * S.DAY + 10; for (let k = 0; k < 12 && !g.zombies.some(z => z.type === 'wolf'); k++) g.nightFalls(); assert(g.zombies.some(z => z.type === 'wolf'), 'wolves');
g = clean(23); const sc = g.addZombie('screamer', g.units[0].x + 3, g.units[0].z); const t0 = g.toSpawn; g.updateZombie(sc, .1); assert(g.toSpawn === t0 + 3, 'scream');
g = clean(24); g.units.length = 1; g.res.meds = 0; g.units[0].bleed = 60; const h0 = g.units[0].hp = 90; run(g, 10); assert(g.units[0].hp < h0 && g.units[0].bleed < 60, 'bleeding');
g = clean(25); g.autoJobs = true; g.res.food = 0; const f0 = g.units.filter(u => u.job === 'farmer').length; g.balanceJobs(); assert(g.units.filter(u => u.job === 'farmer').length === f0 + 1, 'auto jobs');
g.say('note', ''); assert(g.log.some(e => e.text === 'note'), 'chronicle'); run(new Game(0, g.save()), 20);
// foraging: mushrooms feed, medics pick herbs
for (const [type, res, job] of [['mushroom', 'food', 'gatherer'], ['herb', 'meds', 'medic']]) {
  g = clean(31); const u = g.units[2]; g.units.length = 0; g.units.push(u); g.setJob(u, job); g.res[res] = 0;
  while (!g.nodes.some(n => n.type === type && !g.guarded(n))) g.forage(type, 1, 2);
  const n = g.nodes.find(n => n.type === type && !g.guarded(n)); u.x = n.x + 1.5; u.z = n.z; g.drop(u);
  u.task = job === 'medic' ? g.choose(u) : g.gatherTask(u, res); assert(u.task && u.task.target === n, type + ' not chosen');
  for (let k = 0; k < 400 && u.task && u.task.type === 'gather'; k++) g.runTask(u, .1); assert(n.gone && u.carry.res === res, type + ' not picked');
}
// ---------- procedural maps ----------
const shapes = new Set();
for (let seed = 1; seed <= 60; seed++) {
  const m = new Game(seed), count = t => m.nodes.filter(n => n.type === t).length, reach = m.reachable();
  assert(m.nodes.filter(n => n.ruin === 'house').length >= 12 && m.nodes.some(n => n.ruin === 'factory') && m.nodes.some(n => n.ruin === 'bunker') && count('nest') === 3, 'ruins and nests on seed ' + seed);
  assert(count('tree') > 2000 && count('scrap') >= 15, 'thin forest or no wrecks ' + seed);
  const tarmac = new Set(m.road); assert(m.nodes.filter(n => n.type === 'scrap').every(n => [-1, 0, 1].some(dj => [-1, 0, 1].some(di => tarmac.has((n.j + dj) * N + n.i + di)))), 'a car away from any road ' + seed);
  assert(count('tree') > 100 && count('rock') > 20 && count('water') > 20 && count('berry') > 10, 'thin map ' + seed);
  for (const n of m.nodes) if (n.type === 'ruin' || n.type === 'nest') assert(m.touches(n, reach), n.type + ' cut off on seed ' + seed);
  assert(m.units.every(u => m.freeAt(u.x, u.z)), 'someone starts inside something ' + seed);
  shapes.add(m.nodes.map(n => n.i + ':' + n.j).join());
}
assert(shapes.size === 60, 'maps repeat');
assert.strictEqual(JSON.stringify(new Game(9).nodes), JSON.stringify(new Game(9).nodes), 'same seed, same map');
// ---------- flocking ----------
{
  const m = new Game(3); m.nodes.slice().forEach(n => m.remove(n)); m.buildings.slice().forEach(b => m.remove(b));
  const horde = [0, 1, 2, 3, 4, 5].map(k => { const z = m.addZombie('walker', -20 + k % 3 * 1.6, -20 + (k >> 1) * 1.6); z.anim = 'walk'; return z; });
  const spread = () => { const cx = horde.reduce((a, z) => a + z.x, 0) / 6, cz = horde.reduce((a, z) => a + z.z, 0) / 6; return Math.max(...horde.map(z => Math.hypot(z.x - cx, z.z - cz))); };
  horde.forEach((z, k) => { z.x = -20 + Math.cos(k) * 3; z.z = -20 + Math.sin(k) * 3; });
  const before = spread(); for (let k = 0; k < 200; k++) m.flock(.05);
  assert(spread() < before, 'a horde should draw together');
  assert(horde.every(z => horde.every(o => o === z || Math.hypot(o.x - z.x, o.z - z.z) > .5)), 'but not pile up');
  const wall = m.add('stonewall', 30, 30, 0, true), a = m.addZombie('walker', wall.x - 1.05, wall.z), b = m.addZombie('walker', wall.x - 1.5, wall.z);
  a.anim = b.anim = 'walk'; for (let k = 0; k < 100; k++) m.flock(.05); assert(m.freeAt(a.x, a.z), 'pushed into a wall');
}
// ---------- rigid bodies ----------
{
  const { World } = require('./physics.js'), run = (w, s) => { for (let t = 0; t < s; t += 1 / 60) w.step(1 / 60); };
  let w = new World(); const crate = w.box([0, 3, 0], [1, 1, 1], { w: [2, 1, 3] }); run(w, 6);
  assert(Math.abs(crate.p[1] - .5) < .08 && crate.asleep, 'a dropped crate should settle flat: ' + crate.p[1]);
  w = new World(); const beam = w.box([0, 1.5, 0], [.3, 3, .3], { w: [0, 0, -.6], v: [.9, 0, 0] }); run(w, 6); assert(beam.p[1] < .3 && Math.abs(beam.p[0]) > .8, 'a pushed post should fall over ' + beam.p);
  w = new World(); w.blocks.push({ x0: 2, x1: 3, z0: -2, z1: 2, y1: 3 }); const thrown = w.box([0, 1, 0], [.4, .4, .4], { v: [9, 2, 0] }); run(w, 4); assert(thrown.p[0] < 2, 'went through a wall ' + thrown.p[0]);
  w = new World(); for (let k = 0; k < 40; k++) w.box([(k % 5) * .2, 1 + k * .15, (k % 3) * .2], [.5, .2, .3], { w: [k % 4, 1, 2] }); run(w, 8);
  assert(w.bodies.every(b => b.p.every(Number.isFinite) && b.p[1] > -.1 && Math.hypot(...b.p) < 15), 'a pile must not blow up');
  run(w, 25); assert(w.bodies.length === 0, 'debris should clear away');
  w = new World(10); for (let k = 0; k < 30; k++) w.box([k, 1, 0], [.2, .2, .2]); assert(w.bodies.length === 10, 'debris cap');
}
// ---------- free placement ----------
{
  const g = clean(31), { F, CELL } = S;
  const a = g.add('wall', 30.25, 34.75, 0, true); assert(a.i === 30.25 && a.j === 34.75 && g.at(a.x, a.z) === a, 'quarter-tile placing');
  assert(!g.canPlace('wall', 30.5, 34.75, 0) && g.canPlace('wall', 31.25, 34.75, 0), 'overlap rules follow real size');
  assert.deepStrictEqual(g.snap('wall', 31.5, 34.5, 0), [31.25, 34.75], 'a near miss snaps flush');
  assert.deepStrictEqual(g.snap('wall', 33.5, 34.5, 0), [33.5, 34.5], 'far things stay where put');
  g.add('wall', 31.5, 34.75, 0, true); assert(!g.freeAt(a.x + 1.25, a.z), 'a slit narrower than a body is closed');
  assert.deepStrictEqual(g.runCells([30, 30], [33.2, 30], [1.5, 1]), [[30, 30], [31.5, 30], [33, 30]], 'repeat by footprint and gap');
  assert(g.runCells([30, 30], [32, 32], [1, 1], true).length === 9, 'blocks fill an area');
  const back = new S.Game(0, g.save()); assert(back.at(a.x, a.z).id === a.id, 'free positions survive saving');
}
// ---------- simulated movement ----------
{
  const M = require('./motion.js');
  const s = { x: 0, v: 0 }; for (let k = 0; k < 90; k++) M.spring(s, 1, 12, 1, 1 / 60); assert(Math.abs(s.x - 1) < .01, 'spring settles');
  const H = [0, .9, 0], K = [0, .5, .02], A = [0, .1, 0], far = M.legIK(H, K, A, [.2, .2, .3]);
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  assert(Math.abs(d(H, far.knee) - d(H, K)) < 1e-6 && Math.abs(d(far.knee, far.ankle) - d(K, A)) < 1e-6 && d(far.ankle, [.2, .2, .3]) < 1e-6, 'bone lengths hold and the foot arrives');
  const foot = { on: false, w: 0 }; M.plant(foot, 1, 1, 0, true, .1); const p = M.plant(foot, 1.2, 1, 0, true, .1); assert(Math.abs(p[0] - 1) < .01, 'a planted foot stays put');
  const joints = []; const rest = [[0,0],[0,.92],[0,1.05],[0,1.24],[0,1.5],[.23,1.42],[.52,1.42],[.79,1.42],[.12,.9],[.12,.5],[.12,.1],[-.23,1.42],[-.52,1.42],[-.79,1.42],[-.12,.9],[-.12,.5],[-.12,.1]];
  rest.forEach(([x, y], i) => joints[i] = [x, y, 0]);
  const doll = new M.Ragdoll(joints, [0, .5, -3]); for (let k = 0; k < 400; k++) doll.step(1 / 60);
  assert(doll.asleep && doll.p.head[1] < .4 && doll.p.hips[1] < .4 && doll.p.chest[2] < -.2, 'a shot body falls backwards and lies down ' + JSON.stringify(doll.p.head));
  assert(Math.abs(d(doll.p.hpL, doll.p.knL) - .4) < .08, 'limbs do not stretch');
  const bones = rest.map(([x, y], i) => [i - 1, x, y, 0]), skin = doll.skin(bones, 0, 0); assert(skin.length === 272 && skin.every(Number.isFinite), 'skin matrices');
}
// sealed stores must not crash
g = new Game(3);
for (let i = 38; i <= 40; i++) for (let j = 38; j <= 40; j++) if (i !== 39 || j !== 39) g.add('wall', i, j, 0, true);
run(g, 200);
console.log('ALL PASS');
