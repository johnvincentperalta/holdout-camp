/* Colony simulation. No DOM or graphics here, so it runs headless and can be ported to an engine. */
(function (root) {
'use strict';
const N = 40, CELL = 2, DAY = 180, NIGHT_AT = 0.64, SIEGE_EVERY = 5;
const RES = ['wood', 'stone', 'metal', 'parts', 'food', 'meals', 'water', 'fuel', 'meds'];
const JOBS = ['builder', 'gatherer', 'farmer', 'hunter', 'guard', 'soldier', 'engineer', 'medic', 'worker'];
const B = (name, cat, w, d, cost, work, hp, more) => Object.assign({ name, cat, w, d, cost, work, hp }, more);
const DEFS = {
  tent:      B('Tent', 'Shelter', 2, 2, { wood: 10 }, 6, 160, { solid: 1, beds: 3 }),
  cabin:     B('Cabin', 'Shelter', 3, 2, { wood: 30, stone: 10 }, 16, 300, { solid: 1, beds: 4, next: 'cabin2' }),
  cabin2:    B('Cabin II', 'Shelter', 3, 2, { wood: 30, stone: 25 }, 16, 450, { solid: 1, beds: 6, next: 'cabin3', hidden: 1 }),
  cabin3:    B('Cabin III', 'Shelter', 3, 2, { wood: 50, stone: 30, metal: 10 }, 22, 600, { solid: 1, beds: 8, hidden: 1 }),
  warehouse: B('Warehouse', 'Shelter', 4, 3, { wood: 45, stone: 20 }, 24, 400, { solid: 1, store: 200 }),
  wall:      B('Palisade', 'Defence', 1, 1, { wood: 4 }, 3, 180, { solid: 1, next: 'stonewall', wall: 1 }),
  stonewall: B('Stone wall', 'Defence', 1, 1, { stone: 8 }, 5, 450, { solid: 1, next: 'metalwall', wall: 1, tech: 'stonework' }),
  metalwall: B('Metal wall', 'Defence', 1, 1, { metal: 6 }, 6, 800, { solid: 1, wall: 1, tech: 'metalwork' }),
  gate:      B('Gate', 'Defence', 2, 1, { wood: 12 }, 6, 280, { gate: 1, wall: 1 }),
  spikes:    B('Spikes', 'Defence', 1, 1, { wood: 6 }, 3, 90, { trap: 1, line: 1, hurt: 14, wear: 5 }),
  tower:     B('Watchtower', 'Defence', 2, 2, { wood: 25 }, 12, 220, { solid: 1, range: 12, dmg: 14, next: 'tower2' }),
  tower2:    B('Tower II', 'Defence', 2, 2, { wood: 20, stone: 20 }, 12, 340, { solid: 1, range: 14, dmg: 20, next: 'tower3', hidden: 1, tech: 'stonework' }),
  tower3:    B('Tower III', 'Defence', 2, 2, { stone: 30, metal: 20 }, 16, 520, { solid: 1, range: 16, dmg: 28, hidden: 1, tech: 'metalwork' }),
  turret:    B('Auto turret', 'Defence', 1, 1, { metal: 25, parts: 8 }, 12, 160, { solid: 1, auto: 1, range: 12, dmg: 12, use: 3, tech: 'turrets' }),
  barricade: B('Sandbag wall', 'Defence', 1, 1, { wood: 2, stone: 4 }, 3, 260, { solid: 1, line: 1 }),
  wire:      B('Barbed wire', 'Defence', 1, 1, { metal: 3 }, 3, 120, { trap: 1, line: 1, slow: .35, hurt: 5, wear: 3, tech: 'metalwork' }),
  post:      B('Sandbag post', 'Defence', 1, 1, { wood: 8, stone: 6 }, 6, 260, { range: 9, dmg: 11, ground: 1 }),
  farm:      B('Farm plot', 'Production', 1, 1, { wood: 5 }, 4, 40, { farm: 1, line: 1, yield: 6, growth: .22 }),
  greenhouse:B('Greenhouse', 'Production', 2, 2, { wood: 20, metal: 8 }, 14, 120, { solid: 1, farm: 1, yield: 18, growth: .18, tech: 'greenhouse' }),
  well:      B('Well', 'Production', 1, 1, { wood: 6, stone: 12 }, 8, 160, { solid: 1 }),
  watertower:B('Water tower', 'Production', 2, 2, { wood: 30, metal: 10 }, 18, 220, { solid: 1, water: 24 }),
  sawmill:   B('Sawmill', 'Production', 2, 1, { wood: 25, stone: 10, metal: 5 }, 14, 180, { solid: 1 }),
  forge:     B('Forge', 'Production', 1, 1, { stone: 25, metal: 8 }, 14, 220, { solid: 1, tech: 'metalwork' }),
  kitchen:   B('Cook pot', 'Production', 1, 1, { wood: 10, stone: 6 }, 6, 80, { solid: 1 }),
  workshop:  B('Workshop', 'Production', 1, 1, { wood: 20, stone: 10 }, 10, 160, { solid: 1 }),
  lab:       B('Research desk', 'Production', 1, 1, { wood: 20 }, 8, 100, { solid: 1 }),
  medbay:    B('Medical tent', 'Production', 2, 2, { wood: 20, stone: 6 }, 12, 160, { solid: 1, tech: 'medicine' }),
  generator: B('Generator', 'Power', 1, 1, { metal: 15, parts: 3 }, 10, 140, { solid: 1, supply: 10, tech: 'electricity' }),
  solar:     B('Solar panel', 'Power', 2, 1, { metal: 10, parts: 5 }, 10, 90, { solid: 1, solar: 5, tech: 'solar' }),
  lamp:      B('Floodlight', 'Power', 1, 1, { metal: 4, parts: 1 }, 5, 70, { solid: 1, use: 1, tech: 'electricity' }),
  radio:     B('Radio mast', 'Power', 1, 1, { metal: 20, parts: 4 }, 14, 120, { solid: 1, tech: 'electricity' }),
  plant:     B('Plant tree', 'Production', 1, 1, { wood: 1 }, 0, 1, { plant: 1, line: 1 }),
  stores:    B('Stores', '', 1, 1, {}, 0, 300, { solid: 1, fixed: 1, hidden: 1 }),
  campfire:  B('Campfire', '', 1, 1, {}, 0, 50, { fixed: 1, hidden: 1 }),
};
const TECH = {
  stonework:  { name: 'Stonework', gives: 'Stone walls and Tower II', pts: 20, res: { stone: 20 } },
  electricity:{ name: 'Electricity', gives: 'Generator and floodlight', pts: 30, res: { metal: 15 } },
  medicine:   { name: 'Field medicine', gives: 'Medical tent', pts: 20, res: { wood: 20 } },
  greenhouse: { name: 'Greenhouses', gives: 'Year-round greenhouse', pts: 30, res: { metal: 8 } },
  irrigation: { name: 'Irrigation', gives: 'Crops grow 30% faster', pts: 25, res: { stone: 15 } },
  metalwork:  { name: 'Metalwork', gives: 'Metal walls and Tower III', pts: 45, res: { metal: 30 } },
  rifles:     { name: 'Better rifles', gives: 'Guards and soldiers hit 40% harder', pts: 35, res: { parts: 4 } },
  solar:      { name: 'Solar power', gives: 'Solar panel', pts: 40, res: { parts: 5 }, needs: 'electricity' },
  turrets:    { name: 'Auto turrets', gives: 'Powered turret', pts: 60, res: { parts: 8 }, needs: 'metalwork' },
  territory2: { name: 'Wider claim', gives: 'Build further from the stores', pts: 20, res: { wood: 30 } },
  territory3: { name: 'Whole valley', gives: 'Build anywhere', pts: 45, res: { stone: 40 }, needs: 'territory2' },
};
const ZOMBIES = {
  walker:  { hp: 40,  speed: 1.0,  dps: 6 },
  runner:  { hp: 28,  speed: 2.1,  dps: 5 },
  heavy:   { hp: 160, speed: 0.7,  dps: 14 },
  armored: { hp: 110, speed: 0.85, dps: 9 },
  spitter: { hp: 35,  speed: 0.9,  dps: 4, range: 7 },
  infected:{ hp: 80,  speed: 1.5,  dps: 12 },
};
const EXPEDITIONS = {
  town:   { name: 'Abandoned town', time: 50, risk: 14, loot: { food: 25, meds: 6, wood: 15 } },
  yard:   { name: 'Industrial yard', time: 70, risk: 26, loot: { metal: 35, fuel: 14, parts: 2 } },
  depot:  { name: 'Military depot', time: 95, risk: 48, loot: { parts: 9, metal: 25, fuel: 15, meds: 8 } },
};
const FEMALE = new Set(['Mara', 'Rosa', 'Nina', 'Ada', 'Lia', 'Vera', 'Iris', 'Dana', 'Joy', 'Tala']);
const NAMES = ['Mara', 'Jun', 'Elias', 'Rosa', 'Teo', 'Nina', 'Carlo', 'Ada', 'Ben', 'Lia', 'Marco', 'Vera', 'Sam', 'Iris', 'Noel', 'Dana', 'Rey', 'Kit', 'Joy', 'Paolo', 'Tala', 'Andres'];
const STRENGTH = { soldier: 1, guard: .8, hunter: .8 };

const center = (i, j, w = 1, d = 1) => ({ x: (i + w / 2) * CELL - N, z: (j + d / 2) * CELL - N });
/* Building positions are free: i and j may be any quarter of a tile. Occupancy and walking use this fine grid. */
const F = 4, M = N * F, FINE = CELL / F;
const clampFine = v => Math.max(0, Math.min(M - 1, v));
const fineOf = (x, z) => [clampFine(Math.floor((x + N) / FINE)), clampFine(Math.floor((z + N) / FINE))];
const fineAt = c => ({ x: (c % M + .5) * FINE - N, z: (((c / M) | 0) + .5) * FINE - N });
const snapQ = v => Math.round(v * F) / F;
const open_ = e => e.kind === 'building' ? !e.done || !DEFS[e.type].solid : !!(e.stump || e.sapling || e.soft);
const SMALL = { tree: 1, rock: 1, berry: 1, scrap: 1 };   // loose things stand anywhere in their tile and only block their middle
const jitter = (i, j, k) => { const h = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return h - Math.floor(h); };
const clampCell = v => Math.max(0, Math.min(N - 1, v));
const cellOf = (x, z) => [clampCell(Math.floor((x + N) / CELL)), clampCell(Math.floor((z + N) / CELL))];
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const fighter = u => u.job === 'guard' || u.job === 'soldier' || u.job === 'hunter';

const SEARCH = { run: 0, g: new Float32Array(M * M), from: new Int32Array(M * M), seen: new Int32Array(M * M), closed: new Int32Array(M * M) };

class Game {
  constructor(seed = 7, saved) {
    this.grid = new Array(M * M).fill(null);
    this.events = []; this.shots = [];
    if (saved) return this.restore(saved);
    this.seed = seed >>> 0 || 1; this.nextId = 1;
    this.buildings = []; this.nodes = []; this.units = []; this.zombies = []; this.deer = [];
    this.res = { wood: 60, stone: 30, metal: 10, parts: 0, food: 45, meals: 0, water: 35, fuel: 10, meds: 5 };
    this.time = DAY * .08; this.day = 1; this.night = false; this.toSpawn = 0; this.spawnTimer = 0; this.sides = [0];
    this.tech = {}; this.research = null; this.order = null; this.expedition = null; this.focus = 'auto';
    this.over = false; this.won = false; this.kills = 0; this.built = 0; this.lost = 0; this.history = [];
    this.power = { supply: 0, demand: 0, on: false };
    this.setup();
    this.initLife();
    this.record();
  }
  rand() { let t = (this.seed = (this.seed + 0x6D2B79F5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  say(text, tone) { this.events.push({ text, tone: tone || '' }); }

  /* ---------- world ---------- */
  addNode(type, i, j, w, d, more) {
    if (i < 0 || j < 0 || i + w > N || j + d > N) return null;
    for (let y = j; y < j + d; y++) for (let x = i; x < i + w; x++) if (this.tile(x, y)) return null;
    const n = Object.assign({ id: this.nextId++, kind: 'node', type, i, j, w, d, amount: 1, max: 1, regrow: 0, yaw: this.rand() * 6.28, variant: Math.floor(this.rand() * 4) }, center(i, j, w, d), more);
    if (SMALL[type] && w === 1 && d === 1) {
      const dx = Math.floor(jitter(i, j, 1) * 3) - 1, dz = Math.floor(jitter(i, j, 2) * 3) - 1;
      n.fp = [i * F + 1 + dx, j * F + 1 + dz, 2, 2];
      n.x += dx * FINE + (jitter(i, j, 3) - .5) * .5; n.z += dz * FINE + (jitter(i, j, 4) - .5) * .5;
    }
    this.nodes.push(n); for (const c of this.cells(n)) this.grid[c] = n;
    return n;
  }
  setup() {
    this.stores = this.add('stores', 19, 19, 0, true);
    this.add('campfire', 21, 20, 0, true);
    this.add('tent', 16, 17, 0, true);
    this.add('tent', 22, 16, 0, true);
    for (const i of [17, 18, 19]) this.add('farm', i, 22, 0, true);
    for (const [type, i, j] of [['house', 4, 5], ['factory', 32, 7], ['bunker', 29, 31]]) {
      const loot = { house: { wood: 40, meds: 10, fuel: 6 }, factory: { metal: 90, fuel: 30 }, bunker: { metal: 50, meds: 8, parts: 6 } }[type];
      this.addNode('ruin', i, j, 3, 3, { ruin: type, loot, amount: 1 });
    }
    for (const [i, j] of [[8, 8], [30, 10], [27, 33]]) this.addNode('nest', i, j, 2, 2, { hp: 260, maxHp: 260, spawn: 20 + this.rand() * 30 });
    const scatter = (type, count, amount, min, cx, cz, spread) => {
      for (let k = 0, tries = 0; k < count && tries < 6000; tries++) {
        const i = cx === undefined ? Math.floor(this.rand() * N) : Math.round(cx + (this.rand() - .5) * spread);
        const j = cz === undefined ? Math.floor(this.rand() * N) : Math.round(cz + (this.rand() - .5) * spread);
        if (Math.hypot(i - 19.5, j - 19.5) < min) continue;
        if (this.addNode(type, i, j, 1, 1, { amount, max: amount })) k++;
      }
    };
    scatter('water', 12, 0, 8, 27, 26, 4);
    scatter('scrap', 4, 14, 6, 13, 24, 8);
    scatter('scrap', 8, 14, 9);
    scatter('tree', 35, 12, 6, 10, 14, 12);
    scatter('tree', 35, 12, 6, 29, 13, 12);
    scatter('tree', 80, 12, 8);
    scatter('rock', 14, 16, 6, 11, 27, 9);
    scatter('rock', 20, 16, 8);
    scatter('berry', 22, 6, 6);
    for (let k = 0; k < 5; k++) this.spawnDeer();
    for (const job of ['builder', 'builder', 'gatherer', 'farmer', 'guard', 'worker']) this.spawnUnit(job);
  }
  /* pull a new position flush against whatever is nearly touching, so walls close without fiddling */
  snap(type, i, j, rot, ignore) {
    const def = DEFS[type], w = rot % 2 ? def.d : def.w, d = rot % 2 ? def.w : def.d, near = .3;
    let bi = snapQ(i), bj = snapQ(j), di = near + 1e-6, dj = near + 1e-6;
    for (const b of this.buildings) {
      if (b === ignore || Math.abs(b.i - i) > w + b.w + 1 || Math.abs(b.j - j) > d + b.d + 1) continue;
      const beside = j < b.j + b.d + near && j + d > b.j - near, inLine = i < b.i + b.w + near && i + w > b.i - near;
      if (beside) for (const v of [b.i - w, b.i + b.w, ...(b.type === type ? [b.i] : [])]) if (Math.abs(v - i) < di) { di = Math.abs(v - i); bi = v; }
      if (inLine) for (const v of [b.j - d, b.j + b.d, ...(b.type === type ? [b.j] : [])]) if (Math.abs(v - j) < dj) { dj = Math.abs(v - j); bj = v; }
    }
    return [bi, bj];
  }
  add(type, i, j, rot, done) {
    i = snapQ(i); j = snapQ(j);
    const def = DEFS[type], w = rot % 2 ? def.d : def.w, d = rot % 2 ? def.w : def.d;
    const b = { id: this.nextId++, kind: 'building', type, i, j, w, d, rot, done: !!done, hp: def.hp, progress: 0, delivered: {}, incoming: {}, priority: false, upgrading: null, stage: 0, grow: 0, tank: 0, broken: false, cool: 0, soil: 1, fire: 0, ...center(i, j, w, d) };
    this.buildings.push(b);
    for (const c of this.cells(b)) this.grid[c] = b;
    return b;
  }
  /* the fine-grid rectangle [i, j, width, depth] that a thing covers */
  rect(e) { return e.fp || [Math.round(e.i * F), Math.round(e.j * F), e.w * F, e.d * F]; }
  cells(e) { const [a, b, w, d] = this.rect(e), out = []; for (let j = Math.max(0, b); j < Math.min(M, b + d); j++) for (let i = Math.max(0, a); i < Math.min(M, a + w); i++) out.push(j * M + i); return out; }
  /* whatever stands anywhere in the 2 m tile (i, j), or at a point on the ground */
  tile(i, j) { for (let y = j * F; y < (j + 1) * F; y++) for (let x = i * F; x < (i + 1) * F; x++) { const e = this.grid[y * M + x]; if (e) return e; } return null; }
  at(x, z) { const [i, j] = fineOf(x, z); return this.grid[j * M + i]; }
  claim() { return this.tech.territory3 ? 20 : this.tech.territory2 ? 14 : 10; }
  locked(type) { const t = DEFS[type].tech; return t && !this.tech[t] ? t : null; }
  placeError(type, i, j, rot, ignore) {
    const def = DEFS[type], w = rot % 2 ? def.d : def.w, d = rot % 2 ? def.w : def.d, r = this.claim();
    if (i < 20 - r || j < 20 - r || i + w > 20 + r || j + d > 20 + r) return 'That is outside your claim. Research a wider claim to build there.';
    for (const c of this.cells({ i, j, w, d })) { const e = this.grid[c]; if (e && e !== ignore && !(e.stump || e.sapling || e.soft)) return 'That spot is taken. Move the outline to open ground.'; }
    return null;
  }
  canPlace(type, i, j, rot, ignore) { return !this.placeError(type, i, j, rot, ignore); }
  place(type, i, j, rot) {
    if (this.over || !DEFS[type] || DEFS[type].hidden || this.locked(type) || !this.canPlace(type, i, j, rot)) return null;
    if (DEFS[type].plant) { const a = Math.floor(i), b = Math.floor(j); return this.tile(a, b) || !this.pay(DEFS[type].cost) ? null : this.sapling(a, b); }
    this.clearLot(type, i, j, rot);
    return this.add(type, i, j, rot, false);
  }
  clearLot(type, i, j, rot) {
    const def = DEFS[type];
    for (const c of this.cells({ i, j, w: rot % 2 ? def.d : def.w, d: rot % 2 ? def.w : def.d })) { const e = this.grid[c]; if (e && e.kind === 'node' && (e.stump || e.sapling || e.soft)) this.remove(e); }
  }
  /* Reposition. A finished building keeps its materials but has to be half rebuilt. */
  move(b, i, j, rot) {
    if (b.gone || DEFS[b.type].fixed || !this.canPlace(b.type, i, j, rot, b)) return false;
    if (b.upgrading) this.cancelUpgrade(b);
    for (const c of this.cells(b)) if (this.grid[c] === b) this.grid[c] = null;
    this.clearLot(b.type, i, j, rot);
    const def = DEFS[b.type], w = rot % 2 ? def.d : def.w, d = rot % 2 ? def.w : def.d;
    Object.assign(b, { i, j, w, d, rot }, center(i, j, w, d));
    for (const c of this.cells(b)) this.grid[c] = b;
    if (b.done) { b.done = false; b.delivered = Object.assign({}, def.cost); b.progress = def.work * .5; b.stage = 0; }
    this.units.forEach(u => { if (u.task && (u.task.target === b || u.task.site === b)) this.drop(u); u.path = null; });
    return true;
  }
  remove(e) {
    const list = e.kind === 'node' ? this.nodes : this.buildings;
    if (e.gone) return;
    list.splice(list.indexOf(e), 1);
    for (const c of this.cells(e)) if (this.grid[c] === e) this.grid[c] = null;
    e.gone = true;
  }
  /* What demolishing or cancelling would hand back. */
  refundOf(b) {
    const out = {}, def = DEFS[b.type], back = b.done ? def.cost : b.delivered;
    for (const r in back) { const n = Math.floor(back[r] * (b.done ? .5 : 1)); if (n) out[r] = n; }
    if (b.upgrading) for (const r in b.delivered) out[r] = (out[r] || 0) + b.delivered[r];
    return out;
  }
  /* Total materials for n new pieces, and what the stores are short of. */
  quote(type, n) {
    const cost = {}, short = {};
    for (const r in DEFS[type].cost) { cost[r] = DEFS[type].cost[r] * n; if (cost[r] > this.res[r]) short[r] = cost[r] - this.res[r]; }
    return { cost, short };
  }
  upgradable(type) { return this.buildings.filter(b => b.type === type && b.done && !b.upgrading); }
  upgradeAll(type) { return this.upgradable(type).filter(b => this.upgrade(b)).length; }
  demolish(b) {
    if (b.gone || DEFS[b.type].fixed) return;
    const back = this.refundOf(b);
    for (const r in back) this.gain(r, back[r]);
    this.remove(b);
  }
  upgrade(b) {
    const next = DEFS[b.type].next;
    if (!next || !b.done || b.upgrading || this.locked(next)) return false;
    b.upgrading = next; b.progress = 0; b.delivered = {}; b.incoming = {};
    return true;
  }
  cancelUpgrade(b) {
    if (!b.upgrading) return;
    for (const r in b.delivered) this.gain(r, b.delivered[r]);
    b.upgrading = null; b.delivered = {}; b.incoming = {}; b.progress = 0;
  }
  plan(b) { return DEFS[b.upgrading || b.type]; }
  isSite(b) { return !b.done || !!b.upgrading; }
  has(type) { return this.buildings.find(b => b.done && b.type === type); }
  cap() { return 150 + this.buildings.reduce((s, b) => s + (b.done && DEFS[b.type].store || 0), 0); }
  beds() { return this.buildings.reduce((s, b) => s + (b.done && DEFS[b.type].beds || 0), 0); }
  gain(r, n) { this.res[r] = Math.min(this.cap(), this.res[r] + n); }
  pay(cost) { if (Object.keys(cost).some(r => this.res[r] < cost[r])) return false; for (const r in cost) this.res[r] -= cost[r]; return true; }

  startResearch(id) {
    const t = TECH[id];
    if (!t || this.tech[id] || this.research || (t.needs && !this.tech[t.needs]) || !this.pay(t.res)) return false;
    this.research = { id, pts: 0 }; return true;
  }
  advanceResearch(n) {
    const r = this.research; if (!r) return;
    if ((r.pts += n) >= TECH[r.id].pts) { this.tech[r.id] = true; this.say(TECH[r.id].name + ' researched.', 'good'); this.research = null; }
  }

  spawnUnit(job) {
    const p = { x: this.stores.x + 2 + this.rand() * 2, z: this.stores.z + 3 + this.rand() };
    const id = this.nextId++;
    const free = NAMES.filter(n => !this.units.concat(this.expedition ? this.expedition.team : []).some(o => o.name === n));
    const name = free.length ? free[Math.floor(this.rand() * free.length)] : 'Survivor ' + id;
    const u = { id, kind: 'unit', name, job, x: p.x, z: p.z, yaw: 0, hp: 100, hunger: 70 + this.rand() * 25, thirst: 70 + this.rand() * 25, energy: 80 + this.rand() * 20, carry: null, task: null, path: null, anim: 'idle', cool: 0, shot: 0, tower: null };
    this.units.push(u); this.lifeUnit(u); return u;
  }
  setJob(u, job) { if (!JOBS.includes(job) || u.job === job || u.job === 'child') return; this.drop(u); u.job = job; }
  /* +1 moves someone into a job from the most crowded other job; -1 sends one to gathering. */
  shift(job, delta) {
    const count = j => this.units.filter(u => u.job === j).length;
    if (delta > 0) {
      const from = JOBS.filter(j => j !== job && count(j) > 0).sort((a, b) => count(b) - count(a))[0];
      if (from) this.setJob(this.units.find(u => u.job === from), job);
    } else {
      const u = this.units.find(u => u.job === job);
      if (u) this.setJob(u, job === 'gatherer' ? 'worker' : 'gatherer');
    }
  }
  spawnDeer() {
    for (let k = 0; k < 50; k++) {
      const i = Math.floor(this.rand() * N), j = Math.floor(this.rand() * N);
      if (this.tile(i, j) || Math.hypot(i - 19.5, j - 19.5) < 11) continue;
      const p = center(i, j);
      this.deer.push({ id: this.nextId++, kind: 'deer', x: p.x, z: p.z, yaw: 0, hp: 20, to: null, wait: this.rand() * 4 });
      return;
    }
  }

  /* ---------- movement ---------- */
  passable(c) {
    const g = this.grid, e = g[c]; if (e) return open_(e);
    // a slit narrower than a body, with something solid on both sides, is closed
    const l = g[c - 1], r = g[c + 1], u = g[c - M], d = g[c + M];
    return !(l && r && !open_(l) && !open_(r) || u && d && !open_(u) && !open_(d));
  }
  freeAt(x, z) { if (Math.abs(x) >= N || Math.abs(z) >= N) return false; const [i, j] = fineOf(x, z); return this.passable(j * M + i); }
  /* Can a body of this radius walk the straight segment from a to b? */
  clear(ax, az, bx, bz, r = .42) {
    const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz), steps = Math.ceil(d / .25);
    const ox = d ? -dz / d * r : 0, oz = d ? dx / d * r : 0;
    for (let k = 1; k <= steps; k++) {
      const x = ax + dx * k / steps, z = az + dz * k / steps;
      if (!this.freeAt(x + ox, z + oz) || !this.freeAt(x - ox, z - oz)) return false;
    }
    return true;
  }
  /* A wall, rock or building between two bodies stops a blow. */
  reach(a, b) { const dx = b.x - a.x, dz = b.z - a.z; for (let k = 1; k < 4; k++) if (!this.freeAt(a.x + dx * k / 4, a.z + dz * k / 4)) return false; return true; }
  separate(dt) {
    const bodies = this.units.filter(u => !u.tower && !u.inside && u.anim !== 'sleep' && u.hp > 0).concat(this.zombies);
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j]; let dx = b.x - a.x, dz = b.z - a.z;
        const min = (a.type === 'heavy' ? .5 : .34) + (b.type === 'heavy' ? .5 : .34);
        let d2 = dx * dx + dz * dz; if (d2 >= min * min) continue;
        if (d2 < 1e-6) { dx = ((a.id % 5) - 2) * .01 + .005; dz = ((b.id % 7) - 3) * .01; d2 = dx * dx + dz * dz; }
        const d = Math.sqrt(d2), push = Math.min((min - d) / 2, 1.6 * dt), px = dx / d * push, pz = dz / d * push;
        if (this.freeAt(a.x - px, a.z - pz)) { a.x -= px; a.z -= pz; }
        if (this.freeAt(b.x + px, b.z + pz)) { b.x += px; b.z += pz; }
      }
    }
  }
  /* A* over the fine grid with a binary heap. goal(i,j) ends the search; cost(cell) is extra cost or -1 for blocked. */
  astar(si, sj, goal, h, cost) {
    const S = SEARCH, run = ++S.run, g = S.g, from = S.from, seen = S.seen, closed = S.closed;
    const start = sj * M + si, heap = [[h(si, sj), start]]; g[start] = 0; seen[start] = run;
    const push = it => { let k = heap.push(it) - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= it[0]) break; heap[k] = heap[p]; k = p; } heap[k] = it; };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= last[0]) break; heap[k] = heap[c]; k = c; } heap[k] = last; } return top; };
    while (heap.length) {
      const cur = pop()[1];
      if (closed[cur] === run) continue; closed[cur] = run;
      const ci = cur % M, cj = (cur / M) | 0;
      if (goal(ci, cj)) { const path = []; for (let c = cur; c !== start; c = from[c]) path.push(c); return path.reverse(); }
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= M || j >= M) continue;
        const c = j * M + i; if (closed[c] === run) continue;
        const extra = cost(c); if (extra < 0) continue;
        if (di && dj && (cost(cj * M + i) !== 0 || cost(j * M + ci) !== 0)) continue;
        const ng = g[cur] + (di && dj ? 1.414 : 1) + extra;
        if (seen[c] !== run || ng < g[c]) { seen[c] = run; g[c] = ng; from[c] = cur; push([ng + h(i, j) * 1.15, c]); }
      }
    }
    return null;
  }
  step_(u, tx, tz, speed, dt) {
    const dx = tx - u.x, dz = tz - u.z, d = Math.hypot(dx, dz), s = speed * dt;
    if (d > 1e-4) u.yaw = Math.atan2(dx, dz);
    const nx = d <= s ? tx : u.x + dx / d * s, nz = d <= s ? tz : u.z + dz / d * s;
    // slide along an obstacle instead of walking into it (unless already inside one)
    if (this.freeAt(nx, nz) || !this.freeAt(u.x, u.z)) { u.x = nx; u.z = nz; return d <= s; }
    if (this.freeAt(nx, u.z)) u.x = nx; else if (this.freeAt(u.x, nz)) u.z = nz;
    return false;
  }
  /* Drop waypoints that a straight walk can skip. */
  shortcut(u, path) { while (path.length > 1) { const p = fineAt(path[1]); if (!this.clear(u.x, u.z, p.x, p.z)) break; path.shift(); } }
  /* Walk next to a target (a thing, or a spot from cellTarget). Returns 'there', 'moving' or 'blocked'. */
  goTo(u, t, dt, speed = 2.6) {
    const [ci, cj] = fineOf(u.x, u.z), [a, b, w, d] = this.rect(t), R = 2;
    const near = (i, j) => i >= a - R && i < a + w + R && j >= b - R && j < b + d + R && this.passable(j * M + i);
    if (near(ci, cj)) { u.path = null; return 'there'; }
    if (!u.path || u.pathFor !== t.id || (u.path.length && !this.passable(u.path[0]) && this.freeAt(u.x, u.z))) {
      const tx = a + w / 2, tj = b + d / 2;
      // someone who finds a finished building around them may walk out of it
      const inside = this.passable(cj * M + ci) ? null : this.grid[cj * M + ci];
      u.path = this.astar(ci, cj, near, (i, j) => Math.max(0, Math.hypot(i + .5 - tx, j + .5 - tj) - (w + d) / 2 - R), c => this.passable(c) || inside && this.grid[c] === inside ? 0 : -1);
      u.pathFor = t.id;
      if (!u.path) return 'blocked';
    }
    u.anim = 'walk';
    const here = cj * M + ci;
    if (u.kind === 'unit' && !this.grid[here]) this.paths[here] = Math.min(12, (this.paths[here] || 0) + dt);
    if (this.paths[here] > 2) speed *= 1.2;
    if (this.weather === 'snow') speed *= .85;
    this.shortcut(u, u.path);
    const c = u.path[0];
    if (c === undefined) { u.path = null; return 'moving'; }
    const p = fineAt(c);
    // a unit that has not got anywhere for a while plans again
    if (!u.mark || this.time - u.mark.t > 1.5) { if (u.mark && u.mark.id === t.id && Math.hypot(u.x - u.mark.x, u.z - u.mark.z) < .4) u.path = null; u.mark = { t: this.time, x: u.x, z: u.z, id: t.id }; if (!u.path) return 'moving'; }
    if (this.step_(u, p.x, p.z, speed, dt)) u.path.shift();
    return 'moving';
  }
  cellTarget(x, z) { const [i, j] = fineOf(x, z); return { id: 'c' + (j * M + i), x, z, fp: [i, j, 1, 1] }; }

  /* ---------- choosing work ---------- */
  drop(u) {
    const t = u.task;
    if (t && t.type === 'haul' && t.site && !t.site.gone) t.site.incoming[t.res] = Math.max(0, (t.site.incoming[t.res] || 0) - t.n);
    u.task = null; u.path = null; u.tower = null; u.inside = false;
  }
  fail(u, target, why) {
    if (target) target.avoid = this.time + 25;
    this.drop(u); u.cool = 1.5;
    if (why && this.time - (this.warned || -99) > 25) { this.warned = this.time; this.say(why, 'warn'); }
  }
  nearest(list, from, ok) { let best = null, bd = 1e18; for (const e of list) { const dx = e.x - from.x, dz = e.z - from.z, d = dx * dx + dz * dz; if (d < bd && ok(e)) { bd = d; best = e; } } return best; }
  claimed(u, target) { return this.units.some(o => o !== u && o.task && o.task.target === target); }
  workers(type, target) { return this.units.filter(o => o.task && o.task.type === type && (!target || o.task.target === target)).length; }
  station(u, type, ok) { return this.nearest(this.buildings, u, b => b.done && b.type === type && !this.claimed(u, b) && !(b.avoid > this.time) && (!ok || ok(b))); }
  need(site, r) { return (this.plan(site).cost[r] || 0) - (site.delivered[r] || 0) - (site.incoming[r] || 0); }
  ready(site) { const c = this.plan(site).cost; return Object.keys(c).every(r => (site.delivered[r] || 0) >= c[r]); }
  open(e) { const [a, b, w, d] = this.rect(e); for (let j = b - 2; j < b + d + 2; j++) for (let i = a - 2; i < a + w + 2; i++) if ((i < a || i >= a + w || j < b || j >= b + d) && i >= 0 && j >= 0 && i < M && j < M && this.passable(j * M + i)) return true; return false; }

  gatherTask(u, want) {
    const ok = n => !(n.avoid > this.time) && (
      want === 'wood' ? n.type === 'tree' && n.amount > 0 || n.type === 'ruin' && n.loot.wood > 0 :
      want === 'stone' ? n.type === 'rock' && n.amount > 0 :
      want === 'food' ? n.type === 'berry' && n.amount > 0 :
      want === 'metal' ? n.type === 'scrap' && n.amount > 0 || n.type === 'ruin' && n.loot.metal > 0 :
      n.type === 'ruin' && n.loot[want] > 0) && (n.type === 'ruin' || !this.claimed(u, n)) && !this.guarded(n) && this.open(n);
    const node = this.nearest(this.nodes, u, ok);
    return node ? { type: 'gather', target: node, res: want, timer: 0 } : null;
  }
  guarded(n) { return n.type !== 'nest' && this.nodes.some(o => o.type === 'nest' && dist(o, n) < 9); }
  wanted() {
    const cap = this.cap(), need = { wood: 0, stone: 0, metal: 0 };
    for (const b of this.buildings) if (this.isSite(b)) for (const r in need) need[r] += Math.max(0, this.need(b, r));
    if (this.season() === 'Autumn' || this.cold()) need.wood += this.units.length * 4; // firewood
    if (this.focus !== 'auto' && this.res[this.focus] < cap) return [this.focus, 'wood', 'stone'];
    const score = [['wood', this.res.wood - need.wood], ['stone', (this.res.stone - need.stone) * 1.5], ['metal', (this.res.metal - need.metal) * 2.2], ['fuel', this.res.fuel * 5], ['meds', this.res.meds * 8]];
    return score.filter(([r]) => this.res[r] < cap).sort((a, b) => a[1] - b[1]).map(a => a[0]);
  }
  gatherAny(u) { for (const r of this.wanted()) { const g = this.gatherTask(u, r); if (g) return g; } return null; }

  choose(u) {
    if (u.carry) return { type: 'deliver' };
    if (this.isChild(u)) return this.childPlay(u);
    const urgent = this.urgentChore(u); if (urgent) return urgent;
    const cap = this.cap(), pop = this.units.length;
    if (u.job === 'builder') {
      const sites = this.buildings.filter(b => this.isSite(b) && !(b.avoid > this.time))
        .sort((a, b) => (b.priority - a.priority) || (dist(a, u) - dist(b, u)));
      for (const s of sites) {
        if (this.ready(s)) { if (this.workers('build', s) < 2) return { type: 'build', target: s }; continue; }
        for (const r in this.plan(s).cost) {
          const n = Math.min(10, this.need(s, r), this.res[r]);
          if (n > 0) { s.incoming[r] = (s.incoming[r] || 0) + n; return { type: 'haul', site: s, res: r, n, phase: 0 }; }
        }
      }
      for (const s of sites) for (const r in this.plan(s).cost) if (r !== 'parts' && this.need(s, r) > 0) { const g = this.gatherTask(u, r); if (g) return g; }
      const damaged = b => b.done && b.hp < DEFS[b.type].hp * (b.priority ? 1 : .95) && !(b.avoid > this.time) && !this.claimed(u, b);
      const hurt = this.nearest(this.buildings, u, b => b.priority && damaged(b)) || this.nearest(this.buildings, u, damaged);
      if (hurt && this.res.wood > 0) return { type: 'repair', target: hurt, spent: 0 };
    }
    if (u.job === 'farmer') {
      const plot = this.nearest(this.buildings, u, b => b.done && DEFS[b.type].farm && (b.stage === 0 || b.stage === 3 && this.res.food < cap) && !this.claimed(u, b) && !(b.avoid > this.time));
      if (plot) return { type: 'farm', target: plot, timer: 0 };
      if (this.res.food < cap) { const g = this.gatherTask(u, 'food'); if (g) return g; }
    }
    if (u.job === 'hunter') {
      const prey = this.nearest(this.deer, u, d => !this.claimed(u, d) && !(d.avoid > this.time));
      if (prey && this.res.food < cap) return { type: 'hunt', target: prey };
      const g = this.gatherTask(u, 'food'); if (g) return g;
    }
    if (u.job === 'guard') {
      const t = this.nearest(this.buildings, u, b => b.done && DEFS[b.type].range && !DEFS[b.type].auto && !this.units.some(o => o !== u && o.task && o.task.type === 'man' && o.task.target === b) && !(b.avoid > this.time));
      if (t) return { type: 'man', target: t };
      return this.patrol(6, 6);
    }
    if (u.job === 'soldier') {
      if (this.order && !this.order.gone && !this.night && u.hp > 45) return { type: 'assault', target: this.order };
      return this.patrol(10, 7);
    }
    if (u.job === 'medic') {
      const hurt = this.nearest(this.units, u, o => o !== u && (o.hp < 80 || o.sick > 0 || o.bleed > 0) && !this.claimed(u, o));
      if (hurt) return { type: 'treat', target: hurt, spent: 0 };
      const bay = this.station(u, 'medbay');
      if (bay && this.res.meds < 20 && this.res.food > 10) return { type: 'craft', target: bay, make: 'meds', timer: 0 };
    }
    if (u.job === 'engineer') {
      const fix = this.nearest(this.buildings, u, b => b.done && b.type === 'generator' && (b.broken || b.tank < 4 && this.res.fuel > 0) && !this.claimed(u, b));
      if (fix) return { type: 'service', target: fix, timer: 0 };
      const shop = this.station(u, 'forge') || this.station(u, 'workshop');
      if (shop && this.res.parts < 20 && this.res.metal >= 2 && this.res.wood >= 1) return { type: 'craft', target: shop, make: 'parts', timer: 0 };
      const lab = this.research && this.station(u, 'lab');
      if (lab) return { type: 'study', target: lab };
    }
    if (u.job === 'worker' || u.job === 'engineer' || u.job === 'medic') {
      if (this.res.water < Math.min(cap, pop * 5) && !this.units.some(o => o !== u && o.task && o.task.type === 'draw')) {
        const src = this.waterSource(u); if (src) return { type: 'draw', target: src, timer: 0 };
      }
      const pot = this.station(u, 'kitchen');
      if (pot && this.res.meals < pop * 3 && this.res.food >= 6 && this.res.water >= 2) return { type: 'craft', target: pot, make: 'meals', timer: 0 };
      const lab = this.research && this.station(u, 'lab');
      if (lab && !this.workers('study')) return { type: 'study', target: lab };
    }
    if (u.job === 'worker') {
      const site = this.nearest(this.buildings, u, b => this.isSite(b) && this.ready(b) && !(b.avoid > this.time) && this.workers('build', b) < 2);
      if (site) return { type: 'build', target: site };
    }
    return this.chore(u) || this.gatherAny(u);
  }
  waterSource(u) { return this.station(u, 'watertower') || this.station(u, 'well') || this.nearest(this.nodes, u, n => n.type === 'water' && !(n.avoid > this.time) && this.open(n)); }
  patrol(r0, spread) {
    const a = this.rand() * 6.283, r = r0 + this.rand() * spread;
    return { type: 'patrol', target: this.cellTarget(this.stores.x + Math.cos(a) * r, this.stores.z + Math.sin(a) * r), timer: 2 + this.rand() * 3 };
  }

  /* ---------- doing work ---------- */
  runTask(u, dt) {
    const t = u.task, pace = this.rate(u);
    const go = target => {
      const s = this.goTo(u, target, dt);
      if (s === 'blocked') this.fail(u, target, u.name + " can't find a way through. Check that your walls have a gate.");
      return s === 'there';
    };
    const face = e => { u.yaw = Math.atan2(e.x - u.x, e.z - u.z); };
    const work = e => { face(e); u.anim = 'work'; t.timer += dt * pace; this.practise(u, dt); };
    const carry = (res, n) => { u.carry = u.carry && u.carry.res === res ? u.carry : { res, n: 0 }; u.carry.n += n; };
    switch (t.type) {
      case 'deliver':
        if (!u.carry) return this.drop(u);
        if (go(this.stores)) { this.gain(u.carry.res, u.carry.res === 'wood' && this.has('sawmill') ? Math.ceil(u.carry.n * 1.5) : u.carry.n); u.carry = null; this.drop(u); }
        return;
      case 'gather': {
        const n = t.target, ruin = n.type === 'ruin';
        if (n.gone || (ruin ? !(n.loot[t.res] > 0) : n.amount <= 0)) return this.drop(u);
        if (!go(n)) return;
        work(n);
        if (t.timer >= (ruin ? 1.1 : .65)) {
          t.timer = 0;
          if (ruin) n.loot[t.res]--; else n.amount--;
          carry(t.res, 1);
          if (n.type === 'tree' || n.type === 'rock' || n.type === 'scrap') this.noise += 1.2;
          const empty = ruin ? !(n.loot[t.res] > 0) : n.amount <= 0;
          if (empty) {
            if (n.type === 'tree') n.stump = 1;
            else if (n.type === 'berry') n.regrow = DAY * .7;
            else if (!ruin || Object.values(n.loot).every(v => !(v > 0))) this.remove(n);
          }
          if (u.carry.n >= this.carryMax(u) || empty) this.drop(u);
        }
        return;
      }
      case 'haul': {
        const s = t.site;
        if (s.gone || !this.isSite(s)) { if (u.carry) u.task = { type: 'deliver' }; else this.drop(u); return; }
        if (t.phase === 0) {
          if (!go(this.stores)) return;
          const n = Math.min(t.n, this.res[t.res]);
          s.incoming[t.res] -= t.n - n; t.n = n;
          if (!n) return this.drop(u);
          this.res[t.res] -= n; u.carry = { res: t.res, n }; t.phase = 1; u.path = null;
        } else if (go(s)) {
          s.delivered[t.res] = (s.delivered[t.res] || 0) + u.carry.n; u.carry = null; this.drop(u);
        }
        return;
      }
      case 'build': {
        const s = t.target;
        if (s.gone || !this.isSite(s)) return this.drop(u);
        if (!go(s)) return;
        face(s); u.anim = 'work'; s.progress += dt * pace; this.practise(u, dt);
        if (s.progress >= this.plan(s).work) this.finish(s);
        return;
      }
      case 'repair': {
        const b = t.target;
        if (b.gone || b.hp >= DEFS[b.type].hp || this.res.wood <= 0) return this.drop(u);
        if (!go(b)) return;
        face(b); u.anim = 'work';
        const add = Math.min(18 * dt * pace, DEFS[b.type].hp - b.hp); b.hp += add; t.spent += add; this.practise(u, dt);
        if (t.spent >= 40) { t.spent -= 40; this.res.wood--; }
        return;
      }
      case 'farm': {
        const p = t.target;
        if (p.gone || (p.stage !== 0 && p.stage !== 3)) return this.drop(u);
        if (!go(p)) return;
        work(p);
        if (t.timer >= 3) {
          if (p.stage === 3) {
            const wet = !DEFS[p.type].solid && this.nodes.some(n => n.type === 'water' && dist(n, p) < 9);
            carry('food', Math.round(DEFS[p.type].yield * p.soil * this.cropYield(p) * (wet ? 1.3 : 1))); p.stage = 0; p.soil = Math.max(.6, p.soil - .04);
          } else p.stage = 1;
          p.grow = 0; this.drop(u);
        }
        return;
      }
      case 'hunt': {
        const d = t.target;
        if (d.gone) return this.drop(u);
        if (dist(u, d) > 9) { if (this.goTo(u, this.cellTarget(d.x, d.z), dt) === 'blocked') this.fail(u, d); return; }
        face(d); u.anim = 'aim'; u.shot -= dt;
        if (u.shot <= 0) {
          u.shot = 1.4; d.hp -= 10; this.shots.push({ a: { x: u.x, y: 1.4, z: u.z }, b: { x: d.x, y: 1, z: d.z }, t: .12 });
          this.noise += 2; if (d.hp <= 0) { d.gone = true; this.deer.splice(this.deer.indexOf(d), 1); carry('food', d.sp === 'rabbit' ? 4 : 14); this.drop(u); }
        }
        return;
      }
      case 'draw':
        if (t.target.gone) return this.drop(u);
        if (!go(t.target)) return;
        work(t.target);
        if (t.timer >= 3) { const n = t.target.kind === 'node' ? 6 : DEFS[t.target.type].water || 12; carry('water', this.weather === 'drought' ? Math.ceil(n / 2) : n); this.drop(u); }
        return;
      case 'craft': {
        const b = t.target, recipe = { parts: [{ metal: 2, wood: 1 }, 1, 4], meals: [{ food: 4, water: 1, wood: 1 }, 4, 5], meds: [{ food: 5 }, 2, 6] }[t.make];
        if (b.gone || !b.done) return this.drop(u);
        if (!go(b)) return;
        work(b);
        if (t.timer >= recipe[2]) { if (this.pay(recipe[0])) this.gain(t.make, recipe[1] * (b.type === 'forge' ? 2 : 1)); this.drop(u); }
        return;
      }
      case 'study': {
        const b = t.target;
        if (b.gone || !b.done || !this.research) return this.drop(u);
        if (!go(b)) return;
        face(b); u.anim = 'work'; this.advanceResearch(dt * pace * (u.job === 'engineer' ? .8 : .5)); this.practise(u, dt);
        return;
      }
      case 'service': {
        const g = t.target;
        if (g.gone) return this.drop(u);
        if (!go(g)) return;
        work(g);
        if (t.timer >= 4) {
          g.broken = false;
          const n = Math.min(this.res.fuel, 12 - Math.floor(g.tank)); if (n > 0) { this.res.fuel -= n; g.tank += n; }
          this.drop(u);
        }
        return;
      }
      case 'treat': {
        const p = t.target;
        if (p.gone || p.hp >= 98 && !(p.sick > 0) && !(p.bleed > 0)) return this.drop(u);
        const bed = this.has('medbay');
        if (dist(u, p) > 1.8) { if (this.goTo(u, this.cellTarget(p.x, p.z), dt) === 'there') this.step_(u, p.x, p.z, 2.6, dt), u.anim = 'walk'; return; }
        face(p); u.anim = 'work';
        const heal = (this.res.meds > 0 ? 9 : 2) * (bed && dist(bed, p) < 8 ? 1.5 : 1) * this.healRate(u) * dt;
        p.hp = Math.min(100, p.hp + heal); t.spent += heal; this.practise(u, dt);
        if (p.bleed > 0) p.bleed = 0;
        if (p.sick > 0 && this.res.meds > 0) { p.sick = Math.max(0, p.sick - 25 * dt); if (!p.sick) this.res.meds--; }
        if (t.spent >= 40 && this.res.meds > 0) { t.spent = 0; this.res.meds--; }
        return;
      }
      case 'assault': {
        const n = t.target;
        if (n.gone || this.order !== n || this.night || u.hp <= 35) return this.drop(u);
        if (dist(u, n) > 8) { if (this.goTo(u, n, dt, 2.8) === 'blocked') this.fail(u, n, 'Soldiers cannot reach the nest.'); return; }
        face(n); u.anim = 'aim'; u.shot -= dt;
        if (u.shot <= 0) {
          u.shot = 1; this.damageNest(n, 9 * this.power_(u));
          this.shots.push({ a: { x: u.x, y: 1.4, z: u.z }, b: { x: n.x, y: .8, z: n.z }, t: .12 });
        }
        return;
      }
      case 'man': {
        const b = t.target;
        if (b.gone || !b.done) return this.drop(u);
        if (u.tower === b) { u.anim = 'idle'; return; }
        if (go(b)) { u.tower = b; u.x = b.x; u.z = b.z; }
        return;
      }
      case 'patrol':
        if (go(t.target)) { u.anim = 'idle'; t.timer -= dt; if (t.timer <= 0) this.drop(u); }
        return;
      case 'eat':
        if (go(this.stores)) {
          u.anim = 'work'; t.timer += dt;
          if (t.timer > 1.5) {
            const use = this.rationing && this.rand() < .5 ? 0 : 1, part = this.rationing ? .7 : 1;
            if (u.hunger < 55) { if (this.res.meals > 0) { this.res.meals -= use; u.hunger = Math.min(100, u.hunger + 65 * part); } else if (this.res.food > 0) { this.res.food -= use; u.hunger = Math.min(100, u.hunger + 42 * part); } }
            if (u.thirst < 60 && this.res.water > 0) { this.res.water--; u.thirst = Math.min(100, u.thirst + 65); }
            this.drop(u);
          }
        }
        return;
      case 'sip':
        if (go(t.target)) { work(t.target); if (t.timer > 2) { u.thirst = 90; if (t.target.kind === 'node') this.infect(u, .2, 'from pond water'); this.drop(u); } }
        return;
      case 'sleep': {
        const bed = t.target, indoors = bed.kind === 'building' && DEFS[bed.type].beds;
        if (bed.gone || bed.fire > 0) return this.drop(u);
        if (u.inside || go(bed)) {
          if (indoors) u.inside = true;
          u.anim = 'sleep'; u.energy = Math.min(100, u.energy + (indoors ? 2.6 : 1.8) * dt); u.slept = indoors ? 1 : -1;
          if (!indoors && this.cold()) u.hp -= .2 * dt;
          if (u.hunger > 0 && u.thirst > 0) u.hp = Math.min(100, u.hp + (indoors ? 1.6 : .8) * dt);
        }
        const up = t.cover ? !this.cover : fighter(u) ? u.energy > 92 || this.night : u.energy > 65 && !this.night && !(u.sick > 60);
        if (up) this.drop(u);
        return;
      }
      case 'social':
        if (this.night) return this.drop(u);
        if (dist(u, t.target) > 4.2) { if (this.goTo(u, t.target, dt) === 'blocked') this.fail(u, null); return; }
        if ((this.time % DAY) / DAY < NIGHT_AT - .09) return this.drop(u);
        face(t.target); u.anim = 'idle'; this.socialise(u, dt);
        return;
      case 'clear': {
        const n = t.target;
        if (n.gone) return this.drop(u);
        if (!go(n)) return;
        work(n);
        if (t.timer >= 4) { this.remove(n); carry('wood', 2); this.drop(u); }
        return;
      }
      case 'burn': {
        const b = t.target;
        if (b.gone) return this.drop(u);
        if (dist(u, b) > 1.6) { if (this.goTo(u, this.cellTarget(b.x, b.z), dt) === 'there') this.step_(u, b.x, b.z, 2.6, dt), u.anim = 'walk'; return; }
        work(b);
        if (t.timer >= 2.5) { this.removeBody(b); this.drop(u); }
        return;
      }
      case 'douse': {
        const b = t.target;
        if (b.gone || !(b.fire > 0)) return this.drop(u);
        if (!go(b)) return;
        face(b); u.anim = 'work';
        const water = this.res.water > 0;
        b.fire = Math.max(0, b.fire - (water ? 6 : 2) * dt * pace);
        if (water && (t.spent += dt) > 2.5) { t.spent = 0; this.res.water--; }
        return;
      }
    }
  }
  finish(s) {
    if (s.upgrading) { s.type = s.upgrading; s.upgrading = null; } else s.done = true;
    s.hp = DEFS[s.type].hp; s.progress = 0; s.delivered = {}; s.incoming = {}; s.priority = false; this.built++;
    if (!DEFS[s.type].wall) this.say(DEFS[s.type].name + ' finished.', 'good');
    if (DEFS[s.type].solid) this.pushOut(s);
  }
  pushOut(s) {
    for (const u of this.units.concat(this.zombies)) {
      if (u.tower) continue;
      if (this.at(u.x, u.z) !== s) continue;
      let best = null, bd = 1e9;
      for (let c = 0; c < M * M; c++) if (this.passable(c)) { const p = fineAt(c), d = dist(p, u); if (d < bd) { bd = d; best = p; } }
      if (best) { u.x = best.x; u.z = best.z; u.path = null; }
    }
  }
  power_() { return this.tech.rifles ? 1.4 : 1; }

  updateUnit(u, dt) {
    u.anim = 'idle';
    u.hunger = Math.max(0, u.hunger - .34 * dt);
    u.thirst = Math.max(0, u.thirst - .45 * dt);
    if (!u.task || u.task.type !== 'sleep') u.energy = Math.max(0, u.energy - .3 * dt);
    if (u.hunger <= 0) u.hp -= .6 * dt;
    if (u.thirst <= 0) u.hp -= .9 * dt;
    if (u.hunger > 40 && u.thirst > 40 && u.hp > 0) u.hp = Math.min(100, u.hp + .45 * dt);
    u.cool -= dt;
    this.feel(u, dt);
    const armed = fighter(u);
    const z = this.nearest(this.zombies, u, () => true), zd = z ? dist(z, u) : 1e9;
    if (u.inside) { // behind a door: nothing to fight until they come out
      if (!u.task || u.task.type !== 'sleep') u.inside = false;
      else if (!(armed && zd < 14) && !(u.hunger < 20 || u.thirst < 20)) return this.runTask(u, dt);
      else this.drop(u);
    }
    if (armed && u.tower && this.routine(u, z)) return this.runTask(u, dt);

    if (u.tower) {
      const def = DEFS[u.tower.type];
      if (u.tower.gone || u.hunger < 20 || u.thirst < 20 || u.energy < 6) this.drop(u);
      else {
        const lit = this.lit(u.tower);
        const range = def.range + (this.night ? (lit ? 2 : -3) : 0) - (this.weather === 'fog' ? 4 : 0);
        const near = z && zd <= range && zd > 0;
        if (near) {
          u.yaw = Math.atan2(z.x - u.x, z.z - u.z); u.anim = 'aim'; u.shot -= dt;
          if (u.shot <= 0) { u.shot = 1.1; this.noise += 1; u.skill.fight = (u.skill.fight || 0) + 1; z.hp -= def.dmg * this.aim(u) * this.power_() * (1 + .1 * this.level(u, 'fight')); this.shots.push({ a: { x: u.x, y: def.ground ? 1.4 : u.tower.type === 'tower' ? 4.2 : 5.4, z: u.z }, b: { x: z.x, y: 1, z: z.z }, t: .12 }); }
        }
        return;
      }
    }
    if (z && zd < 1.7 && this.reach(u, z)) {
      u.yaw = Math.atan2(z.x - u.x, z.z - u.z); u.anim = 'work'; u.fighting = true;
      z.hp -= (armed ? 18 * this.power_() : this.isChild(u) ? 0 : 10) * this.aim(u) * dt;
      return;
    }
    u.fighting = false;
    if (armed && z && zd < (u.job === 'soldier' ? 18 : u.job === 'guard' ? 14 : 8) && u.hp > 30) {
      if (!u.task || u.task.type !== 'fight') { this.drop(u); u.task = { type: 'fight' }; }
      if (zd < 8) {
        u.yaw = Math.atan2(z.x - u.x, z.z - u.z); u.anim = 'aim'; u.shot -= dt;
        if (u.shot <= 0) { u.shot = 1.2; this.noise += 1; u.skill.fight = (u.skill.fight || 0) + 1; z.hp -= 9 * this.aim(u) * this.power_() * (1 + .1 * this.level(u, 'fight')); this.shots.push({ a: { x: u.x, y: 1.4, z: u.z }, b: { x: z.x, y: 1, z: z.z }, t: .12 }); }
      } else if (this.goTo(u, this.cellTarget(z.x, z.z), dt, 2.9) === 'blocked') u.anim = 'idle';
      return;
    }
    if (!armed && zd < 5) {
      if (!u.task || u.task.type !== 'flee') { this.drop(u); u.task = { type: 'flee' }; }
      if (this.goTo(u, this.stores, dt, 3.1) !== 'moving') u.anim = 'idle';
      return;
    }
    if (u.task && (u.task.type === 'fight' || u.task.type === 'flee')) this.drop(u);

    const busy = u.task && (u.task.type === 'eat' || u.task.type === 'sip' || u.task.type === 'sleep');
    if (!busy && u.cool <= 0) {
      const hungry = u.hunger < 35 && this.res.food + this.res.meals > 0, thirsty = u.thirst < 35 && this.res.water > 0;
      const src = u.thirst < 25 && this.res.water <= 0 && this.waterSource(u);
      if (hungry || thirsty) { this.drop(u); u.task = { type: 'eat', timer: 0 }; }
      else if (src) { this.drop(u); u.task = { type: 'sip', target: src, timer: 0 }; }
      else this.routine(u, z);
    }
    if (!u.task && u.cool <= 0) { u.task = this.choose(u); if (!u.task) u.cool = 1; }
    if (u.task) this.runTask(u, dt);
  }

  /* ---------- zombies and wildlife ---------- */
  zombieType() {
    const r = this.rand(), d = this.day;
    return d >= 8 && r < .08 ? 'infected' : d >= 6 && r < .16 ? 'spitter' : d >= 5 && r < .26 ? 'armored' : d >= 4 && r < .36 ? 'heavy' : d >= 2 && r < .56 ? 'runner' : 'walker';
  }
  addZombie(type, x, z, nest) {
    const q = { id: this.nextId++, kind: 'zombie', type, x, z, yaw: 0, hp: ZOMBIES[type].hp, path: null, repath: 0, anim: 'walk', nest: nest || 0, cool: 0 };
    this.zombies.push(q); return q;
  }
  spawnEdge(side) {
    const along = (this.rand() - .5) * 44, e = N - .5;
    const [x, z] = side === 0 ? [along, -e] : side === 1 ? [e, along] : side === 2 ? [along, e] : [-e, along];
    this.addZombie(this.zombieType(), x, z);
  }
  damageNest(n, dmg) {
    n.hp -= dmg;
    if (this.rand() < .08 && this.zombies.length < 70) this.addZombie(this.zombieType(), n.x + 2.5, n.z + 2.5, n.id);
    if (n.hp > 0 || n.gone) return;
    this.remove(n); this.order = null;
    this.gain('parts', 4); this.gain('meds', 4); this.gain('metal', 20);
    const left = this.nodes.filter(o => o.type === 'nest').length;
    this.say(left ? 'Nest cleared. ' + left + ' left.' : 'The last nest is gone. The valley is yours.', 'good');
    if (!left) this.won = true;
  }
  updateZombie(z, dt) {
    const s = ZOMBIES[z.type];
    z.anim = 'walk'; z.repath -= dt;
    z.crawl = z.type === 'walker' && z.hp < s.hp * .35;
    const speed = (z.crawl ? s.speed * .45 : s.speed) * this.zombiePace(z);
    const u = this.nearest(this.units, z, o => !o.inside && (!o.tower || DEFS[o.tower.type].ground)), ud = u ? dist(u, z) : 1e9;
    const cover = u && u.tower ? .5 : 1; // sandbags halve what gets through
    if (u && s.range && ud < s.range && ud >= 1.5) {
      z.yaw = Math.atan2(u.x - z.x, u.z - z.z); z.anim = 'attack'; u.hp -= s.dps * cover * dt;
      if ((z.cool -= dt) <= 0) { z.cool = .9; this.shots.push({ kind: 'spit', a: { x: z.x, y: 1.5, z: z.z }, b: { x: u.x, y: 1.1, z: u.z }, t: .25 }); }
      return;
    }
    if (u && ud < 1.5 && (cover < 1 || this.reach(z, u))) { z.yaw = Math.atan2(u.x - z.x, u.z - z.z); z.anim = 'attack'; u.hp -= s.dps * cover * dt; return; }
    const lodge = !z.nest && ud > 6 && this.nearest(this.buildings, z, b => b.done && this.occupied(b));
    if (lodge && Math.abs(z.x - lodge.x) < lodge.w + 1.4 && Math.abs(z.z - lodge.z) < lodge.d + 1.4) {
      z.yaw = Math.atan2(lodge.x - z.x, lodge.z - z.z); z.anim = 'attack'; lodge.hp -= s.dps * .25 * dt;
      if (lodge.hp <= 0) { this.say(DEFS[lodge.type].name + ' was broken into and destroyed.', 'bad'); for (const o of this.residents(lodge)) if (o.inside) this.drop(o); this.remove(lodge); z.path = null; }
      return;
    }
    const home = z.nest && this.nodes.find(n => n.id === z.nest);
    if (home && ud > 9) {            // wanderer: drift around its nest
      if (!z.to || z.repath <= 0) { z.repath = 4 + this.rand() * 5; z.to = { x: home.x + (this.rand() - .5) * 16, z: home.z + (this.rand() - .5) * 16 }; }
      if (this.at(z.to.x, z.to.z) || this.step_(z, z.to.x, z.to.z, speed * .4, dt)) z.anim = 'idle';
      return;
    }
    const [ci, cj] = fineOf(z.x, z.z), here = this.grid[cj * M + ci];
    let slow = 1;
    if (here && here.kind === 'building' && here.done && DEFS[here.type].trap) { const d = DEFS[here.type]; slow = d.slow || 1; z.hp -= d.hurt * dt; here.hp -= d.wear * dt; if (here.hp <= 0) this.remove(here); }
    if (z.repath <= 0 || !z.path || !z.path.length) {
      z.repath = 1.6 + this.rand();
      const target = ud < 14 ? this.cellTarget(u.x, u.z) : this.stores;
      const [a, b, w, d] = this.rect(target);
      z.path = this.astar(ci, cj, (i, j) => i >= a - 2 && i < a + w + 2 && j >= b - 2 && j < b + d + 2,
        (i, j) => Math.hypot(i - a - w / 2, j - b - d / 2),
        c => { const e = this.grid[c]; if (!e) return this.passable(c) ? 0 : -1; if (e.kind === 'node') return e.stump || e.soft || e.sapling ? 0 : -1; if (!e.done || DEFS[e.type].trap || e.type === 'farm' || e.type === 'campfire') return 0; return 6 + e.hp / 30; }) || [];
    }
    while (z.path.length > 1) {        // cut corners over open ground only, so walls still get attacked
      const q = fineAt(z.path[1]);
      if (this.grid[z.path[0]] || this.grid[z.path[1]] || !this.clear(z.x, z.z, q.x, q.z, .3)) break; z.path.shift();
    }
    const c = z.path[0];
    if (c === undefined) { if (u) this.step_(z, u.x, u.z, speed * slow * .7, dt); return; }
    const e = this.grid[c], p = fineAt(c);
    if (e && e.kind === 'building' && e.done && (DEFS[e.type].solid || DEFS[e.type].gate)) {
      if (Math.hypot(p.x - z.x, p.z - z.z) > .85) { this.step_(z, p.x, p.z, speed * slow, dt); return; }
      z.yaw = Math.atan2(p.x - z.x, p.z - z.z); z.anim = 'attack'; e.hp -= s.dps * (s.smash || 1) * dt;
      if (e.hp <= 0) {
        if (e === this.stores) { e.hp = DEFS.stores.hp; for (const k in this.res) this.res[k] = Math.floor(this.res[k] * .7); this.say('Zombies broke into the stores. Supplies were lost.', 'bad'); }
        else { this.say(DEFS[e.type].name + ' was destroyed.', 'bad'); this.remove(e); }
        z.path = null;
      }
      return;
    }
    if (this.step_(z, p.x, p.z, speed * slow * .95, dt)) z.path.shift()  // offsets the straighter routes;
  }
  updateDeer(d, dt) {
    const threat = this.nearest(this.zombies, d, () => true);
    const scared = threat && dist(threat, d) < 6;
    if ((d.wait -= dt) <= 0 || scared && !d.to) {
      d.wait = 3 + this.rand() * 6;
      const a = scared ? Math.atan2(d.z - threat.z, d.x - threat.x) : this.rand() * 6.28;
      d.to = { x: Math.max(-N + 1, Math.min(N - 1, d.x + Math.cos(a) * 6)), z: Math.max(-N + 1, Math.min(N - 1, d.z + Math.sin(a) * 6)) };
    }
    if (!d.to) return;
    if (this.at(d.to.x, d.to.z) || this.step_(d, d.to.x, d.to.z, scared ? 3 : .8, dt)) d.to = null;
  }

  /* ---------- power ---------- */
  updatePower(dt) {
    let supply = 0, demand = 0;
    const gens = [];
    for (const b of this.buildings) {
      if (!b.done) continue;
      const def = DEFS[b.type];
      demand += def.use || 0;
      if (def.solar && !this.night) supply += def.solar;
      if (def.supply && !b.broken && b.tank > 0) { supply += def.supply; gens.push(b); }
    }
    if (demand > 0) for (const g of gens) {
      g.tank = Math.max(0, g.tank - dt / 14);
      if (this.rand() < dt / 400) { g.broken = true; this.say('A generator broke down. An engineer can fix it.', 'warn'); }
    }
    this.power = { supply, demand, on: demand > 0 && supply >= demand };
    for (const b of this.buildings) {
      if (!b.done || !DEFS[b.type].auto) continue;
      b.cool -= dt;
      if (!this.power.on || b.cool > 0) continue;
      const def = DEFS[b.type], z = this.nearest(this.zombies, b, () => true);
      if (z && dist(z, b) <= def.range) { b.cool = .7; b.yaw = Math.atan2(z.x - b.x, z.z - b.z); z.hp -= def.dmg; this.shots.push({ a: { x: b.x, y: 1.3, z: b.z }, b: { x: z.x, y: 1, z: z.z }, t: .1 }); }
    }
  }

  /* Places a run of 1x1 pieces; returns how many went down. */
  placeRun(type, cells, rot) { let n = 0; for (const [i, j] of cells) if (this.place(type, i, j, rot)) n++; return n; }
  /* Spots for a dragged repeat, a footprint (plus a gap) apart. Walls run along the longer side then turn; other things fill the block. */
  runCells(a, b, size = [1, 1], block = false) {
    const di = b[0] - a[0], dj = b[1] - a[1], ni = Math.floor(Math.abs(di) / size[0] + 1e-6), nj = Math.floor(Math.abs(dj) / size[1] + 1e-6);
    const x = k => a[0] + Math.sign(di) * size[0] * k, y = k => a[1] + Math.sign(dj) * size[1] * k, out = [];
    if (block) { for (let q = 0; q <= nj; q++) for (let p = 0; p <= ni; p++) out.push([x(p), y(q)]); }
    else if (Math.abs(di) >= Math.abs(dj)) { for (let p = 0; p <= ni; p++) out.push([x(p), y(0)]); for (let q = 1; q <= nj; q++) out.push([x(ni), y(q)]); }
    else { for (let q = 0; q <= nj; q++) out.push([x(0), y(q)]); for (let p = 1; p <= ni; p++) out.push([x(p), y(nj)]); }
    return out.slice(0, 60);
  }

  /* ---------- expeditions ---------- */
  team(size) {
    const rank = { soldier: 0, hunter: 1, gatherer: 2, guard: 3, worker: 4, builder: 5, farmer: 6, engineer: 7, medic: 8 };
    return this.units.filter(u => u.hp > 50 && u.job !== 'child' && !(u.sick > 0)).sort((a, b) => rank[a.job] - rank[b.job]).slice(0, size);
  }
  launch(id, size) {
    const d = EXPEDITIONS[id];
    if (!d || this.expedition || this.night || this.over) return false;
    const team = this.team(size);
    if (team.length < size || this.units.length - size < 2) return false;
    for (const u of team) { this.drop(u); if (u.carry) { this.gain(u.carry.res, u.carry.n); u.carry = null; } this.units.splice(this.units.indexOf(u), 1); u.away = true; }
    this.expedition = { id, team, left: d.time };
    this.say(team.map(u => u.name).join(', ') + ' set out for the ' + d.name.toLowerCase() + '.');
    return true;
  }
  resolveExpedition() {
    const { id, team } = this.expedition, d = EXPEDITIONS[id];
    this.expedition = null;
    const strength = team.reduce((s, u) => s + (STRENGTH[u.job] || .4), 0) * (this.tech.rifles ? 1.25 : 1);
    const back = [];
    for (const u of team) {
      u.hp -= Math.max(0, d.risk * (this.has('radio') ? .65 : 1) * (.4 + this.rand() * 1.6) / Math.max(.6, strength * .7));
      u.hunger = Math.max(30, u.hunger - 20); u.thirst = Math.max(30, u.thirst - 20); u.energy = Math.max(10, u.energy - 30);
      u.away = false;
      if (u.hp > 0) { back.push(u); u.x = this.stores.x + 2; u.z = this.stores.z + 3; this.units.push(u); }
      else { this.lost++; this.bury(u); this.say(u.name + ' did not come back.', 'bad'); }
    }
    if (!back.length) return;
    const share = Math.min(1, .45 + strength * .22);
    const got = [];
    for (const r in d.loot) { const n = Math.round(d.loot[r] * share * (.8 + this.rand() * .4)); if (n > 0) { this.gain(r, n); got.push(n + ' ' + r); } }
    this.say('Expedition home with ' + got.join(', ') + '.', 'good');
  }

  /* ---------- clock ---------- */
  nextSiege() { const n = Math.ceil(this.day / SIEGE_EVERY) * SIEGE_EVERY; return n; }
  waveSize(day) {
    const nests = this.nodes.filter(n => n.type === 'nest').length;
    const base = day === 1 ? 2 : day * 1.1 + 2;
    return Math.min(60, Math.round(base * (.7 + nests * .15) * (1 + Math.min(.3, this.noise / 500)) * (day % SIEGE_EVERY === 0 ? 1.7 : 1)));
  }
  record() { this.history.push({ day: this.day, pop: this.units.length, kills: this.kills, built: this.built, lost: this.lost }); if (this.history.length > 60) this.history.shift(); }
  nightFalls() {
    const siege = this.day % SIEGE_EVERY === 0, side = Math.floor(this.rand() * 4);
    this.sides = siege ? [side, (side + 1) % 4] : [side];
    this.toSpawn = this.waveSize(this.day);
    const where = this.sides.map(s => ['north', 'east', 'south', 'west'][s]).join(' and ');
    this.say((siege ? 'SIEGE. ' : 'Night falls. ') + this.toSpawn + ' zombies are coming from the ' + where + '.', 'bad');
  }
  dawn() {
    const siege = (this.day - 1) % SIEGE_EVERY === 0;
    const rest = this.zombies.filter(z => z.nest);
    if (this.zombies.length > rest.length) this.say('Dawn. The horde retreats.', 'good');
    this.zombies = rest; this.toSpawn = 0;
    if (siege && this.day > 1) { this.say('You survived the siege.', 'good'); this.gain('parts', 3); }
    if (this.units.length && this.units.length < this.beds() && this.res.food + this.res.meals >= this.units.length * 2 && this.res.water >= this.units.length) {
      const counts = j => this.units.filter(u => u.job === j).length;
      const job = !counts('hunter') ? 'hunter' : !counts('soldier') ? 'soldier' : !counts('engineer') ? 'engineer' : !counts('medic') ? 'medic' : 'worker';
      const u = this.spawnUnit(job); this.say(u.name + ' joins the camp as a ' + job + '.', 'good');
    }
    this.lifeDawn();
    this.record();
  }
  step(dt) {
    if (this.over) return;
    this.time += dt;
    const t = (this.time % DAY) / DAY, day = Math.floor(this.time / DAY) + 1, night = t >= NIGHT_AT;
    if (night && !this.night) this.nightFalls();
    if (day !== this.day) { this.day = day; this.night = night; this.dawn(); }
    this.night = night;
    if (this.toSpawn > 0 && (this.spawnTimer -= dt) <= 0 && this.zombies.length < 70) { this.spawnTimer = 1.1; this.toSpawn--; this.spawnEdge(this.sides[this.toSpawn % this.sides.length]); }
    for (const b of this.buildings) if (b.done && b.stage > 0 && b.stage < 3 && DEFS[b.type].farm) {
      const open = !DEFS[b.type].solid, season = open ? { Spring: 1.15, Summer: 1, Autumn: .8, Winter: 0 }[this.season()] : 1;
      const sky = open ? this.weather === 'rain' ? 1.3 : this.weather === 'drought' ? .6 : 1 : 1;
      b.grow += dt * season * sky * this.cropGrowth(b) * (this.tech.irrigation ? 1.3 : 1) * (this.res.water > 0 ? 1 : .5);
      if (b.grow > DAY * DEFS[b.type].growth) { b.grow = 0; b.stage++; if (this.res.water > 0) this.res.water--; }
    }
    for (const n of this.nodes) {
      if (n.type === 'nest') {
        if (!night && (n.spawn -= dt) <= 0) { n.spawn = 35 + this.rand() * 25; if (this.zombies.filter(z => z.nest === n.id).length < 3) this.addZombie(this.day > 3 && this.rand() < .25 ? 'runner' : 'walker', n.x + 2.5, n.z + 2.5, n.id); }
      } else if (n.type === 'berry' && n.amount <= 0 && this.season() !== 'Winter' && (n.regrow -= dt) <= 0) n.amount = n.max;
    }
    this.updatePower(dt);
    this.lifeStep(dt);
    for (const u of this.units) if (u.hp > 0) this.updateUnit(u, dt);
    for (const z of this.zombies) if (z.hp > 0) this.updateZombie(z, dt);
    for (const d of this.deer) this.updateDeer(d, dt);
    this.separate(dt);
    this.zombies = this.zombies.filter(z => { if (z.hp > 0) return true; this.kills++; this.leaveBody(z); return false; });
    for (const u of this.units.slice()) if (u.hp <= 0) {
      this.bury(u); this.drop(u); this.units.splice(this.units.indexOf(u), 1); u.gone = true; this.lost++;
      this.say(u.name + (u.thirst <= 0 ? ' died of thirst.' : u.hunger <= 0 ? ' starved.' : ' was killed.'), 'bad');
    }
    if (this.expedition && (this.expedition.left -= dt) <= 0) this.resolveExpedition();
    for (const s of this.shots) s.t -= dt;
    this.shots = this.shots.filter(s => s.t > 0);
    if (!this.units.length && !this.expedition) this.over = true;
  }

  /* ---------- save / load ---------- */
  save() {
    const strip = (o, ...keys) => { const c = Object.assign({}, o); for (const k of keys) delete c[k]; return c; };
    const unit = u => Object.assign(strip(u, 'task', 'path', 'tower', 'pathFor', 'mark'), { task: null, path: null, tower: null, inside: false });
    const data = { v: 4 };
    for (const k of ['seed', 'nextId', 'res', 'time', 'day', 'night', 'toSpawn', 'spawnTimer', 'sides', 'tech', 'research', 'focus', 'over', 'won', 'kills', 'built', 'lost', 'history', 'power', 'weather', 'noise', 'paths', 'graves', 'bodies', 'trader', 'autoClear', 'born', 'log', 'cover', 'rationing', 'autoJobs', 'stranger', 'crows', 'dogs', 'rubble', 'rung', 'road', 'mapSeed', 'orders', 'event']) data[k] = this[k];
    data.buildings = this.buildings.map(b => Object.assign(strip(b, 'avoid', 'open'), { incoming: {} }));
    data.nodes = this.nodes.map(n => strip(n, 'avoid'));
    data.units = this.units.map(unit);
    data.expedition = this.expedition && { id: this.expedition.id, left: this.expedition.left, team: this.expedition.team.map(unit) };
    data.zombies = this.zombies.map(z => strip(z, 'path', 'to'));
    data.deer = this.deer.map(d => strip(d, 'to', 'avoid'));
    data.order = this.order ? this.order.id : 0;
    return JSON.stringify(data);
  }
  restore(json) {
    const d = typeof json === 'string' ? JSON.parse(json) : json;
    if (![2, 3, 4].includes(d.v)) throw new Error('unknown save version');
    if (d.v < 4) d.paths = {};
    const order = d.order; delete d.order;
    Object.assign(this, d);
    for (const z of this.zombies) z.path = null;
    for (const e of this.nodes.concat(this.buildings)) for (const c of this.cells(e)) this.grid[c] = e;
    this.stores = this.buildings.find(b => b.type === 'stores');
    this.order = this.nodes.find(n => n.id === order) || null;
    this.initLife();
  }
}

const api = { F, M, FINE, fineOf, fineAt, snapQ, Game, DEFS, TECH, JOBS, RES, ZOMBIES, EXPEDITIONS, FEMALE, N, CELL, DAY, NIGHT_AT, SIEGE_EVERY, center, cellOf };
if (typeof module !== 'undefined') { module.exports = api; require('./life.js')(api); require('./camp.js')(api); require('./mapgen.js')(api); require('./flock.js')(api); require('./extra.js')(api); } else root.Sim = api;
})(this);
