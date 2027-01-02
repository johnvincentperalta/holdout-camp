/* One check for every camp-life mechanic: 20 traits, 16 events, 20 buildings, 10 research topics, 8 orders, 6 zombie types. */
const assert = require('assert');
const S = require('./sim.js');
const { Game, DEFS, TECH, TRAITS, EVENTS, ORDERS, ZOMBIES, DAY } = S;
let checks = 0;
const ok = (cond, what) => { assert(cond, what); checks++; };
const camp = () => { const g = new Game(5); for (const u of g.units) u.traits = []; Object.assign(g.res, { wood: 100, stone: 100, metal: 100, parts: 20, fuel: 20, food: 100, meals: 40, water: 60, meds: 10 }); g.weather = 'clear'; return g; };
const put = (g, type) => { for (let j = 26; j < 54; j++) for (let i = 26; i < 54; i++) if (g.canPlace(type, i, j, 0)) return g.add(type, i, j, 0, true); throw new Error('no room for ' + type); };
const dawn = g => { g.day = 9; g.rand = () => .99; const before = Object.assign({}, g.res); g.lifeDawn(); return before; };
const rateOf = (g, type, res) => { const u = g.units[0]; u.task = { type, res }; u.morale = 70; return g.rate(u); };
const drain = (g, key, traits) => { const u = g.units[0]; u.traits = traits || []; u.task = null; u[key] = 80; u.seenHp = u.hp; g.updateUnit(u, 1); return 80 - u[key]; };

/* traits: everyone has one or two, the same ones every time, and each changes something */
{
  const g = new Game(5), h = new Game(5);
  ok(g.units.every((u, i) => u.traits.length >= 1 && u.traits.length <= 2 && u.traits.join() === h.units[i].traits.join()), 'traits are stable');
  ok(Object.keys(TRAITS).length === 20, '20 traits');
  const seen = new Set(); for (let id = 0; id < 4000; id++) g.traitsFor(id).forEach(t => seen.add(t));
  ok(seen.size === 20, 'every trait can turn up');
}
for (const [id, t] of Object.entries(TRAITS)) {
  const g = camp(), u = g.units[0], plain = () => { u.traits = []; }, has = () => { u.traits = [id]; };
  const differs = fn => { plain(); const a = fn(); has(); const b = fn(); return Math.abs(a - b) > 1e-9; };
  const mods = Object.keys(t).filter(k => k !== 'name' && k !== 'note');
  for (const k of mods) {
    const probe = {
      work: () => rateOf(g, 'build'), build: () => rateOf(g, 'build'), craft: () => rateOf(g, 'craft'), gather: () => rateOf(g, 'gather'), farm: () => rateOf(g, 'farm'),
      walk: () => { u.x = 0; u.z = 8; u.path = null; g.goTo(u, g.cellTarget(0, 16), .5); return Math.hypot(u.x, u.z - 8); },
      hunger: () => drain(g, 'hunger', u.traits), thirst: () => drain(g, 'thirst', u.traits), tired: () => drain(g, 'energy', u.traits),
      hurt: () => { u.task = null; u.hp = 90; u.seenHp = 90; u.hp = 60; u.hunger = u.thirst = 30; g.updateUnit(u, .001); return u.hp; },
      ill: () => { u.sick = 0; let n = 0; const r = g.rand; g.rand = () => .5; if (g.infect(u, .4)) n = 1; u.sick = 0; if (g.infect(u, .8)) n += 2; g.rand = r; u.sick = 0; return n; },
      learn: () => { u.task = { type: 'build' }; u.skill.build = 0; g.practise(u, 1); return u.skill.build; },
      aim: () => g.aim(u), heal: () => g.healRate(u), carry: () => g.carryMax(u),
      morale: () => { u.task = null; u.morale = 50; g.feel(u, 10); return u.morale; }
    }[k];
    ok(probe && differs(probe), `trait ${id} changes ${k}`);
  }
}

