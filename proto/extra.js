/* Camp life: traits, events, buildings, research, orders and new kinds of zombie. No graphics here. */
(function (root) {
'use strict';
function install(S) {
const { Game, DEFS, TECH, ZOMBIES, N, NIGHT_AT } = S;
const P = Game.prototype, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const wrap = (name, fn) => { const base = P[name]; P[name] = function (...args) { return fn.call(this, base.bind(this), ...args); }; };
const fighter = u => u.job === 'guard' || u.job === 'soldier' || u.job === 'hunter';

/* ---------- 20 traits ---------- */
const T = (name, note, mods) => Object.assign({ name, note }, mods);
const TRAITS = S.TRAITS = {
  hardworking: T('Hardworking', 'Works 15% faster', { work: 1.15 }),
  slacker: T('Easygoing', 'Works slower, stays in better spirits', { work: .88, morale: 4 }),
  swift: T('Swift', 'Walks 15% faster', { walk: 1.15 }),
  stocky: T('Stocky', 'Walks slower, shrugs off blows', { walk: .9, hurt: .85 }),
  bigeater: T('Big appetite', 'Eats more, carries more', { hunger: 1.3, carry: 2 }),
  lighteater: T('Light eater', 'Needs less food', { hunger: .75 }),
  camel: T('Rarely thirsty', 'Needs less water', { thirst: .7 }),
  tireless: T('Tireless', 'Tires slowly', { tired: .7 }),
  tough: T('Tough', 'Takes 25% less damage', { hurt: .75 }),
  bookish: T('Bookish', 'Learns fast, bruises easily', { learn: 1.3, hurt: 1.2 }),
  ironstomach: T('Iron stomach', 'Seldom falls ill', { ill: .5 }),
  sickly: T('Sickly', 'Catches things easily', { ill: 1.6 }),
  quick: T('Quick study', 'Gains skill 50% faster', { learn: 1.5 }),
  marksman: T('Steady aim', 'Hits 25% harder', { aim: 1.25 }),
  strongback: T('Strong back', 'Carries 4 more', { carry: 4 }),
  greenthumb: T('Green thumb', 'Farms 30% faster', { farm: 1.3 }),
  handy: T('Handy', 'Builds and crafts 25% faster', { build: 1.25, craft: 1.25 }),
  forager: T('Sharp-eyed', 'Gathers 25% faster', { gather: 1.25 }),
  nurse: T('Gentle hands', 'Heals 50% faster', { heal: 1.5 }),
  cheerful: T('Cheerful', 'Stays in better spirits', { morale: 8 })
};
const CLASH = [['hardworking', 'slacker'], ['swift', 'stocky'], ['bigeater', 'lighteater'], ['tough', 'bookish'], ['ironstomach', 'sickly']];
const KIND = { build: 'build', repair: 'build', craft: 'craft', study: 'craft', service: 'craft', gather: 'gather', clear: 'gather', draw: 'gather', farm: 'farm' };
const mix = n => { n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); n = Math.imul(n ^ (n >>> 12), 0x297a2d39); return (n ^ (n >>> 15)) >>> 0; };
P.traitsFor = function (id) {      // from the map and the person, so it never disturbs the dice
  const keys = Object.keys(TRAITS), h = mix((this.seed | 0) * 977 + id), out = [keys[h % keys.length]];
  const second = keys[mix(h) % keys.length];
  if (h % 3 && second !== out[0] && !CLASH.some(c => c.includes(out[0]) && c.includes(second))) out.push(second);
  return out;
};
const prod = (u, k) => (u.traits || []).reduce((m, t) => m * (TRAITS[t] && TRAITS[t][k] || 1), 1);
const sum = (u, k) => (u.traits || []).reduce((s, t) => s + (TRAITS[t] && TRAITS[t][k] || 0), 0);
P.on = function (order) { return !!(this.orders && this.orders[order]); };
P.count = function (type) { return this.buildings.reduce((n, b) => n + (b.done && b.type === type ? 1 : 0), 0); };

/* ---------- 20 buildings ---------- */
const add = (key, name, cat, w, d, cost, work, hp, gives, more) => DEFS[key] = Object.assign({ name, cat, w, d, cost, work, hp, gives, solid: 1 }, more);
add('orchard', 'Orchard', 'Food & water', 2, 2, { wood: 14 }, 16, 90, 'Fruit each dawn in summer and autumn', { solid: 0 });
add('mushlogs', 'Mushroom logs', 'Food & water', 1, 1, { wood: 14 }, 6, 60, 'A little food each dawn, except in drought', { solid: 0 });
add('hutch', 'Rabbit hutch', 'Food & water', 1, 1, { wood: 14, metal: 2 }, 8, 70, 'Meat each dawn, drinks water');
add('dryrack', 'Drying rack', 'Food & water', 1, 1, { wood: 12 }, 6, 60, 'Less food spoils');
add('cistern', 'Cistern', 'Food & water', 1, 1, { stone: 24, metal: 4 }, 14, 260, 'Catches a day of rain, stores 30 more', { store: 30 });
add('sandfilter', 'Sand filter', 'Food & water', 1, 1, { stone: 10, wood: 6 }, 8, 100, 'Clean water, even with bodies near the well');
add('granary', 'Granary', 'Production', 2, 2, { wood: 40, stone: 12 }, 20, 260, 'Stores 100 more', { store: 100 });
add('toolshed', 'Tool shed', 'Production', 1, 1, { wood: 24, metal: 8 }, 12, 150, 'Gathering 10% faster');
add('stonecutter', 'Stonecutter', 'Production', 1, 1, { wood: 16, metal: 6 }, 10, 160, 'Stone comes out 25% faster');
add('cartshed', 'Handcart shed', 'Production', 1, 1, { wood: 26, metal: 4 }, 12, 140, 'Everyone carries 3 more');
add('sewing', 'Sewing table', 'Camp life', 1, 1, { wood: 14, metal: 3 }, 8, 80, 'Warm clothes: less tiring in the cold');
add('bathhouse', 'Bath house', 'Camp life', 2, 2, { wood: 32, stone: 16 }, 20, 200, 'Less illness, better spirits');
add('library', 'Book shelter', 'Camp life', 1, 1, { wood: 26, parts: 1 }, 14, 130, 'Skills grow 20% faster');
add('shrine', 'Shrine', 'Camp life', 1, 1, { stone: 14, wood: 4 }, 10, 220, 'Grief fades, spirits lift');
add('stage', 'Music stage', 'Camp life', 2, 2, { wood: 34, metal: 4 }, 16, 140, 'A song every dawn');
add('playyard', 'Play yard', 'Camp life', 2, 2, { wood: 18 }, 10, 90, 'Happy children', { solid: 0 });
add('beacon', 'Signal beacon', 'Camp life', 1, 1, { wood: 18, fuel: 4 }, 10, 120, 'Squads find their way home 20% sooner');
add('armory', 'Armory', 'Defence', 1, 1, { wood: 22, metal: 16 }, 16, 260, 'Weapons hit 10% harder');
add('beartrap', 'Bear traps', 'Defence', 1, 1, { metal: 6 }, 4, 90, 'Bites hard, breaks sooner', { solid: 0, trap: 1, line: 1, slow: .3, hurt: 12, wear: 6 });
add('tarpit', 'Tar pit', 'Defence', 1, 1, { wood: 4, fuel: 3 }, 5, 160, 'Holds the dead almost still', { solid: 0, trap: 1, line: 1, slow: .2, hurt: 1, wear: .6 });

/* ---------- 10 research topics ---------- */
const tech = (id, name, gives, pts, res, needs) => TECH[id] = Object.assign({ name, gives, pts, res }, needs && { needs });
tech('rotation', 'Crop rotation', 'Fields recover their soil each dawn', 40, { food: 20 });
tech('preserving', 'Preserving', 'Much less food spoils', 40, { food: 15, wood: 10 });
tech('firstaid', 'First aid', 'Treatment 50% faster', 45, { meds: 5 });
tech('carpentry', 'Carpentry', 'Building 20% faster', 45, { wood: 40 });
tech('packs', 'Better packs', 'Everyone carries 2 more', 35, { wood: 15, metal: 5 });
tech('ballistics', 'Ballistics', 'Weapons hit 15% harder', 70, { metal: 25, parts: 4 }, 'rifles');
tech('sanitation', 'Sanitation', 'Illness is rarer', 45, { wood: 15, stone: 15 });
tech('logistics', 'Logistics', 'Everyone walks 8% faster', 50, { wood: 25 }, 'packs');
tech('masonry', 'Masonry', 'Walls are patched up every dawn', 55, { stone: 40 });
tech('leadership', 'Leadership', 'Spirits stay higher', 50, { food: 30 });

/* ---------- 8 orders ---------- */
S.ORDERS = {
  curfew: ['Night curfew', 'People without weapons sleep indoors all night.'],
  doubleshift: ['Long shifts', 'Work 20% faster. Tiring, and nobody likes it.'],
  waterration: ['Ration water', 'Thirst builds slower, spirits drop.'],
  quiet: ['Work quietly', 'Half the noise, so smaller waves. Work is slower.'],
  militia: ['Everyone fights', 'Bare hands hit twice as hard. Work is slower.'],
  quarantine: ['Quarantine', 'The sick stay in bed until they recover.'],
  feast: ['Feast days', 'A meal each at dawn for high spirits.'],
  watch: ['Night rota', 'Fighters tire far less at night.']
};
P.setOrder = function (id, yes) {
  if (!S.ORDERS[id]) return;
  this.orders[id] = yes === undefined ? !this.orders[id] : !!yes;
  if (!this.orders[id]) for (const u of this.units) if (u.task && u.task.cover === id) this.drop(u);
};
wrap('initLife', function (base) { if (!this.orders) this.orders = {}; base(); for (const u of this.units) if (!u.traits) u.traits = this.traitsFor(u.id); });
wrap('lifeUnit', function (base, u) { base(u); if (!u.traits) u.traits = this.traitsFor(u.id); });

/* ---------- where all of it takes effect ---------- */
wrap('rate', function (base, u) {
  const kind = u.task && KIND[u.task.type];
  let r = base(u) * prod(u, 'work') * (kind ? prod(u, kind) : 1);
  if (kind === 'gather' && this.has('toolshed')) r *= 1.1;
  if (kind === 'gather' && u.task.res === 'stone' && this.has('stonecutter')) r *= 1.25;
  if (kind === 'build' && this.tech.carpentry) r *= 1.2;
  if (this.on('doubleshift')) r *= 1.2;
  if (this.on('quiet')) r *= .9;
  if (this.on('militia')) r *= .9;
  return r;
});
P.healRate = function (u) { return prod(u, 'heal') * (this.tech.firstaid ? 1.5 : 1); };
P.aim = function (u) {
  return prod(u, 'aim') * (this.has('armory') ? 1.1 : 1) * (this.tech.ballistics ? 1.15 : 1) * (this.on('militia') && !fighter(u) ? 2 : 1);
};
P.carryMax = function (u) { return 8 + sum(u, 'carry') + (this.has('cartshed') ? 3 : 0) + (this.tech.packs ? 2 : 0); };
wrap('practise', function (base, u, dt) { base(u, dt * prod(u, 'learn') * (this.has('library') ? 1.2 : 1)); });
wrap('goTo', function (base, u, t, dt, speed = 2.6) {
  if (u.kind === 'unit') speed *= prod(u, 'walk') * (this.tech.logistics ? 1.08 : 1);
  return base(u, t, dt, speed);
});
wrap('infect', function (base, u, chance, why) {
  return base(u, chance * prod(u, 'ill') * (this.tech.sanitation ? .7 : 1) * (this.has('bathhouse') ? .75 : 1) * (this.on('quarantine') ? .7 : 1), why);
});
wrap('keepFactor', function (base) { return base() * (this.has('dryrack') ? .8 : 1) * (this.tech.preserving ? .7 : 1); });
wrap('updateUnit', function (base, u, dt) {
  // blows taken since this person was last looked at
  if (u.seenHp > u.hp) u.hp = Math.max(0, Math.min(100, u.seenHp - (u.seenHp - u.hp) * prod(u, 'hurt')));
  const h = u.hunger, th = u.thirst, en = u.energy;
  base(u, dt);
  const scale = (key, was, k) => { if (u[key] < was) u[key] = Math.max(0, was - (was - u[key]) * k); };
  scale('hunger', h, prod(u, 'hunger'));
  scale('thirst', th, prod(u, 'thirst') * (this.on('waterration') ? .8 : 1));
  scale('energy', en, prod(u, 'tired') * (this.on('doubleshift') ? 1.4 : 1) * (this.cold() && this.has('sewing') ? .75 : 1) * (this.on('watch') && this.night && fighter(u) ? .3 : 1));
  u.seenHp = u.hp;
});
wrap('feel', function (base, u, dt) {
  base(u, dt);
  const extra = sum(u, 'morale') + (this.has('bathhouse') ? 3 : 0) + (this.has('shrine') ? 3 : 0) + (u.job === 'child' && this.has('playyard') ? 12 : 0)
    + (this.tech.leadership ? 5 : 0) - (this.on('doubleshift') ? 6 : 0) - (this.on('waterration') ? 6 : 0);
  if (extra) u.morale = Math.max(0, Math.min(100, u.morale + extra * .012 * dt));
  if (u.grief > 0 && this.has('shrine')) u.grief = Math.max(0, u.grief - dt * .1);
});
wrap('routine', function (base, u, z) {
  const why = this.on('curfew') && this.night && !fighter(u) ? 'curfew' : this.on('quarantine') && u.sick > 0 ? 'quarantine' : null;
  if (why && !(u.task && u.task.type === 'sleep') && u.hunger > 20 && u.thirst > 20) {
    this.drop(u); u.task = { type: 'sleep', target: this.homeOf(u) || this.stores, cover: why }; return true;
  }
  return base(u, z);
});
wrap('step', function (base, dt) {
  const noise = this.noise;
  base(dt);
  if (this.on('quiet') && this.noise > noise) this.noise = noise + (this.noise - noise) * .5;
});
wrap('launch', function (base, id, size) {
  const ok = base(id, size);
  if (ok && this.has('beacon')) this.expedition.left *= .8;
  return ok;
});

/* ---------- 16 camp events ---------- */
const all = (g, fn) => g.units.forEach(fn);
const E = (id, when, run) => ({ id, when, run });
const EVENTS = S.EVENTS = [
  E('windfall', () => true, g => { g.gain('wood', 20); return ['A dead tree came down by the camp. 20 wood.', 'good']; }),
  E('scrap', () => true, g => { g.gain('metal', 8); g.gain('parts', 1); return ['Someone found a wrecked car. Metal and a part.', 'good']; }),
  E('spoiled', g => g.res.food >= 10, g => { const n = Math.ceil(g.res.food * .1); g.res.food -= n; return ['A sack went mouldy. ' + n + ' food lost.', 'warn']; }),
  E('spring', g => !g.cold(), g => { g.gain('water', 20); return ['A spring opened after the night. 20 water.', 'good']; }),
  E('rested', () => true, g => { all(g, u => u.energy = 100); return ['A still night. Everyone wakes rested.', 'good']; }),
  E('song', g => g.units.length > 2, g => { all(g, u => u.cheer = Math.min(20, u.cheer + 8)); return ['Someone found a guitar with five strings. Spirits lift.', 'good']; }),
  E('quarrel', g => g.units.length > 3, g => { const a = g.pick(g.units), b = g.pick(g.units.filter(u => u !== a)); a.grief += 8; b.grief += 8; return [a.name + ' and ' + b.name + ' quarrelled.', 'warn']; }),
  E('flu', g => g.units.length > 1, g => { const u = g.pick(g.units); return g.infect(u, 1, 'with a chill') ? null : ['A cough goes round, then passes.', '']; }),
  E('mushrooms', g => g.weather === 'rain', g => { g.gain('food', 12); return ['Mushrooms everywhere after the rain. 12 food.', 'good']; }),
  E('broken', g => g.buildings.some(b => b.done && b.type !== 'stores'), g => { const b = g.pick(g.buildings.filter(b => b.done && b.type !== 'stores')); b.hp = Math.max(1, b.hp - DEFS[b.type].hp * .3); return [DEFS[b.type].name + ' was damaged in the night.', 'warn']; }),
  E('cache', () => true, g => { g.gain('meds', 4); return ['A first aid bag turned up in a ditch. 4 medicine.', 'good']; }),
  E('coldsnap', g => g.season() === 'Autumn' || g.season() === 'Winter', g => { all(g, u => u.energy = Math.max(10, u.energy - 25)); return ['A bitter night. People wake tired.', 'warn']; }),
  E('heatwave', g => g.season() === 'Summer', g => { all(g, u => u.thirst = Math.max(10, u.thirst - 25)); return ['A sweltering night. Everyone is parched.', 'warn']; }),
  E('fox', g => g.has('coop') || g.has('hutch'), g => { if (g.has('kennel')) return ['The dog saw off a fox.', 'good']; g.res.food = Math.max(0, g.res.food - 6); return ['A fox got into the pens. 6 food lost.', 'warn']; }),
  E('fuel', () => true, g => { g.gain('fuel', 6); return ['A passing driver left a jerry can. 6 fuel.', 'good']; }),
  E('quietnight', g => g.noise > 20, g => { g.noise = 0; return ['The dead have lost your trail. The noise is forgotten.', 'good']; })
];
P.campEvent = function (ev) {
  const out = ev.run(this);
  this.event = ev.id;
  if (out) this.say(out[0], out[1]);
};

/* ---------- once a day ---------- */
wrap('lifeDawn', function (base) {
  base();
  const season = this.season(), n = t => this.count(t);
  if (season === 'Summer' || season === 'Autumn') this.gain('food', 3 * n('orchard'));
  if (this.weather !== 'drought') this.gain('food', 2 * n('mushlogs'));
  for (let k = 0; k < n('hutch') && this.res.water > 0; k++) { this.res.water--; this.gain('food', 3); }
  if (this.weather === 'rain' || this.weather === 'storm') this.gain('water', 8 * n('cistern'));
  if (n('sandfilter')) this.gain('water', 3 * n('sandfilter'));
  if (n('stage')) for (const u of this.units) u.cheer = Math.min(20, u.cheer + 4);
  if (this.tech.rotation) for (const b of this.buildings) if (DEFS[b.type].farm) b.soil = Math.min(1, b.soil + .05);
  if (this.tech.masonry) for (const b of this.buildings) if (b.done && DEFS[b.type].wall) b.hp = Math.min(DEFS[b.type].hp, b.hp + DEFS[b.type].hp * .2);
  if (this.on('feast') && this.units.length && this.res.meals >= this.units.length) {
    this.res.meals -= this.units.length; for (const u of this.units) u.cheer = 20;
  }
  if (this.day >= 2 && this.rand() < .4) {
    const can = EVENTS.filter(e => e.id !== this.event && e.when(this));
    if (can.length) this.campEvent(this.pick(can));
  }
});

/* ---------- 6 kinds of zombie ---------- */
Object.assign(ZOMBIES, {
  crawler: { hp: 18, speed: 1.9, dps: 5 }, stalker: { hp: 40, speed: 1.3, dps: 8 }, bloater: { hp: 90, speed: .8, dps: 7 },
  brute: { hp: 190, speed: .75, dps: 13, smash: 2.5 }, burner: { hp: 60, speed: 1.1, dps: 5 }, howler: { hp: 70, speed: 1.1, dps: 6 }
});
const LATE = [['crawler', 4, .06], ['stalker', 6, .05], ['bloater', 8, .04], ['brute', 9, .03], ['burner', 11, .03], ['howler', 12, .03]];
wrap('zombieType', function (base) {
  const t = base();
  let r = this.rand();
  for (const [type, day, p] of LATE) if (this.day >= day && (r -= p) < 0) return type;
  return t;
});
wrap('zombiePace', function (base, z) {
  let k = base(z);
  if (z.type === 'stalker' && this.night) k *= 1.35;
  if (z.type !== 'howler' && this.zombies.some(o => o.type === 'howler' && dist(o, z) < 8)) k *= 1.25;
  return k;
});
wrap('updateZombie', function (base, z, dt) {
  base(z, dt);
  if (z.type === 'crawler') z.crawl = true;
  if (z.type === 'burner' && z.anim === 'attack' && this.rand() < dt * .08) {
    const b = this.nearest(this.buildings, z, o => o.done && !(o.fire > 0) && DEFS[o.type].cost.wood && dist(o, z) < 3);
    if (b) this.ignite(b, 'by a burning corpse');
  }
});
wrap('leaveBody', function (base, z) {
  if (z.type === 'bloater') {
    let hit = false;
    for (const u of this.units) if (!u.inside && dist(u, z) < 3) { u.hp -= 12; this.infect(u, .5, 'from a bloater bursting'); hit = true; }
    this.say(hit ? 'A bloater burst among your people.' : 'A bloater burst.', hit ? 'bad' : '');
  }
  base(z);
});
}
if (typeof module !== 'undefined') module.exports = install; else install(root.Sim);
})(this);
