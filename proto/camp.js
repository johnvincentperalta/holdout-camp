/* Camp buildings with effects, and more of the world's rules. Extends sim.js and life.js. No graphics here. */
(function (root) {
'use strict';
function install(S) {
const { Game, DEFS, ZOMBIES, N, DAY, NIGHT_AT, SIEGE_EVERY, center, cellOf } = S;
const P = Game.prototype, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const add = (key, name, cat, w, d, cost, work, hp, gives, more) => DEFS[key] = Object.assign({ name, cat, w, d, cost, work, hp, gives, solid: 1 }, more);
const soft = { solid: 0 };

add('rainbarrel', 'Rain barrel', 'Food & water', 1, 1, { wood: 8, metal: 2 }, 5, 80, 'Fills with water in the rain');
add('composter', 'Composter', 'Food & water', 1, 1, { wood: 10 }, 5, 70, 'Nearby soil recovers faster');
add('smokehouse', 'Smokehouse', 'Food & water', 1, 1, { wood: 22, stone: 8 }, 10, 150, 'Half as much food spoils');
add('cellar', 'Root cellar', 'Food & water', 1, 1, { wood: 10, stone: 22 }, 14, 300, 'Stores 60 more and keeps it cool', { store: 60 });
add('coop', 'Chicken coop', 'Food & water', 2, 2, { wood: 18 }, 10, 100, 'Eggs every morning');
add('goatpen', 'Goat pen', 'Food & water', 2, 2, { wood: 30 }, 14, 130, 'Milk every morning, drinks water');
add('beehive', 'Beehive', 'Food & water', 1, 1, { wood: 10 }, 6, 50, 'Honey in spring and summer');
add('herbs', 'Herb garden', 'Food & water', 1, 1, { wood: 8, stone: 4 }, 6, 60, 'Medicine each morning, not in winter', soft);
add('dock', 'Fishing dock', 'Food & water', 1, 1, { wood: 16 }, 8, 100, 'Hunters fish here. Build beside water', { solid: 0 });
add('outhouse', 'Outhouse', 'Camp life', 1, 1, { wood: 12 }, 7, 90, 'Less illness');
add('washstand', 'Wash stand', 'Camp life', 1, 1, { wood: 10, metal: 3 }, 6, 70, 'Illness spreads less');
add('bench', 'Bench', 'Camp life', 1, 1, { wood: 6 }, 3, 60, 'Better evenings by the fire', soft);
add('school', 'School shelter', 'Camp life', 2, 2, { wood: 35, stone: 5 }, 18, 180, 'Children learn, adults improve faster');
add('flag', 'Flag pole', 'Camp life', 1, 1, { wood: 6, metal: 2 }, 4, 60, 'Raises morale');
add('stall', 'Market stall', 'Camp life', 1, 1, { wood: 20 }, 8, 90, 'Caravans come more often and pay more');
add('woodshed', 'Woodshed', 'Camp life', 1, 1, { wood: 18 }, 8, 120, 'Burns less firewood in winter');
add('memorial', 'Memorial', 'Camp life', 1, 1, { stone: 20 }, 10, 300, 'Grief passes sooner');
add('bell', 'Alarm bell', 'Defence', 1, 1, { wood: 10, metal: 6 }, 6, 100, 'Wakes the camp when the dead get close');
add('scarecrow', 'Scarecrow', 'Food & water', 1, 1, { wood: 5 }, 3, 40, 'Keeps crows off nearby crops', soft);
add('kennel', 'Dog kennel', 'Defence', 1, 1, { wood: 14 }, 8, 100, 'A guard dog that bites and catches rats');
add('dummy', 'Training dummy', 'Defence', 1, 1, { wood: 10 }, 5, 90, 'Guards and soldiers practise by day');
add('lantern', 'Lantern post', 'Defence', 1, 1, { wood: 6, fuel: 2 }, 4, 50, 'Lights towers at night without power');
add('trench', 'Spiked trench', 'Defence', 1, 1, { wood: 5, stone: 3 }, 5, 140, 'Slows the dead badly', { solid: 0, trap: 1, line: 1, slow: .4, hurt: 3, wear: 1 });
add('windmill', 'Windmill', 'Power', 1, 1, { wood: 30, metal: 10, parts: 2 }, 16, 180, 'Free power, more in storms', { mill: 1, tech: 'electricity' });

Object.assign(ZOMBIES, { wolf: { hp: 30, speed: 2.5, dps: 6 }, screamer: { hp: 30, speed: 1.2, dps: 3 } });
const CROPS = { potato: { name: 'Potatoes', grow: 1, yield: 1, best: 'Autumn' }, corn: { name: 'Corn', grow: .85, yield: 1.35, best: 'Summer' },
  pumpkin: { name: 'Pumpkins', grow: .65, yield: 1.8, best: 'Autumn' }, wheat: { name: 'Wheat', grow: 1.3, yield: .8, best: 'Spring' } };
S.CROPS = CROPS;

const wrap = (name, fn) => { const base = P[name]; P[name] = function (...args) { return fn.call(this, base.bind(this), ...args); }; };

/* ---------- state, chronicle ---------- */
wrap('initLife', function (base) {
  const d = { log: [], cover: false, rationing: false, autoJobs: false, stranger: null, crows: [], dogs: [], rubble: [] };
  for (const k in d) if (this[k] === undefined) this[k] = d[k];
  base();
});
wrap('say', function (base, text, tone) {
  if (this.log) { this.log.push({ day: this.day, text, tone: tone || '' }); if (this.log.length > 60) this.log.shift(); }
  base(text, tone);
});
wrap('lifeUnit', function (base, u) { base(u); if (u.bleed === undefined) { u.bleed = 0; u.sieges = 0; } });

wrap('remove', function (base, e) {
  if (this.rubble && e.kind === 'building' && e.hp <= 0) { this.rubble.push({ x: e.x, z: e.z, day: this.day }); if (this.rubble.length > 24) this.rubble.shift(); }
  base(e);
});

/* ---------- building rules ---------- */
P.beside = function (i, j, type) { return this.nodes.some(n => n.type === type && Math.abs(n.i - i) <= 1 && Math.abs(n.j - j) <= 1); };
wrap('placeError', function (base, type, i, j, rot, ignore) {
  return base(type, i, j, rot, ignore) || (type === 'dock' && !this.beside(i, j, 'water') ? 'A dock has to sit right beside water.' : null);
});
P.hygiene = function () { return (this.has('outhouse') ? .6 : 1) * (this.has('washstand') ? .65 : 1); };
wrap('infect', function (base, u, chance, why) { return base(u, chance * this.hygiene(), why); });
P.keepFactor = function () { return (this.has('warehouse') ? .6 : 1) * (this.has('smokehouse') ? .5 : 1) * (this.has('cellar') ? .65 : 1); };
P.woodFactor = function () { return this.has('woodshed') ? .6 : 1; };
P.traderEvery = function () { return this.has('stall') ? 2 : 3; };
wrap('rate', function (base, u) { return base(u) * (this.has('school') ? 1.08 : 1) * (u.bleed > 0 ? .7 : 1); });
wrap('updatePower', function (base, dt) {
  base(dt);
  const mills = this.buildings.filter(b => b.done && b.type === 'windmill').length;
  if (mills) { this.power.supply += mills * (this.weather === 'storm' ? 7 : 4); this.power.on = this.power.demand > 0 && this.power.supply >= this.power.demand; }
});
P.lit = function (at) { return this.buildings.some(b => b.done && (b.type === 'lamp' && this.power.on || b.type === 'lantern') && dist(b, at) < 11); };

/* ---------- crops ---------- */
P.crop = function (b) { return CROPS[b.crop] || CROPS.potato; };
P.cropGrowth = function (b) { const c = this.crop(b); return c.grow * (this.season() === c.best ? 1.3 : 1); };
P.cropYield = function (b) { return this.crop(b).yield; };
P.nextCrop = function (b) { const k = Object.keys(CROPS); b.crop = k[(k.indexOf(b.crop || 'potato') + 1) % k.length]; };

/* ---------- movement and combat ---------- */
wrap('goTo', function (base, u, t, dt, speed = 2.6) {
  if (u.kind === 'unit') speed *= (u.energy < 25 ? .8 : 1) * (u.carry ? .88 : 1) * (u.bleed > 0 ? .8 : 1);
  return base(u, t, dt, speed);
});
P.zombiePace = function (z) {
  if (z.type === 'wolf') return 1;
  return (this.night ? 1 : .85) * (this.cold() ? .85 : 1);
};
wrap('zombieType', function (base) { const t = base(); return this.day >= 7 && this.rand() < .05 ? 'screamer' : t; });
wrap('updateZombie', function (base, z, dt) {
  if (z.type === 'screamer' && !z.screamed && this.nearest(this.units, z, u => !u.inside && dist(u, z) < 10)) {
    z.screamed = true; this.toSpawn += 3; this.noise += 80; this.say('A screamer is calling more of them.', 'bad');
  }
  base(z, dt);
});
wrap('leaveBody', function (base, z) { if (z.type === 'wolf') { this.gain('food', 4); return; } base(z); });
wrap('updateUnit', function (base, u, dt) {
  const before = u.hp;
  base(u, dt);
  const near = !u.inside && this.zombies.length && this.nearest(this.zombies, u, z => dist(z, u) < 1.8);
  if (near && u.hp < before - 2 * dt && this.rand() < dt * .12 && !(u.bleed > 0)) { u.bleed = 60; this.say(u.name + ' is bleeding.', 'warn'); }
  if (u.bleed > 0) {
    u.bleed -= dt * (u.inside ? 2.5 : 1);
    if (u.task && u.task.type === 'sleep') u.bleed -= dt;
    if (u.hp > 20) u.hp -= .9 * dt;
  }
  if (this.weather === 'drought' && !u.inside) u.thirst = Math.max(0, u.thirst - .25 * dt);
});
wrap('feel', function (base, u, dt) {
  base(u, dt);
  let extra = (this.has('flag') ? 6 : 0) + Math.min(8, (u.sieges || 0) * 2) - (this.rationing ? 10 : 0) - (this.cover ? 5 : 0)
    + ['coop', 'goatpen', 'beehive', 'dock'].filter(t => this.has(t)).length * 2;
  u.morale = Math.max(0, Math.min(100, u.morale + extra * .012 * dt));
  if (this.has('memorial') && u.grief > 0) u.grief = Math.max(0, u.grief - dt * .15);
});
wrap('socialise', function (base, u, dt) { base(u, dt); if (this.buildings.some(b => b.done && b.type === 'bench' && dist(b, u) < 9)) u.cheer = Math.min(20, u.cheer + .8 * dt); });

/* ---------- orders and routine ---------- */
wrap('routine', function (base, u, z) {
  const armed = u.job === 'guard' || u.job === 'soldier' || u.job === 'hunter';
  if (this.cover && !armed && !(u.task && u.task.type === 'sleep') && u.hunger > 20 && u.thirst > 20) {
    this.drop(u); u.task = { type: 'sleep', target: this.homeOf(u) || this.stores, cover: 1 }; return true;
  }
  return base(u, z);
});
wrap('chore', function (base, u) {
  if (!this.night) {
    if (u.job === 'hunter') { const dock = this.station(u, 'dock'); if (dock && this.res.food < this.cap()) return { type: 'fish', target: dock, timer: 0 }; }
  }
  return base(u);
});
wrap('choose', function (base, u) {
  if (!u.carry && !this.night && (u.job === 'soldier' || u.job === 'guard') && !this.order && u.energy > 55 && this.rand() < .35) {
    const dummy = this.station(u, 'dummy'); if (dummy) return { type: 'train', target: dummy, timer: 0 };
  }
  if (!u.carry && u.job === 'hunter' && this.res.food < this.cap() && this.rand() < .5) { const dock = this.station(u, 'dock'); if (dock) return { type: 'fish', target: dock, timer: 0 }; }
  // medics pick wild herbs when the chest runs low
  if (!u.carry && !this.night && u.job === 'medic' && this.res.meds < 8 && !this.units.some(o => o.hp < 80 || o.sick > 0 || o.bleed > 0)) {
    const herb = this.nearest(this.nodes, u, n => n.type === 'herb' && !this.claimed(u, n) && !this.guarded(n));
    if (herb) return { type: 'gather', target: herb, res: 'meds', timer: 0 };
  }
  return base(u);
});
wrap('runTask', function (base, u, dt) {
  const t = u.task;
  if (t.type !== 'fish' && t.type !== 'train') return base(u, dt);
  const b = t.target;
  if (b.gone || !b.done) return this.drop(u);
  const s = this.goTo(u, b, dt);
  if (s === 'blocked') return this.fail(u, b);
  if (s !== 'there') return;
  u.yaw = Math.atan2(b.x - u.x, b.z - u.z); u.anim = 'work'; t.timer += dt;
  if (t.type === 'train') { u.skill.fight = (u.skill.fight || 0) + dt * 1.5; if (t.timer > 12) this.drop(u); }
  else if (t.timer > 9) { u.carry = { res: 'food', n: this.cold() ? 3 : 6 }; this.drop(u); }
});

/* ---------- foraging ---------- */
wrap('gatherTask', function (base, u, want) {
  const kind = want === 'food' ? 'mushroom' : want === 'meds' ? 'herb' : null;
  const n = kind && this.nearest(this.nodes, u, o => o.type === kind && !this.claimed(u, o) && !(o.avoid > this.time) && !this.guarded(o));
  return n && dist(n, u) < 30 ? { type: 'gather', target: n, res: want, timer: 0 } : base(u, want);
});
P.forage = function (type, count, amount) {
  for (let k = 0, tries = 0; k < count && tries < 200; tries++) {
    const i = N / 2 - 16 + Math.floor(this.rand() * 32), j = N / 2 - 16 + Math.floor(this.rand() * 32);
    if (Math.hypot(i - (N - 1) / 2, j - (N - 1) / 2) > 5 && this.addNode(type, i, j, 1, 1, { amount, max: amount, soft: 1, age: 0 })) k++;
  }
};

/* ---------- each step ---------- */
wrap('lifeStep', function (base, dt) {
  base(dt);
  const wet = this.weather === 'rain' || this.weather === 'storm';
  if (wet) { this.barrel = (this.barrel || 0) + dt; if (this.barrel > 5) { this.barrel = 0; const n = this.buildings.filter(b => b.done && b.type === 'rainbarrel').length; if (n) this.gain('water', n); } }
  // crows settle on ripe crops and strip them unless someone is near
  const t = (this.time % DAY) / DAY;
  if (!this.night && !this.cold() && this.rand() < dt / 25) {
    const ripe = this.buildings.filter(b => b.done && b.type === 'farm' && b.stage === 3 && !this.crows.some(c => c.at === b.id)
      && !this.buildings.some(s => s.done && s.type === 'scarecrow' && dist(s, b) < 10) && !this.units.some(u => !u.inside && dist(u, b) < 6));
    if (ripe.length) { const b = this.pick(ripe); this.crows.push({ at: b.id, x: b.x, z: b.z, t: 14 }); }
  }
  for (const c of this.crows.slice()) {
    c.t -= dt;
    const b = this.byId(this.buildings, c.at), scared = !b || b.stage !== 3 || this.units.some(u => !u.inside && dist(u, c) < 4);
    if (!scared && c.t > 0) continue;
    if (!scared) { b.stage = 1; this.say('Crows pecked over a crop. A scarecrow would help.', 'warn'); }
    this.crows.splice(this.crows.indexOf(c), 1);
  }
  // the alarm bell
  const bell = this.has('bell');
  if (bell && this.night && !(this.rung === this.day) && this.zombies.some(z => !z.nest && dist(z, this.stores) < 26)) {
    this.rung = this.day; this.say('The alarm bell rings. Everyone to their posts.', 'warn');
    for (const u of this.units) if ((u.job === 'guard' || u.job === 'soldier' || u.job === 'hunter') && u.task && u.task.type === 'sleep') this.drop(u);
  }
  // guard dogs
  const kennels = this.buildings.filter(b => b.done && b.type === 'kennel');
  while (this.dogs.length < kennels.length) this.dogs.push({ x: kennels[this.dogs.length].x, z: kennels[this.dogs.length].z + 1.6, yaw: 0, to: null });
  this.dogs.length = Math.min(this.dogs.length, kennels.length);
  this.dogs.forEach((d, i) => {
    const home = kennels[i], foe = this.nearest(this.zombies, d, z => dist(z, home) < 16);
    let tx, tz, speed = 1.2;
    if (foe) {
      tx = foe.x; tz = foe.z; speed = 3.4;
      if (dist(d, foe) < 1.4) { foe.hp -= 7 * dt; d.yaw = Math.atan2(foe.x - d.x, foe.z - d.z); return; }
    } else {
      if (!d.to || this.rand() < dt / 6) d.to = { x: home.x + (this.rand() - .5) * 12, z: home.z + (this.rand() - .5) * 12 };
      tx = d.to.x; tz = d.to.z;
    }
    if (Math.hypot(tx - d.x, tz - d.z) > .2) this.step_(d, tx, tz, speed, dt);
  });
});

/* ---------- once a day ---------- */
wrap('lifeDawn', function (base) {
  const siege = (this.day - 1) % SIEGE_EVERY === 0 && this.day > 1;
  base();
  const season = this.season(), has = t => this.buildings.filter(b => b.done && b.type === t).length;
  this.cover = false;
  // farm animals and gardens
  if (has('coop') && this.res.food > 0) { this.res.food--; this.gain('food', (season === 'Winter' ? 2 : 5) * has('coop')); }
  if (has('goatpen') && this.res.water >= 2) { this.res.water -= 2; this.gain('food', (season === 'Winter' ? 4 : 8) * has('goatpen')); }
  if ((season === 'Spring' || season === 'Summer') && has('beehive')) { this.gain('meals', 2 * has('beehive')); for (const u of this.units) u.cheer = Math.min(20, u.cheer + 3); }
  if (season !== 'Winter' && has('herbs')) this.gain('meds', 2 * has('herbs'));
  for (const c of this.buildings.filter(b => b.done && b.type === 'composter'))
    for (const b of this.buildings) if (DEFS[b.type].farm && dist(b, c) < 10) b.soil = Math.min(1, b.soil + .12);
  // rats
  if (this.res.food > 90 && !has('kennel') && this.rand() < .2) { const n = Math.ceil(this.res.food * .05); this.res.food -= n; this.say('Rats ate ' + n + ' food. A dog would stop them.', 'warn'); }
  // bodies near the well
  if (this.bodies.some(b => this.buildings.some(w => (w.type === 'well' || w.type === 'watertower') && dist(w, b) < 7)))
    for (const u of this.units) this.infect(u, .08, 'from fouled water');
  // nests swell while left alone
  for (const n of this.nodes) if (n.type === 'nest') { n.maxHp = Math.min(520, n.maxHp + 8); n.hp = Math.min(n.maxHp, n.hp + 20); }
  // veterans and the feast
  if (siege) {
    for (const u of this.units) u.sieges = (u.sieges || 0) + 1;
    if (this.res.meals >= this.units.length && this.units.length) { this.res.meals -= this.units.length; for (const u of this.units) u.cheer = 20; this.say('A feast to mark surviving the siege.', 'good'); }
  }
  // the wild
  for (const n of this.nodes.filter(n => n.soft)) if (++n.age >= 3 || season === 'Winter') this.remove(n);
  if (this.weather === 'rain' && season !== 'Winter') this.forage('mushroom', 5, 4);
  if (season === 'Spring' || season === 'Summer') this.forage('herb', 2, 2);
  const rabbits = this.deer.filter(d => d.sp === 'rabbit').length;
  for (let k = rabbits; k < (season === 'Winter' ? 1 : 4); k++) {
    if (this.rand() > .6) continue;
    const n = this.deer.length; this.spawnDeer(); if (this.deer.length > n) Object.assign(this.deer[n], { sp: 'rabbit', hp: 8 });
  }
  // strangers at the gate
  this.stranger = null;
  if (this.day > 2 && this.units.length < this.beds() + 2 && this.rand() < .18) {
    const jobs = ['builder', 'gatherer', 'farmer', 'hunter', 'guard', 'soldier', 'engineer', 'medic'];
    this.stranger = { job: this.pick(jobs), skill: 60 + Math.floor(this.rand() * 80), sick: this.rand() < .25 };
    this.say('A stranger is asking to join. Open Visitors.', 'good');
  }
  if (this.autoJobs) this.balanceJobs();
});
wrap('nightFalls', function (base) {
  base();
  if (this.cold() && this.rand() < .35) {
    const side = Math.floor(this.rand() * 4), e = S.EDGE - .5;
    for (let k = 0; k < 3; k++) { const a = (this.rand() - .5) * 30 + k; const [x, z] = side === 0 ? [a, -e] : side === 1 ? [e, a] : side === 2 ? [a, e] : [-e, a]; this.addZombie('wolf', x, z); }
    this.say('Wolves are howling. A pack is hunting tonight.', 'bad');
  }
});
P.welcome = function (yes) {
  const s = this.stranger; if (!s) return false;
  this.stranger = null;
  if (!yes) { this.say('The stranger walks on.'); return true; }
  const u = this.spawnUnit(s.job), kind = { builder: 'build', gatherer: 'gather', farmer: 'farm', hunter: 'fight', guard: 'fight', soldier: 'fight', engineer: 'craft', medic: 'heal' }[s.job];
  u.skill[kind] = s.skill; if (s.sick) u.sick = 150;
  this.say(u.name + ' joins as a ' + s.job + (s.sick ? ', and is running a fever.' : '.'), s.sick ? 'warn' : 'good');
  return true;
};
/* Moves people to where the camp is short. */
P.balanceJobs = function () {
  const of = j => this.units.filter(u => u.job === j), move = (from, to) => { const u = of(from)[0]; if (u) this.setJob(u, to); return !!u; };
  const sites = this.buildings.filter(b => this.isSite(b)).length;
  if (this.res.food < this.units.length * 4 && of('farmer').length < 3) move('worker', 'farmer') || move('builder', 'farmer');
  else if (sites > 2 && of('builder').length < 3) move('worker', 'builder') || move('gatherer', 'builder');
  else if (!sites && of('builder').length > 1) move('builder', 'worker');
  else if (this.res.wood < 20 && of('gatherer').length < 3) move('worker', 'gatherer');
};
}
if (typeof module !== 'undefined') module.exports = install; else install(root.Sim);
})(this);