/* buildings: all twenty can be built and each does what it says */
const NEW = ['orchard', 'mushlogs', 'hutch', 'dryrack', 'cistern', 'sandfilter', 'granary', 'toolshed', 'stonecutter', 'cartshed', 'sewing', 'bathhouse', 'library', 'shrine', 'stage', 'playyard', 'beacon', 'armory', 'beartrap', 'tarpit'];
ok(NEW.length === 20 && NEW.every(k => DEFS[k] && DEFS[k].gives), '20 buildings');
for (const k of NEW) { const g = camp(); ok(put(g, k).done, k + ' fits on the map'); }
const gain = (type, res, setup) => { const run = built => { const g = camp(); g.res[res] = 20; if (built) put(g, type); if (setup) setup(g); g.res[res] = 20; dawn(g); return g.res[res]; }; return run(true) - run(false); };
ok(gain('orchard', 'food', g => g.season = () => 'Summer') === 3, 'orchard fruits');
ok(gain('mushlogs', 'food') === 2, 'mushroom logs');
ok(gain('hutch', 'food') === 3, 'rabbit hutch');
{ const g = camp(); put(g, 'cistern'); g.weather = 'rain'; g.res.water = 10; const roll = g.rand; let n = 0; g.day = 1; g.rand = () => n++ ? .99 : .6; g.lifeDawn(); ok(g.weather === 'rain' && g.res.water === 18, 'cistern catches rain'); }
{ const g = camp(), c = g.cap(); put(g, 'cistern'); ok(g.cap() === c + 30, 'cistern stores'); put(g, 'granary'); ok(g.cap() === c + 130, 'granary stores'); }
ok(gain('sandfilter', 'water') === 3, 'sand filter');
{ const g = camp(), k = g.keepFactor(); put(g, 'dryrack'); ok(g.keepFactor() < k, 'drying rack'); }
{ const g = camp(), a = rateOf(g, 'gather', 'wood'), s = rateOf(g, 'gather', 'stone'); put(g, 'toolshed'); ok(rateOf(g, 'gather', 'wood') > a, 'tool shed'); const b = rateOf(g, 'gather', 'stone'); put(g, 'stonecutter'); ok(rateOf(g, 'gather', 'stone') > b && b > s, 'stonecutter'); }
{ const g = camp(), c = g.carryMax(g.units[0]); put(g, 'cartshed'); ok(g.carryMax(g.units[0]) === c + 3, 'handcarts'); }
{ const g = camp(); g.season = () => 'Winter'; const a = drain(g, 'energy'); put(g, 'sewing'); ok(drain(g, 'energy') < a, 'sewing keeps them warm'); }
const moraleWith = (type, job) => { const g = camp(), u = g.units[0]; if (job) u.job = job; u.task = null; const m = () => { u.morale = 50; g.feel(u, 10); return u.morale; }, a = m(); put(g, type); return m() > a; };
ok(moraleWith('bathhouse'), 'bath house spirits'); ok(moraleWith('shrine'), 'shrine spirits'); ok(moraleWith('playyard', 'child'), 'play yard');
{ const g = camp(), u = g.units[0]; put(g, 'bathhouse'); u.sick = 0; g.rand = () => .8; ok(!g.infect(u, 1), 'bath house health'); }
{ const g = camp(), u = g.units[0]; u.task = { type: 'build' }; put(g, 'library'); u.skill.build = 0; g.practise(u, 1); ok(u.skill.build > 1.1, 'book shelter'); }
{ const g = camp(); put(g, 'stage'); for (const u of g.units) u.cheer = 0; dawn(g); ok(g.units.every(u => u.cheer >= 4), 'stage song'); }
{ const g = camp(); put(g, 'beacon'); ok(g.launch('town', 2) && g.expedition.left < S.EXPEDITIONS.town.time, 'beacon'); }
{ const g = camp(), a = g.aim(g.units[0]); put(g, 'armory'); ok(g.aim(g.units[0]) > a, 'armory'); }
for (const trap of ['beartrap', 'tarpit']) { const g = camp(), b = put(g, trap); g.units.forEach(u => u.inside = true); g.addZombie('walker', b.x, b.z); const z = g.zombies[g.zombies.length - 1], hp = z.hp; g.updateZombie(z, .2); ok(z.hp < hp && b.hp < DEFS[trap].hp, trap + ' bites'); }

