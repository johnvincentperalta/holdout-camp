/* How the camp and the valley live: seasons, weather, fire, soil, wildlife, people.
   Extends Game from sim.js. No graphics here. */
(function (root) {
'use strict';
function install(S) {
const { Game, DEFS, FEMALE, N, DAY, NIGHT_AT, center, cellOf } = S;
const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'], SEASON_DAYS = 4, EVENING = NIGHT_AT - .09;
const WEATHER = { // chances by season
  Spring: { clear: .5, rain: .35, fog: .15 },
  Summer: { clear: .55, drought: .2, storm: .12, rain: .13 },
  Autumn: { clear: .35, rain: .3, storm: .15, fog: .2 },
  Winter: { clear: .4, snow: .45, fog: .15 },
};
const TRADES = [
  { give: { wood: 30 }, get: { meds: 6 } }, { give: { food: 30 }, get: { parts: 3 } }, { give: { stone: 30 }, get: { fuel: 14 } },
  { give: { metal: 20 }, get: { food: 25 } }, { give: { water: 30 }, get: { metal: 14 } }, { give: { fuel: 12 }, get: { wood: 40 } },
];
const SKILL = { build: 'build', repair: 'build', clear: 'gather', gather: 'gather', draw: 'gather', farm: 'farm', hunt: 'fight', craft: 'craft', study: 'craft', service: 'craft', treat: 'heal', fight: 'fight', assault: 'fight', man: 'fight' };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const FIGHTERS = { guard: 1, soldier: 1, hunter: 1 };
const P = Game.prototype;

/* ---------- state ---------- */
P.initLife = function () {
  const d = { weather: 'clear', noise: 0, paths: {}, graves: [], bodies: [], trader: null, autoClear: true, born: -9, tick: 0 };
  for (const k in d) if (this[k] === undefined) this[k] = d[k];
  for (const u of this.units.concat(this.expedition ? this.expedition.team : [])) this.lifeUnit(u);
  for (const b of this.buildings) { if (b.soil === undefined) b.soil = 1; if (b.fire === undefined) b.fire = 0; }
};
P.lifeUnit = function (u) {
  const d = { morale: 70, skill: {}, age: 19 + Math.floor(this.rand() * 36), sick: 0, friends: {}, partner: 0, home: 0, inside: false, grief: 0, cheer: 0, slept: 0 };
  for (const k in d) if (u[k] === undefined) u[k] = d[k];
};
P.season = function (day = this.day) { return SEASONS[Math.floor((day - 1) / SEASON_DAYS) % 4]; };
P.cold = function () { return this.season() === 'Winter' || this.weather === 'snow'; };
P.isChild = function (u) { return u.job === 'child'; };

/* ---------- how well someone works ---------- */
P.level = function (u, kind) { const x = u.skill[kind] || 0; return x > 240 ? 3 : x > 100 ? 2 : x > 35 ? 1 : 0; };
P.rate = function (u) {
  const kind = u.task && SKILL[u.task.type], x = kind ? u.skill[kind] || 0 : 0;
  return (.75 + u.morale / 280) * (1 + .4 * x / (x + 90)) * (u.sick > 0 ? .65 : 1) * (u.age > 60 ? .85 : 1);
};
P.practise = function (u, dt) { const kind = SKILL[u.task.type]; if (kind) u.skill[kind] = (u.skill[kind] || 0) + dt; };

/* ---------- homes and beds ---------- */
P.byId = function (list, id) { return list.find(e => e.id === id); };
P.residents = function (b) { return this.units.filter(u => u.home === b.id); };
P.homeOf = function (u) {
  let h = u.home && this.byId(this.buildings, u.home);
  if (h && h.done && DEFS[h.type].beds && this.residents(h).indexOf(u) < DEFS[h.type].beds) return h;
  u.home = 0;
  const free = b => b.done && DEFS[b.type].beds && this.residents(b).length < DEFS[b.type].beds;
  const mate = u.partner && this.byId(this.units, u.partner), theirs = mate && mate.home && this.byId(this.buildings, mate.home);
  h = theirs && free(theirs) ? theirs : this.nearest(this.buildings, u, free);
  if (h) u.home = h.id;
  return h || null;
};
P.occupied = function (b) { return !!DEFS[b.type].beds && this.units.some(u => u.inside && u.home === b.id); };

/* ---------- daily routine ---------- */
/* Decides rest and leisure. Returns true when it has given the unit something to do. */
P.routine = function (u, z) {
  const t = (this.time % DAY) / DAY, fighter = FIGHTERS[u.job], task = u.task && u.task.type;
  if (task === 'sleep') return false;
  const quiet = !z || dist(z, u) > 20;
  let rest = u.energy < 8;
  if (fighter) { // watches are split: half rest early in the morning, half around noon
    const turn = u.id % 2 ? t > .04 && t < .24 : t > .25 && t < .45;
    if (!rest && turn && quiet && u.energy < 62 && !this.order) rest = true;
  } else if (this.night || u.energy < 15 || u.sick > 60) rest = true;
  if (rest) {
    this.drop(u);
    const home = this.homeOf(u);
    u.task = { type: 'sleep', target: home || this.buildings.find(b => b.type === 'campfire') || this.stores };
    return true;
  }
  if (!fighter && t >= EVENING && t < NIGHT_AT && task !== 'social' && task !== 'douse' && !u.carry && u.hunger > 35 && u.thirst > 35) {
    const fire = this.buildings.find(b => b.type === 'campfire');
    if (fire) { this.drop(u); u.task = { type: 'social', target: fire }; return true; }
  }
  return false;
};

/* ---------- camp chores ---------- */
P.urgentChore = function (u) {
  if (this.isChild(u) || FIGHTERS[u.job] && u.job !== 'hunter') return null;
  const burning = this.nearest(this.buildings, u, b => b.fire > 0 && this.workers('douse', b) < 3 && !(b.avoid > this.time));
  return burning && dist(burning, u) < 45 ? { type: 'douse', target: burning, spent: 0 } : null;
};
P.chore = function (u) {
  if (this.night || FIGHTERS[u.job]) return null;
  if (u.job === 'worker' || u.job === 'gatherer') {
    const body = this.nearest(this.bodies, u, b => !this.claimed(u, b) && !(b.avoid > this.time) && this.inClaim(b.x, b.z));
    if (body) return { type: 'burn', target: body, timer: 0 };
  }
  if (u.job === 'worker' || u.job === 'builder' || u.job === 'gatherer') {
    const stump = this.nearest(this.nodes, u, n => n.stump && (n.marked || this.autoClear && this.inClaim(n.x, n.z)) && !this.claimed(u, n) && !(n.avoid > this.time));
    if (stump && (u.job === 'worker' || stump.marked)) return { type: 'clear', target: stump, timer: 0 };
  }
  return null;
};
P.inClaim = function (x, z) { const [i, j] = cellOf(x, z), r = this.claim(); const m = N / 2; return i >= m - r && j >= m - r && i < m + r && j < m + r; };
P.childPlay = function (u) {
  const a = this.rand() * 6.283, r = 3 + this.rand() * 5, fire = this.buildings.find(b => b.type === 'campfire') || this.stores;
  return { type: 'patrol', target: this.cellTarget(fire.x + Math.cos(a) * r, fire.z + Math.sin(a) * r), timer: 2 + this.rand() * 4 };
};

/* ---------- wellbeing, each step ---------- */
P.feel = function (u, dt) {
  if (u.grief > 0) u.grief = Math.max(0, u.grief - dt * .08);
  if (u.cheer > 0) u.cheer = Math.max(0, u.cheer - dt * .06);
  let want = 66 + u.cheer - u.grief + (u.slept > 0 ? 8 : u.slept < 0 ? -14 : 0) + (u.partner ? 5 : 0) + Math.min(6, Object.values(u.friends).filter(v => v > 30).length * 2);
  if (u.hunger < 30) want -= 18;
  if (u.thirst < 30) want -= 18;
  if (u.sick > 0) want -= 12;
  if (this.weather === 'storm') want -= 5;
  u.morale += Math.max(-.35 * dt, Math.min(.35 * dt, Math.max(0, Math.min(100, want)) - u.morale));
  if (u.sick > 0) {
    u.sick = Math.max(0, u.sick - dt * (u.inside ? 1.6 : 1));
    if (!u.inside && u.hp > 35) u.hp -= .5 * dt;
  }
};
P.infect = function (u, chance, why) {
  if (u.sick > 0 || u.gone || this.rand() > chance) return false;
  u.sick = 150; this.say(u.name + ' fell ill' + (why ? ' ' + why : '') + '.', 'warn'); return true;
};
P.socialise = function (u, dt) {
  u.cheer = Math.min(14, u.cheer + .9 * dt);
  for (const o of this.units) {
    if (o === u || !o.task || o.task.type !== 'social' || dist(o, u) > 5) continue;
    const was = u.friends[o.id] || 0;
    u.friends[o.id] = was + dt * .5; // both of them run this, so the bond grows from each side
    if (o.sick > 0) this.infect(u, .012 * dt, 'after sitting with ' + o.name);
    if (o.age > 55 && u.age < o.age - 15) for (const k in o.skill) if ((u.skill[k] || 0) < o.skill[k]) u.skill[k] = (u.skill[k] || 0) + dt * 1.5;
    if (!u.partner && !o.partner && u.friends[o.id] > 25 && !this.isChild(u) && !this.isChild(o) && FEMALE.has(u.name.split(' ')[0]) !== FEMALE.has(o.name.split(' ')[0]) && Math.abs(u.age - o.age) < 20) {
      u.partner = o.id; o.partner = u.id; this.say(u.name + ' and ' + o.name + ' are now a couple.', 'good');
    }
  }
};

/* ---------- death, graves, bodies ---------- */
P.bury = function (u) {
  const k = this.graves.length % 24, p = center(12 + (k % 8), 29 + Math.floor(k / 8));
  this.graves.push({ x: p.x, z: p.z, name: u.name, day: this.day });
  if (this.graves.length > 48) this.graves.shift();
  for (const o of this.units) {
    if (o === u) continue;
    o.grief = Math.min(40, o.grief + (o.partner === u.id ? 30 : (o.friends[u.id] || 0) > 30 ? 16 : 6));
    if (o.partner === u.id) o.partner = 0;
    delete o.friends[u.id];
  }
};
P.leaveBody = function (z) {
  this.bodies.push({ id: this.nextId++, kind: 'body', type: z.type, x: z.x, z: z.z, yaw: z.yaw, seed: z.id, age: 0 });
  if (this.bodies.length > 30) this.bodies.shift().gone = true;
};
P.removeBody = function (b) { const i = this.bodies.indexOf(b); if (i >= 0) this.bodies.splice(i, 1); b.gone = true; };

/* ---------- traders ---------- */
P.acceptTrade = function () {
  const t = this.trader;
  if (!t || !this.pay(t.give)) return false;
  for (const r in t.get) this.gain(r, t.get[r]);
  this.say('Trade made. The caravan moves on.', 'good'); this.trader = null; return true;
};

/* ---------- the valley, each step ---------- */
P.lifeStep = function (dt) {
  this.noise *= Math.exp(-dt / 90);
  if (this.power.on) this.noise += .25 * dt;
  if (this.weather === 'rain' || this.weather === 'storm') { this.rainStore = (this.rainStore || 0) + dt; if (this.rainStore > 7) { this.rainStore = 0; this.gain('water', this.has('watertower') ? 3 : 1); } }
  // fire
  const wooden = b => b.done && b.type !== 'stores' && b.type !== 'campfire' && (DEFS[b.type].cost.wood || 0) > 0;
  const wet = this.weather === 'rain' || this.weather === 'snow' || this.weather === 'storm';
  if (this.weather === 'drought' && this.rand() < dt / 260) this.ignite(this.pick(this.buildings.filter(wooden)), 'in the dry heat');
  if (this.power.on && this.rand() < dt / 900) this.ignite(this.pick(this.buildings.filter(b => b.done && b.type === 'generator')), 'from a fuel leak');
  for (const b of this.buildings.slice()) {
    if (!(b.fire > 0)) continue;
    b.fire -= dt * (wet ? 4 : .4); b.hp -= 3.5 * dt;
    if (this.rand() < dt * .025 && !wet) this.ignite(this.pick(this.buildings.filter(o => o !== b && !(o.fire > 0) && wooden(o) && Math.abs(o.x - b.x) <= (o.w + b.w) + .5 && Math.abs(o.z - b.z) <= (o.d + b.d) + .5)), 'as the fire spread');
    if (b.hp <= 0) { this.say(DEFS[b.type].name + ' burned down.', 'bad'); this.remove(b); }
    else if (b.fire <= 0) b.fire = 0;
  }
};
P.pick = function (list) { return list[Math.floor(this.rand() * list.length)]; };
P.ignite = function (b, why) { if (!b || b.fire > 0 || b.gone) return; b.fire = 30; this.say('Fire! The ' + DEFS[b.type].name.toLowerCase() + ' caught ' + why + '.', 'bad'); };

/* ---------- once a day ---------- */
P.lifeDawn = function () {
  const season = this.season(), before = this.season(this.day - 1);
  if (season !== before) this.say(season + ' has come.' + (season === 'Winter' ? ' Crops stop growing and nights need firewood.' : ''), 'warn');
  // weather
  let r = this.rand(); this.weather = 'clear';
  for (const [k, p] of Object.entries(WEATHER[season])) if ((r -= p) <= 0) { this.weather = k; break; }
  if (this.weather !== 'clear') this.say({ rain: 'Rain. Barrels and fields fill up.', storm: 'A storm is breaking over the camp.', drought: 'A dry heat. Water runs low and fire is a risk.', fog: 'Thick fog. Watchers cannot see far.', snow: 'Snow is falling.' }[this.weather], 'warn');
  // wear and storms
  const storm = this.weather === 'storm';
  for (const b of this.buildings) {
    const def = DEFS[b.type];
    if (!b.done || b.type === 'stores' || !def.cost.wood) continue;
    b.hp = Math.max(1, b.hp - def.hp * (this.weather === 'rain' ? .035 : .02));
    if (storm && this.rand() < .3) b.hp = Math.max(1, b.hp - def.hp * (.12 + this.rand() * .2));
  }
  if (storm && this.rand() < .35) this.ignite(this.pick(this.buildings.filter(b => b.done && b.type !== 'stores' && DEFS[b.type].cost.wood)), 'from lightning');
  // fields rest overnight
  for (const b of this.buildings) if (DEFS[b.type].farm) b.soil = Math.min(1, b.soil + (b.stage === 0 ? .2 : .07) + (this.weather === 'rain' ? .05 : 0));
  // food spoils
  const keep = this.keepFactor(), rot = { Spring: .08, Summer: .13, Autumn: .07, Winter: .02 }[season] * keep;
  const lost = Math.floor(Math.max(0, this.res.food - 50) * rot), meals = Math.floor(Math.max(0, this.res.meals - 12) * .3 * keep);
  this.res.food -= lost; this.res.meals -= meals;

  if (lost + meals > 4) this.say((lost + meals) + ' food spoiled overnight.' + (keep === 1 ? ' A warehouse or smokehouse keeps it longer.' : ''), 'warn');
  // warmth
  if (this.cold()) {
    const wood = Math.ceil((this.units.length * .7 + 1) * this.woodFactor());
    if (this.res.wood >= wood) { this.res.wood -= wood; this.say(wood + ' wood burned to keep warm.'); }
    else {
      this.res.wood = 0; this.say('No firewood. A freezing night.', 'bad');
      for (const u of this.units) { u.hp = Math.max(5, u.hp - 12); u.grief = Math.min(40, u.grief + 10); this.infect(u, .2, 'from the cold'); }
    }
  }
  // rot and disease from unburned bodies
  for (const b of this.bodies.slice()) {
    b.age++;
    if (b.age >= 3) this.removeBody(b);
    else for (const u of this.units) if (dist(u, b) < 6) this.infect(u, .03, 'from the rotting dead');
  }
  // forest
  const trees = this.nodes.filter(n => n.type === 'tree' && !n.stump);
  for (const n of trees) if (n.sapling > 0 && season !== 'Winter' && --n.sapling <= 0) { n.sapling = 0; n.amount = n.max = 12; }
  const seeding = { Spring: .07, Summer: .04, Autumn: .02, Winter: 0 }[season];
  let total = trees.length;
  for (const n of trees) {
    if (total >= (this.forest || 170) || n.sapling || this.rand() > seeding) continue;
    const i = n.i + Math.floor(this.rand() * 5) - 2, j = n.j + Math.floor(this.rand() * 5) - 2;
    if (Math.hypot(i - (N - 1) / 2, j - (N - 1) / 2) > 12 && this.roomForTree(i, j) && this.sapling(i, j)) total++;
  }
  if (season !== 'Winter' && total < 60) for (let k = 0; k < 4; k++) { const edge = this.rand() < .5 ? 1 : N - 2, along = Math.floor(this.rand() * N); if (this.rand() < .5) this.sapling(edge, along); else this.sapling(along, edge); }
  // wildlife: herds breed where enough survive, and only sometimes wander back in
  if ((season === 'Spring' || season === 'Summer') && this.deer.length >= 2 && this.deer.length < 9) {
    const mother = this.pick(this.deer); this.deer.push({ id: this.nextId++, kind: 'deer', x: mother.x, z: mother.z, yaw: 0, hp: 20, to: null, wait: 1 });
  }
  if (this.deer.length < 2 && season !== 'Winter' && this.rand() < .5) this.spawnDeer();
  this.peopleDawn();
  // caravans
  this.trader = this.day % this.traderEvery() === 0 ? JSON.parse(JSON.stringify(this.pick(TRADES))) : null;
  if (this.trader && this.has('stall')) for (const r in this.trader.get) this.trader.get[r] = Math.round(this.trader.get[r] * 1.4);
  if (this.trader) this.say('A trading caravan has arrived. Tap Trade to see the offer.', 'good');
};
P.roomForTree = function (i, j) {
  for (let y = j - 1; y <= j + 1; y++) for (let x = i - 1; x <= i + 1; x++) if (x >= 0 && y >= 0 && x < N && y < N) { const e = this.tile(x, y); if (e && e.kind === 'building') return false; }
  return true;
};
P.sapling = function (i, j) { return this.addNode('tree', i, j, 1, 1, { amount: 0, max: 12, sapling: 3 }); };
P.peopleDawn = function () {
  for (const u of this.units.slice()) {
    if (this.isChild(u)) {
      u.age += 2;
      if (u.age >= 16) { u.job = 'worker'; this.drop(u); this.say(u.name + ' is grown and joins the work.', 'good'); }
    } else u.age += .25;
    if (u.age > 70 && this.rand() < .04) { this.say(u.name + ' died of old age.', 'warn'); this.bury(u); this.drop(u); this.units.splice(this.units.indexOf(u), 1); u.gone = true; continue; }
    if (u.morale < 22 && this.units.length > 3 && !this.isChild(u) && this.rand() < .5) { this.say(u.name + ' lost heart and left the camp.', 'bad'); this.drop(u); this.units.splice(this.units.indexOf(u), 1); u.gone = true; }
  }
  // a child needs a settled couple, a spare bed and food
  if (this.day - this.born < 3 || this.units.length >= this.beds() || this.res.food < this.units.length * 4) return;
  for (const u of this.units) {
    const o = u.partner && this.byId(this.units, u.partner);
    if (!o || u.morale < 60 || o.morale < 60 || u.age > 45 || o.age > 55 || !FEMALE.has(u.name.split(' ')[0]) || this.rand() > .3) continue;
    const c = this.spawnUnit('child'); c.age = 4; c.home = u.home; c.x = u.x; c.z = u.z; this.born = this.day;
    this.say(u.name + ' and ' + o.name + ' have a child, ' + c.name + '.', 'good'); return;
  }
};
Object.assign(S, { SEASONS, SKILL_KINDS: ['build', 'gather', 'farm', 'craft', 'fight', 'heal'] });
}
if (typeof module !== 'undefined') module.exports = install; else install(root.Sim);
})(this);