/* research */
const TOPICS = ['rotation', 'preserving', 'firstaid', 'carpentry', 'packs', 'ballistics', 'sanitation', 'logistics', 'masonry', 'leadership'];
ok(TOPICS.length === 10 && TOPICS.every(t => TECH[t] && (!TECH[t].needs || TECH[TECH[t].needs])), '10 topics');
for (const t of TOPICS) { const g = camp(); g.tech.rifles = true; g.tech.packs = TECH[t].needs === 'packs'; Object.assign(g.res, { food: 100, meds: 20, wood: 100, stone: 100, metal: 100, parts: 20 }); ok(g.startResearch(t), t + ' can be studied'); }
const before = (t, fn) => { const g = camp(), a = fn(g); g.tech[t] = true; return [a, fn(g)]; };
{ const g = camp(), f = put(g, 'farm'); g.tech.rotation = true; f.soil = .7; dawn(g); ok(f.soil > .7, 'crop rotation'); }
{ const [a, b] = before('preserving', g => g.keepFactor()); ok(b < a, 'preserving'); }
{ const [a, b] = before('firstaid', g => g.healRate(g.units[0])); ok(b > a, 'first aid'); }
{ const [a, b] = before('carpentry', g => rateOf(g, 'build')); ok(b > a, 'carpentry'); }
{ const [a, b] = before('packs', g => g.carryMax(g.units[0])); ok(b === a + 2, 'better packs'); }
{ const [a, b] = before('ballistics', g => g.aim(g.units[0])); ok(b > a, 'ballistics'); }
{ const [a, b] = before('sanitation', g => { const u = g.units[0]; u.sick = 0; g.rand = () => .8; return g.infect(u, 1) ? 1 : 0; }); ok(b < a, 'sanitation'); }
{ const walk = g => { const u = g.units[0]; u.x = 0; u.z = 8; u.path = null; u.energy = 90; u.carry = null; g.goTo(u, g.cellTarget(0, 16), .5); return Math.hypot(u.x, u.z - 8); }; const [a, b] = before('logistics', walk); ok(b > a, 'logistics'); }
{ const g = camp(), w = put(g, 'wall'); g.tech.masonry = true; w.hp = 10; dawn(g); ok(w.hp > 10, 'masonry'); }
{ const [a, b] = before('leadership', g => { const u = g.units[0]; u.morale = 50; g.feel(u, 10); return u.morale; }); ok(b > a, 'leadership'); }

/* orders */
ok(Object.keys(ORDERS).length === 8, '8 orders');
const night = g => { g.night = true; for (const u of g.units) Object.assign(u, { hunger: 90, thirst: 90, task: null }); };
{ const g = camp(), u = g.units.find(u => u.job === 'worker'); night(g); g.setOrder('curfew'); ok(g.routine(u, null) && u.task.cover === 'curfew', 'curfew'); g.setOrder('curfew'); ok(!u.task, 'curfew lifted'); }
{ const g = camp(), a = rateOf(g, 'build'), e = drain(g, 'energy'); g.setOrder('doubleshift'); ok(rateOf(g, 'build') > a && drain(g, 'energy') > e, 'long shifts'); }
{ const g = camp(), a = drain(g, 'thirst'); g.setOrder('waterration'); ok(drain(g, 'thirst') < a, 'water ration'); }
{ const run = on => { const g = camp(); if (on) g.setOrder('quiet'); for (let t = 0; t < 40; t += .05) g.step(.05); return g.noise; }; ok(run(true) < run(false), 'quiet work'); }
{ const g = camp(), u = g.units.find(u => u.job === 'worker'), a = g.aim(u); g.setOrder('militia'); ok(g.aim(u) === a * 2, 'everyone fights'); }
{ const g = camp(), u = g.units[0]; night(g); g.night = false; u.sick = 100; g.setOrder('quarantine'); ok(g.routine(u, null) && u.task.cover === 'quarantine', 'quarantine'); }
{ const g = camp(); g.setOrder('feast'); const m = g.res.meals, n = g.units.length; dawn(g); ok(g.res.meals <= m - n && g.units.every(u => u.cheer >= 19), 'feast days'); }
{ const g = camp(), u = g.units[0]; u.job = 'guard'; g.night = true; const a = drain(g, 'energy'); g.setOrder('watch'); ok(drain(g, 'energy') < a, 'night rota'); }

/* events: each can happen, says something and changes the camp */
ok(EVENTS.length === 16, '16 events');
for (const ev of EVENTS) {
  const g = camp(); if (ev.id === 'fox') put(g, 'coop'); if (ev.id === 'broken') put(g, 'tent');
  if (ev.id === 'mushrooms') g.weather = 'rain'; if (ev.id === 'coldsnap') g.season = () => 'Winter'; if (ev.id === 'heatwave') g.season = () => 'Summer'; if (ev.id === 'spring') g.season = () => 'Spring';
  g.noise = 50; for (const u of g.units) Object.assign(u, { energy: 50, thirst: 80, cheer: 0, grief: 0, sick: 0 });
  const snap = () => JSON.stringify([g.res, g.noise, g.units.map(u => [u.energy, u.thirst, u.cheer, u.grief, u.sick]), g.buildings.map(b => b.hp)]);
  ok(ev.when(g), ev.id + ' can happen');
  const a = snap(), said = g.events.length; g.campEvent(ev);
  ok(snap() !== a && g.events.length > said, ev.id + ' happens');
}

/* the new dead */
const KINDS = ['crawler', 'stalker', 'bloater', 'brute', 'burner', 'howler'];
ok(KINDS.every(k => ZOMBIES[k]), '6 kinds');
{ const g = camp(); g.day = 30; const seen = new Set(); for (let i = 0; i < 6000; i++) seen.add(g.zombieType()); ok(KINDS.every(k => seen.has(k)), 'all turn up late on'); g.day = 2; for (let i = 0; i < 2000; i++) assert(!KINDS.includes(g.zombieType()), 'none early'); checks++; }
const spawn = (g, type, x, z) => { g.addZombie(type, x, z); return g.zombies[g.zombies.length - 1]; };
{ const g = camp(), z = spawn(g, 'crawler', 20, 20); g.updateZombie(z, .1); ok(z.crawl, 'crawler crawls'); }
{ const g = camp(), z = spawn(g, 'stalker', 20, 20); g.night = false; const a = g.zombiePace(z); g.night = true; const w = spawn(g, 'walker', -20, -20); ok(g.zombiePace(z) > g.zombiePace(w) && a < g.zombiePace(z), 'stalker hunts at night'); }
{ const g = camp(), u = g.units[0]; u.x = 5; u.z = 5; u.inside = false; const hp = u.hp; g.leaveBody(spawn(g, 'bloater', 5, 6)); ok(u.hp < hp, 'bloater bursts'); }
{ ok(ZOMBIES.brute.smash > 1 && ZOMBIES.brute.hp > ZOMBIES.walker.hp * 2, 'brute'); }
{ const g = camp(), w = put(g, 'wall'); g.units.forEach(u => u.inside = true); const c = S.fineAt(g.cells(w)[0]), z = spawn(g, 'burner', c.x, c.z + .5); let fired = 0; g.ignite = () => fired++; g.rand = () => 0; z.path = [g.cells(w)[0]]; z.repath = 5; g.updateZombie(z, .1); ok(z.anim === 'attack' && fired === 1, 'burner starts fires'); }
{ const g = camp(), h = spawn(g, 'howler', 10, 10), w = spawn(g, 'walker', 11, 10); const near = g.zombiePace(w); w.x = -20; ok(near > g.zombiePace(w), 'howler drives the others'); }

/* a save keeps it all */
{ const g = camp(); g.setOrder('quiet'); g.tech.packs = true; put(g, 'orchard'); const h = new Game(0, g.save()); ok(h.on('quiet') && h.tech.packs && h.count('orchard') === 1 && h.units[0].traits.join() === g.units[0].traits.join(), 'save'); }

console.log('camp life: ' + checks + ' checks passed');
