/* Drawing the colony, touch controls, panels and saving. */
(function () {
'use strict';
const { Game, DEFS, TECH, JOBS, RES, EXPEDITIONS, FEMALE, ZOMBIES, N, CELL, DAY, NIGHT_AT, SIEGE_EVERY, center, cellOf, fineAt, snapQ, TRAITS, ORDERS } = window.Sim;
const $ = id => document.getElementById(id);
const canvas = $('gl'), overlay = $('fx'), ctx = overlay.getContext('2d');
let view;
try { view = new window.View(canvas, window.MODELS); }
catch (e) { $('nogl').hidden = false; return; }

let shadowsOn = true; try { shadowsOn = localStorage.getItem('holdout-camp-shadows') !== 'off'; } catch (_) { /* storage blocked */ }
let trailAt = -99, trailKey = 0, trailFor = null;
const memory = {}; let rowMode = {}, gapAt = 0; const GAPS = [0, .25, .5, 1];
let follow = null, G, speed = 1, tool = null, sel = null, clock = 0, cat = 'Shelter', squad = 3, started = false;
const SAVE = 'holdout-camp-save';
const ROT = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
const cap1 = t => t[0].toUpperCase() + t.slice(1);

/* ---------- decoration outside the map ---------- */

/* ---------- buildings and nature ---------- */
const MODEL = { tent: 'SM_Shelter_Tent_A', cabin: 'SM_Cabin_L1', cabin2: 'SM_Cabin_L2', cabin3: 'SM_Cabin_L3', warehouse: 'SM_Warehouse_A', spikes: 'SM_Spikes_Barricade_B', campfire: 'SM_Campfire_Lit_A',
  tower: 'SM_Watchtower_Wood_L1', tower2: 'SM_Watchtower_Wood_L2', tower3: 'SM_Watchtower_Metal_L3', turret: 'SM_Turret_A', greenhouse: 'SM_Greenhouse_A', well: 'SM_Well_A', kitchen: 'SM_CookPot_A',
  workshop: 'SM_Workbench_A', lab: 'SM_ResearchDesk_A', medbay: 'SM_Shelter_Tent_Medical_A', generator: 'SM_Generator_A', solar: 'SM_SolarPanel_A', lamp: 'SM_Floodlight_A', barricade: 'SM_Sandbags_Straight_A', wire: 'SM_BarbedWire_A', post: 'SM_Sandbags_Ring_A',
  watertower: 'SM_WaterTower_A', sawmill: 'SM_Sawmill_A', forge: 'SM_SmithBench_A', radio: 'SM_RadioMast_A', plant: 'SM_Tree_Pine_C',
  rainbarrel: 'SM_RainBarrel_A', composter: 'SM_Composter_A', smokehouse: 'SM_Smokehouse_A', cellar: 'SM_RootCellar_A', coop: 'SM_ChickenCoop_A', goatpen: 'SM_GoatPen_A', beehive: 'SM_Beehive_A', herbs: 'SM_HerbGarden_A',
  dock: 'SM_FishingDock_A', outhouse: 'SM_Outhouse_A', washstand: 'SM_WashStand_A', bench: 'SM_Bench_A', school: 'SM_School_A', flag: 'SM_FlagPole_A', stall: 'SM_MarketStall_A', woodshed: 'SM_Woodshed_A', memorial: 'SM_Memorial_A',
  bell: 'SM_AlarmBell_A', scarecrow: 'SM_Scarecrow_B', kennel: 'SM_DogKennel_A', dummy: 'SM_TrainingDummy_A', lantern: 'SM_LanternPost_A', trench: 'SM_Trench_A', windmill: 'SM_Windmill_A',
  orchard: 'SM_Orchard_A', mushlogs: 'SM_MushroomLogs_A', hutch: 'SM_RabbitHutch_A', dryrack: 'SM_DryingRack_A', cistern: 'SM_Cistern_A', sandfilter: 'SM_SandFilter_A', granary: 'SM_Granary_A', toolshed: 'SM_ToolShed_A',
  stonecutter: 'SM_Stonecutter_A', cartshed: 'SM_CartShed_A', sewing: 'SM_SewingTable_A', bathhouse: 'SM_BathHouse_A', library: 'SM_Library_A', shrine: 'SM_Shrine_A', stage: 'SM_MusicStage_A', playyard: 'SM_PlayYard_A',
  beacon: 'SM_SignalBeacon_A', armory: 'SM_Armory_A', beartrap: 'SM_BearTraps_A', tarpit: 'SM_TarPit_A' };
const SCALE = { tent: .8, cabin: 1.05, cabin2: 1.05, cabin3: 1.05, medbay: .9, greenhouse: .95, warehouse: 1.1, watertower: 1.35, sawmill: 1.8, forge: 1.15, plant: .35, coop: 1.7, school: 1.05 };
/* loose props from the reference sheets that dress a finished building */
const PROPS = { kitchen: [['SM_SpitRoast_A', 0, 1.25, .8]], sawmill: [['SM_PlankPile_A', 0, 1.35, .9]], forge: [['SM_Anvil_A', .6, .8, .9]] };
/* long, thin pieces that turn to follow the line they are part of */
const LINES = { barricade: 1, wire: 1, trench: 1 };
const WALLS = { wall: 'SM_Wall_Wood_Palisade_A', stonewall: 'SM_Wall_Concrete_A', metalwall: 'SM_Wall_Metal_Corrugated_A' };
const CARS = ['SM_CarWreck_A', 'SM_CarWreck_B', 'SM_CarWreck_C'], HOUSES = ['SM_House_A', 'SM_House_B', 'SM_House_C', 'SM_House_D'];
const RUINS = { factory: 'SM_Ruin_Factory_A', bunker: 'SM_Ruin_Bunker_A' };
const beside = (b, dx, dz) => G.at(b.x + dx * CELL * .9, b.z + dz * CELL * .9);
function wallPieces(type, b) {
  const wallAt = (dx, dz) => { const e = beside(b, dx, dz); return !!e && e.kind === 'building' && DEFS[e.type].wall; };
  const n = wallAt(0, -1), s = wallAt(0, 1), w = wallAt(-1, 0), e = wallAt(1, 0), rot = b.rot;
  const alongX = w || e, alongZ = n || s;
  if (type === 'wall' && alongX && alongZ && !(w && e) && !(n && s)) return [['SM_Corner_Wood_Palisade_A', w && s ? 0 : s && e ? 1 : e && n ? 2 : 3]];
  const name = WALLS[type];
  if (alongX && alongZ) return [[name, 0], [name, 1]];
  return [[name, alongX ? 0 : alongZ ? 1 : rot % 2]];
}
function drawBuilding(type, b, o) {
  const x = b.x, z = b.z, yaw = ROT[b.rot];
  if (LINES[type]) {
    const same = (dx, dz) => { const e = beside(b, dx, dz); return !!e && e.type === type; };
    const alongX = same(-1, 0) || same(1, 0), alongZ = same(0, -1) || same(0, 1);
    if (alongX) view.draw(MODEL[type], x, 0, z, 0, o);
    if (alongZ) view.draw(MODEL[type], x, 0, z, ROT[1], o);
    if (!alongX && !alongZ) view.draw(MODEL[type], x, 0, z, yaw, o);
  } else if (WALLS[type]) { for (const [m, r] of wallPieces(type, b)) view.draw(m, x, 0, z, ROT[r], o); }
  else if (type === 'gate') {
    view.draw('gate_frame', x, 0, z, yaw, o);
    const near = !o.alpha && b.done && G.units.some(u => Math.hypot(u.x - x, u.z - z) < 3) && !G.zombies.some(q => Math.hypot(q.x - x, q.z - z) < 7);
    b.open = (b.open || 0) + ((near ? 1 : 0) - (b.open || 0)) * .15;
    for (const [leaf, side] of [['gate_L', -1], ['gate_R', 1]]) {
      const px = side * 1.808, c = Math.cos(yaw), s = Math.sin(yaw);
      view.draw(leaf, x + c * px, .04, z - s * px, yaw + side * (b.open || 0) * 1.5, o);
    }
  } else if (type === 'farm') view.draw('SM_FarmPlot_Stage' + b.stage + '_' + ['Empty', 'Sprout', 'Growing', 'Ripe'][b.stage], x, 0, z, yaw, o);
  else if (type === 'stores') { view.draw('SM_Crate_A', x - .35, 0, z - .2, .2, o); view.draw('SM_Crate_B', x + .5, 0, z + .3, -.3, o); view.draw('SM_Barrel_Wood_A', x + .45, 0, z - .5, 0, o); }
  else view.draw(MODEL[type], x, 0, z, type === 'turret' && b.yaw !== undefined ? b.yaw : yaw, SCALE[type] ? Object.assign({ scale: SCALE[type] }, o) : o);
  if (b.done && !o.alpha) for (const [m, dx, dz, k] of PROPS[type] || []) view.draw(m, x + dx, 0, z + dz, 0, { scale: k, tint: o.tint });
  if (type === 'windmill') view.draw('SM_WindmillBlades_A', x + Math.sin(yaw) * .48, 3.82 * (o.sy || 1), z + Math.cos(yaw) * .48, yaw, Object.assign({ roll: o.alpha ? 0 : clock * (G.weather === 'storm' ? 5 : 1.8) }, o));
}
/* animals: legs, head and tail follow how far the creature has really moved since the last frame */
const herd = new Map(), STEP = { SM_Deer_A: [1.5, 3], SM_Goat_A: [.75, 9], SM_Dog_A: [.8, 1.8], SM_Wolf_A: [1.4, 3], SM_Rabbit_A: [.75, 0], SM_Chicken_A: [.3, 9], SM_Crow_A: [.3, 9] };
function critter(key, name, x, z, yaw, o = {}) {
  const [stride, fast] = STEP[name], k = o.scale || 1;
  let st = herd.get(key);
  if (!st) herd.set(key, st = { x, z, at: clock, phase: Math.random(), move: 0, pace: 0, graze: 0, frame: 0 });
  if (st.frame !== frameNo) {
    st.frame = frameNo;
    const dt = Math.max(0, Math.min(.1, clock - st.at)), far = Math.hypot(x - st.x, z - st.z), ease = r => 1 - Math.exp(-r * dt);
    st.at = clock; st.x = x; st.z = z;
    if (far < 1.5 && dt) {
      st.phase = (st.phase + far / (stride * k)) % 1;
      st.pace += (far / dt - st.pace) * ease(6);
      st.move += (Math.min(1, far / dt / (stride * k * .7)) - st.move) * ease(9);
    } else if (dt) st.move *= 1 - ease(9);
    if (st.move < .02) st.move = 0;
    st.graze += ((o.graze && st.move < .1 ? 1 : 0) - st.graze) * ease(4);
    const gait = name === 'SM_Rabbit_A' ? 'hop' : st.pace > fast ? 'gallop' : st.pace > fast * .55 ? 'trot' : 'walk';
    st.bones = window.Anim.beast(window.BEASTS[name], { phase: st.phase, move: st.move, gait, graze: st.graze, attack: o.attack, fly: o.fly, wag: o.wag, t: clock, id: o.id || 0 });
  }
  view.draw(name, x, o.y || 0, z, yaw, { bones: st.bones, scale: k, tint: o.tint });
}
/* animals that live at a building: purely for show */
function livestock() {
  const mill = (b, n, name, r, k) => { for (let i = 0; i < n; i++) {
    // wander round in short walks with a stop to feed between them
    const span = 5 + i, u = (clock + i * 3.1 + b.id) / span, leg = Math.floor(u), f = Math.min(1, (u - leg) / .6), s = f * f * (3 - 2 * f);
    const spot = n => { const a = n * 2.4 + i * 2.1 + b.id, w = r * (.35 + .65 * Math.abs(Math.sin(n * 1.7 + i))); return [b.x + Math.cos(a) * w, b.z + Math.sin(a) * w]; };
    const from = spot(leg), to = spot(leg + 1), going = f < 1;
    critter('pen' + b.id + ':' + i, name, from[0] + (to[0] - from[0]) * s, from[1] + (to[1] - from[1]) * s, Math.atan2(to[0] - from[0], to[1] - from[1]), { scale: k, graze: !going, id: i });
  } };
  for (const b of G.buildings) {
    if (!b.done) continue;
    if (b.type === 'coop') mill(b, G.night ? 1 : 3, 'SM_Chicken_A', 1.3, 1.15);
    else if (b.type === 'goatpen') mill(b, 2, 'SM_Goat_A', 1.1, .95);
    else if (b.type === 'beehive' && !G.night && !G.cold()) for (let i = 0; i < 6; i++) view.draw('bolt', b.x + Math.cos(clock * 2.3 + i) * (.4 + i * .08), 1 + Math.sin(clock * 3 + i * 2) * .3, b.z + Math.sin(clock * 1.9 + i * 1.7) * .7, 0, { scale: .3 });
  }
  for (const d of G.dogs) critter(d, 'SM_Dog_A', d.x, d.z, d.yaw, { wag: 9, id: d.id || 1 });
  for (const c of G.crows) for (let i = 0; i < 4; i++) {
    const hop = Math.max(0, Math.sin(clock * 6 + i * 2) - .7) * .5;
    critter(c.x + ':' + c.z + ':' + i, 'SM_Crow_A', c.x + Math.cos(i * 1.8) * .9, c.z + Math.sin(i * 2.4) * .9, i * 1.7 + Math.sin(clock * .4 + i), { scale: 1.5, y: hop, graze: hop === 0, id: i });
  }
}
/* loose things that collect where work happens */
function clutter() {
  const free = (x, z) => Math.abs(x) < N && Math.abs(z) < N && G.freeAt(x, z) && !G.at(x, z);
  const put = (name, b, dx, dz, yaw, k) => { if (b && free(b.x + dx, b.z + dz)) view.draw(name, b.x + dx, 0, b.z + dz, yaw || 0, { scale: k || 1 }); };
  const first = t => G.buildings.find(b => b.done && b.type === t);
  if (G.res.wood > 40) put('SM_LogPile_A', G.stores, -2.3, -.2, 1.57, .9);
  if (G.res.stone + G.res.metal > 50) put('SM_CrateStack_A', G.stores, 2.2, .4, .4);
  if (G.res.food > 50) put('SM_Sacks_A', first('kitchen'), -1.9, .2, .5);
  put('SM_CrateStack_A', first('warehouse'), 0, 3.4, 0);
  put('SM_Wheelbarrow_A', G.buildings.find(b => G.isSite(b) && !DEFS[b.type].wall), 2.4, .6, -.8);
  if (G.trader) put('SM_HandCart_A', G.stores, -3.8, 1.8, .9);
  put('SM_HayBale_A', first('goatpen'), 3, 0, .3);
  if (G.season() === 'Autumn') put('SM_HayBale_A', first('farm'), 2.4, -.4, 1.2);
  put('SM_LaundryLine_A', first('cabin') || first('cabin2') || first('cabin3'), 0, -2.6, 0);
  for (const r of G.rubble) if (free(r.x, r.z)) view.draw('SM_Rubble_A', r.x, 0, r.z, r.x);
}
function ring(x, z, r, color) { view.draw('disc', x, .07, z, 0, { scale: r, alpha: .13, tint: color }); }
/* corner posts and a structure that rises as the work goes in */
function drawSite(b) {
  const done = b.progress / DEFS[b.type].work, hw = b.w * CELL / 2 - .15, hd = b.d * CELL / 2 - .15;
  const h = DEFS[b.type].solid || DEFS[b.type].wall ? 1 : .35;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) view.draw('post', b.x + sx * hw, 0, b.z + sz * hd, 0, { sy: h * (b.w > 1 ? 1.4 : 1) });
  if (Object.values(b.delivered).some(n => n > 0) && done < .8) view.draw((b.delivered.stone || 0) > (b.delivered.wood || 0) ? 'load_stone' : 'load_wood', b.x, -1.05, b.z + hd - .3, b.id, {});
  if (done > 0) drawBuilding(b.type, b, { sy: .12 + .88 * done });
}
function drawNode(n) {
  if (n.type === 'tree') {
    // standing trees are drawn by the forest, a square at a time
    if (n.stump) view.draw('SM_Stump_A', n.x, 0, n.z, n.yaw);
    else if (!window.Forest.standing(n)) view.draw(window.Forest.kind(n.i, n.j, n.id), n.x, 0, n.z, n.yaw, { scale: .2 + (3 - (n.sapling || 0)) * .18 });
  }
  else if (n.type === 'rock') view.draw(n.amount > 0 ? (n.variant % 2 ? 'SM_Rock_Cluster_A' : 'SM_Rock_Medium_B') : 'SM_Rock_GravelPile_A', n.x, 0, n.z, n.yaw, { scale: .85 });
  else if (n.type === 'berry') view.draw(n.amount > 0 ? 'SM_Bush_BerryRed_A' : 'SM_Bush_B', n.x, 0, n.z, n.yaw);
  else if (n.type === 'scrap') view.draw(n.amount > 0 ? CARS[n.model || 0] : 'SM_Tyre_A', n.x, 0, n.z, n.yaw, { scale: n.w * n.d > 1 ? 1 : .45 });
  else if (n.type === 'ruin') view.draw(n.ruin === 'house' ? HOUSES[n.model || 0] : RUINS[n.ruin], n.x, 0, n.z, n.yaw || 0, { scale: n.ruin === 'house' ? 1 : n.w > 3 ? 1.35 : 1.1 });
  else if (n.type === 'nest') view.draw('SM_ZombieNest_A', n.x, 0, n.z, n.yaw, { scale: 1.3 + Math.sin(clock * 2 + n.id) * .04 });
  else if (n.type === 'mushroom') view.draw('SM_Mushrooms_A', n.x, 0, n.z, n.id, { scale: 1.4 });
  else if (n.type === 'herb') view.draw('SM_Flowers_White_A', n.x, 0, n.z, n.id, { scale: 1.3 });
  else {
    view.draw('shore', n.x, 0, n.z, n.id * 1.7, { tint: G.weather === 'snow' ? [.9, .92, .96, .7] : undefined });
    view.draw('water', n.x, 0, n.z, n.id * 2.4);
    if (n.id % 3 === 0) view.draw('SM_Cattails_A', n.x + .7, 0, n.z - .6, n.id);
    if (n.id % 3 === 1 && !G.cold()) view.draw('SM_LilyPads_A', n.x - .2, .02, n.z + .3, n.id);
  }
}

/* ---------- characters ---------- */
const HIPS = window.CHARS.hips, BIG = 1.14;   // people are drawn a touch over life size so they read on a phone
const OUTFITS = { worker: ['Worker', 'Hoodie', 'Denim'], gatherer: ['Gatherer', 'Masked'], hunter: ['Hunter', 'Camo'], soldier: ['Soldier', 'Military'], engineer: ['Engineer', 'Jumpsuit'] };
const CROWD = { screamer: ['Mutant'], walker: ['Walker', 'Civilian', 'Nurse', 'Police', 'Hazmat', 'Cone'], infected: ['Infected', 'Mutant'],
  crawler: ['Walker', 'Civilian'], stalker: ['Runner'], bloater: ['Infected'], brute: ['Heavy'], burner: ['Mutant'], howler: ['Mutant'] };
const BUILD = { crawler: [.82], stalker: [1, [.1, .12, .28, .5]], bloater: [1.2, [.55, .75, .2, .45]], brute: [1.45, [.3, .2, .18, .3]], burner: [1.05, [1, .35, .05, .5]], howler: [1.1, [.55, .25, .8, .45]] };
function charKind(e) {
  if (e.job === 'child') return FEMALE.has(e.name.split(' ')[0]) ? 'S_Hoodie_F' : 'S_Hoodie';
  if (e.kind === 'zombie') { const l = CROWD[e.type]; return 'Z_' + (l ? l[e.id % l.length] : cap1(e.type)); }
  const female = FEMALE.has(e.name.split(' ')[0]);
  let list = OUTFITS[e.job] || [cap1(e.job)];
  if (female && e.job === 'farmer') list = ['Farmer', 'Cook'];
  const name = 'S_' + list[e.id % list.length];
  if (!female) return name === 'S_Cook' ? 'S_Farmer' : name;
  return HIPS[name + '_F'] ? name + '_F' : name === 'S_Cook' ? name : 'S_' + cap1(e.job) + '_F';
}
function clipFor(u) {
  const t = u.task && u.task.type;
  let clip = 'Idle', tool = (u.job === 'guard' || u.job === 'soldier' || u.job === 'hunter') && t !== 'sleep' ? 'Rifle' : null;
  if (u.anim === 'sleep') return ['Rest', null];
  if (u.anim === 'aim') return ['Aim', 'Rifle'];
  if (u.anim === 'walk') clip = u.carry ? 'Carry' : t === 'flee' || t === 'fight' || t === 'assault' ? 'Run' : 'Walk';
  if (u.anim === 'work') {
    tool = null; clip = 'Work';
    if (u.fighting) clip = 'Fight';
    else if (t === 'gather') {
      const tree = u.task.res === 'wood' && u.task.target.type === 'tree';
      clip = u.task.res === 'food' ? 'Harvest' : tree ? 'Gather' : 'Mine'; tool = u.task.res === 'food' ? null : tree ? 'Axe' : 'Hammer';
    }
    else if (t === 'build' || t === 'repair' || t === 'service') { clip = 'Build'; tool = 'Hammer'; }
    else if (t === 'clear') { clip = 'Gather'; tool = 'Axe'; }
    else if (t === 'burn') clip = 'Harvest';
    else if (t === 'farm') { clip = u.task.target.stage === 3 ? 'Harvest' : 'Farm'; tool = clip === 'Farm' ? 'Hoe' : null; }
    else if (t === 'eat' || t === 'sip') clip = 'Eat';
    else if (t === 'train') clip = 'Fight';
    else if (t === 'craft') {
      clip = u.task.make === 'meals' ? 'Cook' : u.task.target.type === 'forge' ? 'Mine' : 'Work';
      if (clip === 'Mine') tool = 'Hammer';
    }
    else if (t === 'study') clip = 'Read';
    else if (t === 'treat') clip = 'Tend';
    else if (t === 'draw') clip = 'Draw';
    else if (t === 'douse') clip = 'Douse';
    else if (t === 'fish') clip = 'Fish';
  }
  // people who have stopped beside each other talk, taking turns
  if (clip === 'Idle' && t === 'social') clip = 'Talk';
  return [clip, tool];
}
/* each kind of walking dead carries itself its own way */
function zombieClip(e) {
  if (e.anim === 'attack') return 'Attack';
  if (e.type === 'screamer' || e.type === 'howler') { if (e.anim === 'idle' || (clock + e.id * 1.3) % 9 < 2.4) return 'Scream'; }
  if (e.anim === 'idle') return 'Idle';
  if (e.crawl) return 'Crawl';
  if (e.type === 'runner') return 'Chase';
  if (e.type === 'infected') return 'Run';
  if (e.type === 'stalker') return 'Prowl';
  if (e.type === 'brute' || e.type === 'heavy' || e.type === 'bloater') return 'Stomp';
  if (e.nest) return 'Wander';
  return ['Walk', 'Limp', 'Walk', 'Lurch'][e.id % 4];
}
const seen = new Map();
/* metres covered by one turn of each moving clip, so feet keep up with the ground instead of sliding */
const STRIDE = { Walk: 1.35, Run: 2.3, Chase: 2.1, Wander: .95, Carry: 1.2, Crawl: .8, Limp: 1.05, Lurch: 1.2, Stomp: 1.4, Prowl: 1.6 };
const turnTo = (a, b) => { let d = (b - a) % 6.2832; if (d > 3.1416) d -= 6.2832; if (d < -3.1416) d += 6.2832; return d; };
const clamp1 = (v, m) => Math.max(-m, Math.min(m, v));
/* works out once per frame how a body is moving, then draws it (again for each shadow pass) */
function animate(e) {
  let st = seen.get(e);
  if (!st) seen.set(e, st = { px: { x: e.x, v: 0 }, pz: { x: e.z, v: 0 }, nod: { x: 0, v: 0 }, arm: { x: 0, v: 0 }, sway: { x: 0, v: 0 }, feet: [{ on: false, w: 0 }, { on: false, w: 0 }], clip: '', t0: clock, hp: e.hp, hit: 0, x: e.x, z: e.z, yaw: e.yaw, at: clock, phase: e.id * .37 % 1, speed: 0, lean: 0, bank: 0, look: 0, kick: 0, jolt: 0, shot: 0 });
  if (st.frame === frameNo) return st;
  st.frame = frameNo;
  const dt = st.dt = Math.max(0, Math.min(.1, clock - st.at)), ease = k => 1 - Math.exp(-k * dt); st.at = clock;
  st.kind = charKind(e);
  if (st.hp - e.hp > 6) { st.hit = clock + .45; st.jolt = 1; }
  st.hp = e.hp;
  if (e.shot > st.shot + .5) st.kick = 1;
  st.shot = e.shot || 0;
  // the drawn body has weight: it follows the simulated one on a spring, and never far behind
  const jumped = Math.hypot(e.x - st.px.x, e.z - st.pz.x) > 1.5;
  if (jumped) { st.px = { x: e.x, v: 0 }; st.pz = { x: e.z, v: 0 }; }
  const ox = st.px.x, oz = st.pz.x;
  window.Motion.spring(st.px, e.x, 16, 1, dt); window.Motion.spring(st.pz, e.z, 16, 1, dt); st.x = e.x; st.z = e.z;
  const moved = jumped ? 0 : Math.hypot(st.px.x - ox, st.pz.x - oz);
  const speed = dt ? Math.min(6, moved / dt) : st.speed, was = st.speed;
  st.speed += (speed - st.speed) * ease(8);
  st.lean += (clamp1(st.speed * .04 + (dt ? (st.speed - was) / dt * .025 : 0), .22) - st.lean) * ease(6);
  const turn = turnTo(st.yaw, e.yaw) * ease(11); st.yaw += turn;
  st.bank += (clamp1(dt ? -turn / dt * .035 * Math.min(1, st.speed) : 0, .2) - st.bank) * ease(7);
  st.kick *= Math.exp(-9 * dt); st.jolt *= Math.exp(-7 * dt);
  // eyes on the nearest thing worth watching
  let near = null, nd = 9;
  for (const o of e.kind === 'zombie' ? G.units : G.zombies) { if (o.inside) continue; const d = Math.hypot(o.x - e.x, o.z - e.z); if (d < nd) { nd = d; near = o; } }
  st.look += ((near ? clamp1(turnTo(st.yaw, Math.atan2(near.x - e.x, near.z - e.z)), 1.1) : Math.sin(clock * .5 + e.id) * .25) - st.look) * ease(5);

  let clip, tool = null;
  if (e.kind === 'zombie') clip = zombieClip(e);
  else [clip, tool] = clipFor(e);
  if (st.hit > clock && (clip === 'Idle' || clip === 'Aim' || clip === 'Walk')) clip = 'Hit';
  if (clip !== st.clip) { st.from = st.clip ? [st.clip, st.time] : null; st.mix = 0; st.clip = clip; st.t0 = clock - (clip === 'Hit' ? 0 : (e.id % 7) * .13); }
  st.tool = tool;
  if (STRIDE[clip]) { st.phase = (st.phase + moved / STRIDE[clip]) % 1; st.time = st.phase * window.Anim.duration(st.kind, clip); }
  else st.time = clock - st.t0;
  st.mix = Math.min(1, st.mix + dt / .18);

  // small movements layered over the clip
  const still = clip === 'Idle' || clip === 'Aim' || clip === 'Talk', breath = still ? Math.sin(clock * 1.9 + e.id) * .03 : 0;
  const zed = e.kind === 'zombie', gait = Math.sin(st.phase * 6.2832), hurt = !zed && e.bleed > 0 ? .25 : 0;
  const add = st.add = { spine: [st.lean + hurt - st.jolt * .35, 0, st.bank * .5], chest: [breath - st.kick * .2, st.look * .25, st.bank * .5], head: [-st.lean * .5 - st.kick * .08, st.look * .7, 0] };
  if (zed && !e.crawl) {   // every one of them shambles a little differently
    add.hips = [0, 0, gait * (e.id % 3 ? .07 : .15)];
    add.spine[0] += (e.id % 4) * .05; add.head[2] = (e.id % 5 - 2) * .13 + Math.sin(clock * 2.3 + e.id) * .06;
  }
  // loose weight: the head nods and the arms swing late when the body speeds up, stops or is struck
  const accel = dt ? clamp1((st.speed - was) / dt, 8) : 0, M = window.Motion;
  M.spring(st.nod, -accel * .025 - st.jolt * .5, 11, .35, dt); M.spring(st.arm, -accel * .05 + st.jolt * .6, 8, .3, dt); M.spring(st.sway, clamp1(dt ? -turn / dt * .09 : 0, .5), 7, .35, dt);
  add.head[0] += st.nod.x; add.chest[2] += st.sway.x * .3;
  if (!st.tool || clip === 'Walk' || clip === 'Run') { add.armL = [st.arm.x, 0, st.sway.x * .5]; add.armR = [st.arm.x, 0, st.sway.x * .5]; add.forearmL = [st.arm.x * .6, 0, 0]; add.forearmR = [st.arm.x * .6, 0, 0]; }
  return st;
}
/* keeps a planted foot fixed to the ground while the body passes over it */
function planter(st, x, z, yaw, scale, moving) {
  const c = Math.cos(yaw), s = Math.sin(yaw), dt = st.dt || 0;
  return (side, a) => {
    const wx = x + (a[0] * c + a[2] * s) * scale, wz = z + (a[2] * c - a[0] * s) * scale;
    const p = window.Motion.plant(st.feet[side], wx, wz, a[1] - .1, moving, dt);
    if (!p) return null;
    const dx = (p[0] - x) / scale, dz = (p[1] - z) / scale;
    return [dx * c - dz * s, st.feet[side].w > 0 ? a[1] + (.1 - a[1]) * st.feet[side].w : a[1], dx * s + dz * c];
  };
}
function person(e) {
  const st = animate(e), y = e.tower ? ({ tower: 3, tower2: 4, tower3: 4.6 }[e.tower.type] || 0) : 0;
  const made = e.kind === 'zombie' && BUILD[e.type];
  st.scale = (e.job === 'child' ? .64 : made ? made[0] : 1) * BIG; st.y = y;
  drawChar(st.kind, st.px.x, y, st.pz.x, st.yaw, st.clip, st.time, st.tool, e.carry && st.clip === 'Carry' ? e.carry.res : null, st.scale, e.type === 'screamer' ? [.85, .2, .5, .45] : made ? made[1] : undefined, st);
}
function drawChar(kind, x, y, z, yaw, clip, time, tool, load, scale, tint, mod) {
  // one pose per body per frame, reused by every shadow pass
  let bones = mod && mod.posed === frameNo && mod.bones;
  if (!bones) {
    if (mod) mod.plant = STRIDE[clip] && clip !== 'Crawl' && y === 0 && !(x > 900) ? planter(mod, x, z, yaw, scale || 1, true) : null;
    bones = window.Anim.pose(kind, clip, time, mod);
    if (mod) { mod.posed = frameNo; mod.bones = bones; mod.joints = window.Anim.joints(); }
  }
  view.draw(kind, x, y, z, yaw, { bones, scale, tint });
  if (tool) view.draw('tool_' + tool, x, y, z, yaw, { bones });
  if (load) view.draw(load === 'wood' ? 'load_wood' : load === 'stone' || load === 'metal' ? 'load_stone' : 'load_food', x, y, z, yaw);
}
const st_hit = z => ({ scale: 1.1, tint: z.anim === 'attack' && Math.sin(clock * 12) > .6 ? [.8, .15, .1, .35] : undefined });
/* the fallen are ragdolls: thrown by whatever hit them and left lying the way they landed */
const rags = new Map();
function tumble(e, st) {
  const c = Math.cos(st.yaw), s = Math.sin(st.yaw), k = st.scale || 1;
  const pos = st.joints.map(j => [st.px.x + (j[0] * c + j[2] * s) * k, st.y + j[1] * k, st.pz.x + (j[2] * c - j[0] * s) * k]);
  // away from whoever was nearest
  let from = null, fd = 1e9; for (const o of e.kind === 'zombie' ? G.units : G.zombies) { const d = Math.hypot(o.x - e.x, o.z - e.z); if (d < fd) { fd = d; from = o; } }
  const away = from && fd > .01 ? [(e.x - from.x) / fd, (e.z - from.z) / fd] : [-s, -c], force = 2 + Math.random() * 2;
  rags.set(e.id, { kind: st.kind, x: st.px.x, z: st.pz.x, doll: new window.Motion.Ragdoll(pos, [away[0] * force, .8, away[1] * force]), bones: null, t0: clock, dead: e.kind === 'zombie', frame: 0 });
}
function fallen() {
  for (const [e, st] of seen) {
    if ((e.kind === 'zombie' ? G.zombies : G.units).includes(e)) continue;
    if (e.hp <= 0 && st.kind && st.joints && !e.inside) tumble(e, st);
    seen.delete(e);
  }
  const lying = new Set(G.bodies.map(b => b.seed));
  for (const [id, r] of rags) {
    // the dead stay while their body does; our own are carried away after a while
    if (r.dead ? !lying.has(id) && clock - r.t0 > 6 : clock - r.t0 > 9) { rags.delete(id); continue; }
    if (r.frame !== frameNo) { r.frame = frameNo; if (!r.doll.asleep || !r.bones) { r.doll.step(Math.min(.05, Math.max(0, clock - (r.at || clock)))); r.bones = r.doll.skin(window.Anim.bones, r.x, r.z); } r.at = clock; }
    view.draw(r.kind, r.x, 0, r.z, 0, { bones: r.bones });
  }
}

/* ---------- frame ---------- */
function nightAmount() {
  const t = (G.time % DAY) / DAY, k = (a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
  return t < .06 ? 1 - k(0, .06) : k(NIGHT_AT - .06, NIGHT_AT + .03);
}
/* one flat outline the size of a footprint given in tiles */
function plot(x, z, w, d, y, alpha, tint) { view.draw('pad', x, y, z, 0, { basis: [1, 0, 0, 0, 1, 0, 0, 0, 1], size: [w * CELL - .12, 1, d * CELL - .12], alpha, tint }); }
function claimEdge() {
  const r = G.claim() * CELL;
  for (let p = -r + 1; p < r; p += 2) for (const [x, z] of [[p, -r], [p, r], [-r, p], [r, p]]) view.draw('pad', x, .06, z, 0, { scale: .45, tint: [.95, .72, .1, 1] });
}
let frameNo = 0;
function render() {
  frameNo++;
  const nt = G.night ? Math.max(nightAmount(), .15) : nightAmount();
  const light = window.FX.light(G, nt), jolt = window.FX.offset(clock);
  view.cam.x += jolt[0]; view.cam.z += jolt[1];
  view.begin(nt, light, window.FX.lamps(G, view.cam), clock);
  window.Forest.prepare(view, G);
  if (shadowsOn) view.shadows(light, scene, clock);   // before anything is painted, so the ground catches them too
  const [out, field] = GROUND[G.weather === 'snow' ? 'Snow' : G.weather === 'drought' ? 'Dry' : G.season()];
  view.draw('pad', 0, -.02, 0, 0, { scale: 520, tint: [...out, 1] });
  view.draw(land(field), 0, 0, 0);
  view.blend(true);
  const shadow = (x, z, r) => view.draw('disc', x, .02, z, 0, { scale: r, alpha: shadowsOn ? .08 : .24 });
  if (!shadowsOn) for (const n of G.nodes) if (n.type === 'tree' && n.amount > 0) shadow(n.x + .5, n.z + .4, 1.3);
  for (const u of G.units) if (!u.tower && !u.inside) shadow(u.x, u.z, .42);
  if (nt > .3) for (const b of G.buildings) if (b.done && G.occupied(b)) view.draw('disc', b.x, .03, b.z, 0, { scale: Math.max(b.w, b.d) * 1.45, alpha: .3, tint: [1, .78, .3, 1] });
  for (const z of G.zombies) shadow(z.x, z.z, z.type === 'heavy' ? .62 : .42);
  for (const d of G.deer) shadow(d.x, d.z, .6);
  if (sel && !sel.gone) view.draw('disc', sel.x, .04, sel.z, 0, { scale: sel.kind === 'unit' ? .8 : Math.max(sel.w, sel.d) * 1.3, alpha: .6, tint: [.95, .72, .1, 1] });
  if (G.order && !G.order.gone) view.draw('disc', G.order.x, .05, G.order.z, 0, { scale: 4 + Math.sin(clock * 5) * .4, alpha: .5, tint: [1, .25, .15, 1] });
  window.FX.ground(view);
  if (sel && sel.kind === 'unit' && !sel.inside) route(sel);
  view.blend(false);

  scene();
  window.FX.birds(view, clock);

  view.blend(true);
  window.FX.particles(view);
  window.GFX.draw(view, G, nt);
  for (const b of G.buildings) {
    if (b.done) continue;
    plot(b.x, b.z, b.w, b.d, .05, .28, [.95, .72, .1, 1]);
    drawBuilding(b.type, b, { alpha: .22 });
  }
  if (tool) {
    const def = DEFS[tool.type], w = tool.rot % 2 ? def.d : def.w, d = tool.rot % 2 ? def.w : def.d, c = center(tool.i, tool.j, w, d);
    const cells = tool.run || [[tool.i, tool.j]];
    for (const [ci, cj] of cells) {
      const ok = G.canPlace(tool.type, ci, cj, tool.rot, tool.moving), at = tool.run ? center(ci, cj) : c;
      const tint = ok ? [.3, 1, .35, .45] : [1, .2, .15, .6];
      plot(at.x, at.z, w, d, .08, .4, [tint[0], tint[1], tint[2], 1]);
      const turn = isWall(tool.type) && tool.run && tool.run.length > 1 ? (cells[0][1] === cells[cells.length - 1][1] ? 0 : 1) : tool.rot;
      drawBuilding(tool.type, { ...at, i: ci, j: cj, rot: turn, stage: 0 }, { alpha: .65, tint });
    }
    if (def.range) ring(c.x, c.z, def.range, [.95, .9, .4, 1]);
  } else if (sel && !sel.gone && sel.kind === 'building' && DEFS[sel.type].range) ring(sel.x, sel.z, DEFS[sel.type].range, [.95, .9, .4, 1]);
  if (prefs.ranges) for (const b of G.buildings) if (b.done && DEFS[b.type].range) ring(b.x, b.z, DEFS[b.type].range, [.95, .9, .4, 1]);
  view.blend(false);
  if (tool) claimEdge();
  labels();
  view.cam.x -= jolt[0]; view.cam.z -= jolt[1];
}
/* the way the chosen survivor is walking */
function route(u) {
  let x = u.x, z = u.z;
  for (const c of (u.path || []).slice(0, 40)) {
    const p = fineAt(c), n = Math.ceil(Math.hypot(p.x - x, p.z - z) / .8);
    for (let k = 1; k <= n; k++) view.draw('disc', x + (p.x - x) * k / n, .06, z + (p.z - z) * k / n, 0, { scale: .16, alpha: .9, tint: [.95, .72, .1, 1] });
    x = p.x; z = p.z;
  }
}
/* everything that stands on the ground; drawn once as shadows and once for real */
function scene() {
  window.FX.debris(view);
  window.Forest.draw(view);
  for (const n of G.nodes) drawNode(n);
  for (const b of G.buildings) {
    if (b.done) drawBuilding(b.type, b, { tint: b.hp < DEFS[b.type].hp * .5 || b.broken ? [.35, .1, .05, .35] : undefined, glow: b.type === 'campfire' || b.type === 'lantern' || b.type === 'lamp' && G.power.on });
    else { view.draw('pad', b.x, .03, b.z, 0, { scale: Math.max(b.w, b.d) * 1.8, tint: [.55, .4, .22, 1] }); drawSite(b); }
  }
  for (const d of G.deer) critter(d, d.sp === 'rabbit' ? 'SM_Rabbit_A' : 'SM_Deer_A', d.x, d.z, d.yaw, { scale: d.sp ? 1.25 : 1, graze: !d.to && Math.sin(clock * .35 + d.id) > -.2, id: d.id });
  livestock(); clutter();
  for (const u of G.units) if (!u.inside) person(u);
  for (const b of G.bodies) if (!rags.has(b.seed)) drawChar('Z_' + (CROWD[b.type] ? CROWD[b.type][b.seed % CROWD[b.type].length] : cap1(b.type)), b.x, 0, b.z, b.yaw, 'Die', 30, null, null, BIG);
  for (const g of G.graves) view.draw('grave', g.x, 0, g.z, 0);
  if (G.trader) drawChar('S_Jumpsuit', G.stores.x - 2.2, 0, G.stores.z + 1.2, .8, 'Idle', clock, null, null, BIG);
  for (const b of G.buildings) if (b.fire > 0) for (let k = 0; k < 6; k++) {
    const a = k * 2.4 + b.id, x = b.x + Math.cos(a) * b.w * .7, z = b.z + Math.sin(a) * b.d * .7, f = (clock * 1.7 + k * .37) % 1;
    view.draw('flame', x, .4 + (k % 3) * .7, z, a, { scale: .9 + Math.sin(clock * 11 + k) * .25, glow: true });
    view.draw('smoke', x + f, 2.4 + f * 3, z, a, { scale: 1 - f * .5 });
  }
  for (const z of G.zombies) {
    if (z.type === 'wolf') critter(z, 'SM_Wolf_A', z.x, z.z, z.yaw, Object.assign({ attack: z.anim === 'attack' ? 1 : 0, id: z.id }, st_hit(z)));
    else person(z);
  }
  fallen();
  for (const s of G.shots) for (let k = .15; k < 1; k += .2) view.draw(s.kind || 'bolt', s.a.x + (s.b.x - s.a.x) * k, s.a.y + (s.b.y - s.a.y) * k, s.a.z + (s.b.z - s.a.z) * k, 0, { glow: true });

}
const GROUND = { Spring: [[.47, .68, .22], [.52, .74, .25]], Summer: [[.52, .66, .21], [.6, .73, .25]], Autumn: [[.58, .55, .22], [.67, .62, .26]], Winter: [[.55, .62, .48], [.66, .72, .58]], Snow: [[.82, .86, .9], [.92, .95, .98]], Dry: [[.66, .6, .28], [.76, .7, .34]] };
/* the valley floor: one mesh, mottled by the map's own noise, with its roads worn in. Rebuilt when the season or map changes. */
let landKey = '';
function land(field) {
  if (clock - trailAt > 4 || G !== trailFor) { trailAt = clock; trailFor = G; let sum = 0; for (const c in G.paths) sum += Math.min(8, G.paths[c]); trailKey = Math.round(sum / 60); }
  const key = G.mapSeed + ':' + field.join() + ':' + (G.road || []).length + ':' + trailKey + ':' + G.weather;
  if (key === landKey) return 'land';
  landKey = key;
  const noise = window.Sim.noise(G.mapSeed || 1), pos = [], col = [];
  const jit = (i, j) => [(noise(i + 300, j, 1.7) - .5) * .9, (noise(i, j + 300, 1.7) - .5) * .9];
  const corner = (i, j) => { const [a, b] = i % 2 || j % 2 ? jit(i, j) : [0, 0]; return [(i + a) * CELL - N, -.008, (j + b) * CELL - N]; };
  // how worn the earth is at each corner: old roads, and where people actually walk
  const worn = new Map(), wear = (i, j, v) => { const k = j * 1000 + i; worn.set(k, Math.min(1, (worn.get(k) || 0) + v)); };
  for (const c in G.paths) if (G.paths[c] > 1) { const p = fineAt(+c), x = (p.x + N) / CELL, y = (p.z + N) / CELL, i = Math.floor(x), j = Math.floor(y), v = Math.min(8, G.paths[c]) * .022;
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) wear(i + a, j + b, v * (a ? x - i : 1 - x + i) * (b ? y - j : 1 - y + j)); }
  const earth = G.weather === 'snow' ? [.72, .72, .74] : [.6, .48, .29];
  // colour is chosen at each corner and blends across the ground, so the field reads as soft patches, not tiles
  const tones = new Map(), ss = (lo, hi, v) => { const t = Math.max(0, Math.min(1, (v - lo) / (hi - lo))); return t * t * (3 - 2 * t); };
  const tone = (i, j) => {
    const key = j * 1000 + i; let c = tones.get(key); if (c) return c;
    const m = noise(i, j, 7), f = noise(i + 40, j + 70, 2.2), dry = ss(.54, .68, m), lush = 1 - ss(.32, .46, m);
    c = field.map((v, k) => v * (.94 + f * .12) * (1 - dry * [.14, .1, .08][k]) * (1 + lush * [.1, .04, -.1][k]));
    const w = Math.min(.85, worn.get(key) || 0), t = .85 + noise(i + 9, j, 1.3) * .3;
    c = c.map((v, k) => Math.min(255, (v + (earth[k] * t - v) * w) * 255)); tones.set(key, c); return c;
  };
  for (let j = -16; j < N + 16; j++) for (let i = -16; i < N + 16; i++) {
    for (const [half, tri] of [[0, [[i, j], [i, j + 1], [i + 1, j + 1]]], [1, [[i, j], [i + 1, j + 1], [i + 1, j]]]]) {
      const shade = .975 + noise(i + half * .5 + 90, j + 30, .9) * .05;
      for (const [a, b] of tri) { pos.push(...corner(a, b)); col.push(...tone(a, b).map(v => Math.min(255, v * shade))); }
    }
  }
  tarmac(pos, col);
  view.terrain(new Float32Array(pos), new Uint8Array(col));
  return 'land';
}
/* roads: a gravel verge, asphalt on it, and a broken centre line down the two through roads */
function tarmac(pos, col) {
  const snow = G.weather === 'snow';
  const strip = (pts, half, y, rgb, dash) => {
    for (let k = 1; k < pts.length; k++) {
      const [ax, az] = pts[k - 1], [bx, bz] = pts[k], len = Math.hypot(bx - ax, bz - az); if (!len) continue;
      const ox = -(bz - az) / len * half, oz = (bx - ax) / len * half;
      const pieces = dash ? Math.max(1, Math.floor(len / 3)) : Math.max(1, Math.ceil(len / 4));
      for (let p = 0; p < pieces; p++) {
        const t0 = p / pieces, t1 = dash ? t0 + Math.min(1.4 / len, 1 / pieces) : (p + 1) / pieces;
        const x0 = ax + (bx - ax) * t0, z0 = az + (bz - az) * t0, x1 = ax + (bx - ax) * t1, z1 = az + (bz - az) * t1;
        const a = [x0 + ox, y, z0 + oz], b = [x0 - ox, y, z0 - oz], c = [x1 - ox, y, z1 - oz], d = [x1 + ox, y, z1 + oz];
        const shade = dash ? 1 : .94 + ((k * 7 + p * 3) % 5) * .025;
        for (const v of [a, c, b, a, d, c]) { pos.push(...v); col.push(...rgb.map(q => Math.min(255, q * shade * 255))); }
      }
    }
  };
  for (const s of G.streets || []) strip(s.pts, s.w / 2 + .6, -.002, snow ? [.66, .66, .68] : [.52, .45, .33]);
  (G.streets || []).forEach((s, i) => strip(s.pts, s.w / 2, .003 + i * .0004, snow ? [.5, .51, .54] : [.3, .3, .31]));
  for (const s of (G.streets || []).slice(0, 2)) strip(s.pts, .09, .009, [.9, .82, .5], true);
}
function sky(w, h) {
  const t = speed ? clock : 0;
  if (G.weather === 'rain' || G.weather === 'storm') {
    ctx.strokeStyle = 'rgba(190,215,240,.5)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let i = 0, n = G.weather === 'storm' ? 230 : 120; i < n; i++) { const x = (i * 97.3 + t * 90) % (w + 60) - 30, y = (i * 53.7 + t * 620) % h; ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 14); }
    ctx.stroke();
    if (G.weather === 'storm' && t % 7 < .22) window.FX.bolt(ctx, w, h, t);
    if (G.weather === 'storm' && t % 7 < .12) { ctx.fillStyle = 'rgba(235,240,255,.35)'; ctx.fillRect(0, 0, w, h); }
  } else if (G.weather === 'snow') {
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    for (let i = 0; i < 130; i++) ctx.fillRect((i * 79.1 + Math.sin(t + i) * 14 + w) % w, (i * 41.3 + t * (28 + i % 5 * 8)) % h, 2, 2);
  } else if (G.weather === 'fog') { ctx.fillStyle = 'rgba(205,212,210,.34)'; ctx.fillRect(0, 0, w, h); }
  else if (G.weather === 'drought') { ctx.fillStyle = 'rgba(255,170,40,.10)'; ctx.fillRect(0, 0, w, h); }
}
function labels() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2), w = canvas.clientWidth, h = canvas.clientHeight;
  if (overlay.width !== Math.round(w * dpr) || overlay.height !== Math.round(h * dpr)) { overlay.width = w * dpr; overlay.height = h * dpr; }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
  sky(w, h);
  window.FX.overlay(ctx, view, G, w, h, clock);
  window.GFX.overlay(ctx, w, h);
  if ($('buildPanel').hidden && !tool && PANELS.every(id => $(id).hidden)) window.FX.minimap(ctx, view, G, w, h);
  const bar = (x, y, z, f, color) => { const p = view.project(x, y, z); ctx.fillStyle = 'rgba(15,20,16,.75)'; ctx.fillRect(p.x - 16, p.y, 32, 5); ctx.fillStyle = color; ctx.fillRect(p.x - 15, p.y + 1, 30 * Math.max(0, Math.min(1, f)), 3); };
  for (const b of G.buildings) {
    const def = DEFS[b.type];
    if (G.isSite(b)) { const p = G.plan(b), need = Object.values(p.cost).reduce((a, c) => a + c, 0), have = Object.values(b.delivered).reduce((a, c) => a + c, 0); if (have > 0) bar(b.x, 1.6, b.z, (have / need + b.progress / p.work) / 2, '#eeb018'); }
    else if (b.hp < def.hp * .75 || b.fire > 0) bar(b.x, 2.8, b.z, b.hp / def.hp, '#e0533d');
  }
  for (const u of G.units) if (!u.inside && (u.hp < 99 || sel === u)) bar(u.x, u.tower ? 6.6 : 2.2, u.z, u.hp / 100, '#7cc536');
  for (const z of G.zombies) if (z.hp < ZOMBIES[z.type].hp) bar(z.x, z.type === 'heavy' || z.type === 'brute' ? 2.8 : 2.1, z.z, z.hp / ZOMBIES[z.type].hp, '#e0533d');
  for (const n of G.nodes) if (n.type === 'nest' && n.hp < n.maxHp) bar(n.x, 3.2, n.z, n.hp / n.maxHp, '#e0533d');
  ctx.font = '700 12px system-ui,sans-serif'; ctx.textAlign = 'center';
  if (prefs.names) for (const u of G.units) if (!u.inside && sel !== u) { const p = view.project(u.x, u.tower ? 7.8 : 3.1, u.z); ctx.fillStyle = '#f1eee4'; ctx.fillText(u.name, p.x, p.y); }
  for (const u of G.units) if (!u.inside && (sel === u || u.anim === 'sleep' || u.sick > 0)) { const p = view.project(u.x, u.tower ? 7 : 2.5, u.z); ctx.fillStyle = u.sick > 0 ? '#b9e36a' : '#f1eee4'; ctx.fillText(sel === u ? u.name : u.sick > 0 ? 'sick' : 'z', p.x, p.y - 3); }
  for (const b of G.buildings) { const n = DEFS[b.type].beds && G.residents(b).filter(u => u.inside).length; if (n) { const p = view.project(b.x, 3.6, b.z); ctx.fillStyle = '#f1eee4'; ctx.fillText('z'.repeat(Math.min(3, n)) + ' ' + n, p.x, p.y); } }
  // arrows toward attackers that are off screen (nest wanderers are not an attack)
  const arrows = new Set();
  for (const z of G.zombies) {
    if (z.nest) continue;
    const p = view.project(z.x, 1, z.z); if (p.x > 0 && p.x < w && p.y > 0 && p.y < h) continue;
    const a = Math.atan2(p.y - h / 2, p.x - w / 2), key = Math.round(a * 4);
    if (arrows.has(key)) continue; arrows.add(key);
    const k = Math.min((w / 2 - 22) / Math.abs(Math.cos(a) || 1e-6), (h / 2 - 70) / Math.abs(Math.sin(a) || 1e-6));
    ctx.save(); ctx.translate(w / 2 + Math.cos(a) * k, h / 2 + Math.sin(a) * k); ctx.rotate(a); ctx.fillStyle = '#f0745f'; ctx.strokeStyle = '#18201a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-8, -9); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }
}

/* ---------- panels ---------- */
const PANELS = ['buildPanel', 'peoplePanel', 'researchPanel', 'tripPanel', 'statsPanel', 'tradePanel', 'ordersPanel', 'visitPanel', 'toolsPanel', 'menuPanel', 'info'];
const costText = c => Object.entries(c).map(([r, n]) => n + ' ' + r).join(', ');
/* ---------- placing ---------- */
const isWall = type => DEFS[type].wall && type !== 'gate';
const drawsLines = type => DEFS[type].line || isWall(type) || DEFS[type].farm;
const footprint = () => { const def = DEFS[tool.type]; return tool.rot % 2 ? [def.d, def.w] : [def.w, def.d]; };
const rowOn = () => rowMode[tool.type] === undefined ? !!drawsLines(tool.type) : rowMode[tool.type];
function clamp() { const [w, d] = footprint(); tool.i = Math.max(0, Math.min(N - w, tool.i)); tool.j = Math.max(0, Math.min(N - d, tool.j)); }
function moveGhost(x, z, free) {
  const [w, d] = footprint(); tool.i = snapQ((x + N) / CELL - w / 2); tool.j = snapQ((z + N) / CELL - d / 2); clamp();
  if (!free) [tool.i, tool.j] = G.snap(tool.type, tool.i, tool.j, tool.rot, tool.moving);
}
/* how far apart this kind was last placed, or else one footprint (and the chosen gap) along its facing */
function step() {
  const m = memory[tool.type];
  if (m && m.step && m.rot === tool.rot) return m.step;
  const [w, d] = footprint(); return tool.rot % 2 ? [0, d + GAPS[gapAt]] : [w + GAPS[gapAt], 0];
}
function setTool(type, moving) {
  if (!type) { tool = null; $('placeBar').hidden = true; $('placeNote').hidden = true; return; }
  const m = memory[type], c = view.ground(canvas.clientWidth / 2, canvas.clientHeight / 2), [ci, cj] = cellOf(c.x, c.z);
  tool = { type, rot: moving ? moving.rot : m ? m.rot : 0, i: moving ? moving.i : ci, j: moving ? moving.j : cj, moving };
  // carry on the pattern if the next spot is free and on screen
  let carried = false;
  if (!moving && m && m.game === G) {
    const [dx, dy] = step(), p = center(m.i + dx, m.j + dy), q = view.project(p.x, 0, p.z);
    if (q.x > 40 && q.y > 70 && q.x < canvas.clientWidth - 40 && q.y < canvas.clientHeight - 100 && G.canPlace(type, m.i + dx, m.j + dy, tool.rot)) { tool.i = m.i + dx; tool.j = m.j + dy; carried = true; }
  }
  // nearest free spot to the middle of the screen
  if (!moving && !carried && !G.canPlace(type, tool.i, tool.j, tool.rot)) {
    search: for (let r = 1; r < 28; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++)
      if (Math.max(Math.abs(dx), Math.abs(dy)) === r && G.canPlace(type, ci + dx / 2, cj + dy / 2, tool.rot)) { tool.i = ci + dx / 2; tool.j = cj + dy / 2; break search; }
  }
  clamp(); sel = null; show(null); $('placeBar').hidden = false;
  placeInfo();
}
/* the running cost under the cursor */
function placeInfo() {
  if (!tool) return;
  const def = DEFS[tool.type], cells = tool.run || [[tool.i, tool.j]];
  const n = tool.moving ? 0 : cells.filter(([i, j]) => G.canPlace(tool.type, i, j, tool.rot)).length;
  const q = G.quote(tool.type, Math.max(1, n));
  $('bPlace').textContent = tool.moving ? 'Move here' : cells.length > 1 ? 'Place ' + n : 'Place';
  $('bUndo').hidden = !undone.some(u => u.game === G);
  $('bRow').hidden = $('bGap').hidden = $('bThree').hidden = !!tool.moving;
  $('bRow').setAttribute('aria-pressed', rowOn()); $('bRow').textContent = rowOn() ? 'Drag: repeat' : 'Drag: move';
  $('bGap').textContent = 'Gap ' + GAPS[gapAt] * CELL + ' m';
  const why = !tool.run && G.placeError(tool.type, tool.i, tool.j, tool.rot, tool.moving);
  const text = why ? why : tool.moving ? 'Moving keeps the materials. Half the work has to be redone.'
    : def.name + ': ' + costText(q.cost) + (Object.keys(q.short).length ? '. Short ' + costText(q.short) + ', builders will fetch it.' : '') + (tool.run ? '' : rowOn() ? ' · Drag from the outline to repeat it.' : ' · Tap or drag to put it anywhere.');
  const el = $('placeNote'); el.hidden = false; if (el.textContent !== text) el.textContent = text;
  el.classList.toggle('danger', !!why);
}
function remember(i, j) {
  const m = memory[tool.type];
  let st = m && m.game === G && m.rot === tool.rot ? [i - m.i, j - m.j] : null;
  if (st && (Math.hypot(...st) > 8 || !st[0] && !st[1])) st = null;
  memory[tool.type] = { i, j, rot: tool.rot, step: st, game: G };
}
/* move the outline on to where the pattern says the next one belongs */
function advance() {
  const [dx, dy] = step();
  tool.i += dx; tool.j += dy; clamp(); placeInfo();
}
function confirmPlace() {
  if (tool.run && tool.run.length > 1) {
    const cells = tool.run, n = G.placeRun(tool.type, cells, isWall(tool.type) ? cells[0][1] === cells[cells.length - 1][1] ? 0 : 1 : tool.rot);
    if (!n) return toast('Nothing fits there.', 'warn');
    const last = cells[cells.length - 1], prev = cells[cells.length - 2];
    memory[tool.type] = { i: last[0], j: last[1], rot: tool.rot, step: [last[0] - prev[0], last[1] - prev[1]], game: G };
    tool.run = null; tool.i = last[0]; tool.j = last[1]; return advance();
  }
  const why = G.placeError(tool.type, tool.i, tool.j, tool.rot, tool.moving);
  if (why) return toast(why, 'warn');
  if (tool.moving) { G.move(tool.moving, tool.i, tool.j, tool.rot); return setTool(null); }
  if (!G.place(tool.type, tool.i, tool.j, tool.rot)) return;
  remember(tool.i, tool.j); advance();
}
function placeThree() {
  let n = 0;
  for (let k = 0; k < 3 && tool; k++) { if (!G.place(tool.type, tool.i, tool.j, tool.rot)) break; remember(tool.i, tool.j); advance(); n++; }
  if (!n) toast('The next spot in the pattern is taken.', 'warn');
}
const OPENERS = { buildPanel: 'bBuild', peoplePanel: 'bPeople', researchPanel: 'bResearch', tripPanel: 'bTrips', statsPanel: 'bStats', ordersPanel: 'bOrders', tradePanel: 'bTrade', visitPanel: 'bVisit', menuPanel: 'bMenu' };
const CLOSE = '<button class="close" data-close aria-label="Close">×</button>';
for (const h of document.querySelectorAll('.drawer h2')) h.insertAdjacentHTML('beforeend', CLOSE);
function show(panel) {
  for (const id of PANELS) $(id).hidden = id !== panel;
  for (const id in OPENERS) $(OPENERS[id]).classList.toggle('on', id === panel);
  if (panel) refresh();
}
const jobSelect = u => u.job === 'child' ? '<span>Child</span>' : `<select id="job${u.id}" data-unit="${u.id}" aria-label="Job for ${u.name}">${JOBS.map(j => `<option value="${j}" ${u.job === j ? 'selected' : ''}>${cap1(j)}</option>`).join('')}</select>`;
const doing = u => !u.task ? 'Waiting for work' : ({ deliver: 'Carrying to stores', gather: 'Gathering ' + u.task.res, haul: 'Hauling ' + u.task.res, build: 'Building', repair: 'Repairing', farm: 'Farming', hunt: 'Hunting', draw: 'Drawing water',
  craft: 'Making ' + u.task.make, study: 'Researching', service: 'Servicing a generator', treat: 'Treating the hurt', social: 'At the campfire', clear: 'Clearing a stump', burn: 'Burning the dead', douse: 'Fighting a fire', assault: 'Attacking the nest', fish: 'Fishing', train: 'Practising', man: u.tower ? 'On watch' : 'Heading to tower', patrol: u.job === 'child' ? 'Playing' : 'Patrolling', eat: 'Eating', sip: 'Drinking', sleep: u.task.cover === 'quarantine' ? 'In quarantine' : u.task.cover === 'curfew' ? 'Indoors for curfew' : u.task.cover ? 'Taking cover' : u.inside ? 'Asleep indoors' : u.anim === 'sleep' ? 'Sleeping outside' : 'Going to bed', fight: 'Fighting', flee: 'Running to safety' })[u.task.type];
let held = null; // don't rebuild a list while a finger is on it, or the tap is lost
document.addEventListener('pointerdown', e => held = e.target, true);
for (const type of ['pointerup', 'pointercancel']) document.addEventListener(type, () => setTimeout(() => held = null, 60), true);
function setHTML(el, html) {
  if (el.dataset.h === html || held && el.contains(held) || document.activeElement && document.activeElement.tagName === 'SELECT' && el.contains(document.activeElement)) return;
  el.dataset.h = html;
  const next = document.createElement('template'); next.innerHTML = html; patch(el, next.content);
}
/* Update a panel in place: a button stays the same element while its numbers change, so it never vanishes mid-tap. */
function patch(old, next) {
  const was = [...old.childNodes], now = [...next.childNodes];
  now.forEach((n, i) => {
    const o = was[i];
    if (!o) return old.appendChild(n);
    if (o.nodeName !== n.nodeName) return old.replaceChild(n, o);
    if (o.nodeType !== 1) { if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; return; }
    for (const at of [...o.attributes]) if (!n.hasAttribute(at.name)) o.removeAttribute(at.name);
    for (const at of [...n.attributes]) if (o.getAttribute(at.name) !== at.value) o.setAttribute(at.name, at.value);
    patch(o, n);
    if (o.nodeName === 'SELECT') { const k = [...o.options].findIndex(x => x.defaultSelected); if (k >= 0) o.selectedIndex = k; }
  });
  was.slice(now.length).forEach(o => o.remove());
}
function buildList() {
  const cats = ['Shelter', 'Food & water', 'Camp life', 'Defence', 'Production', 'Power'];
  setHTML($('buildTabs'), cats.map(c => `<button data-cat="${c}" aria-pressed="${c === cat}">${c}</button>`).join(''));
  setHTML($('buildList'), Object.keys(DEFS).filter(k => !DEFS[k].hidden && DEFS[k].cat === cat).map(k => {
    const lock = G.locked(k);
    return `<button data-build="${k}" ${lock ? 'disabled' : ''}><b>${DEFS[k].name}</b><span>${lock ? 'Research ' + TECH[lock].name : costText(DEFS[k].cost)}</span></button>`;
  }).join(''));
}
const mood = u => u.morale > 75 ? 'Happy' : u.morale > 50 ? 'Content' : u.morale > 30 ? 'Unhappy' : 'Desperate';
const TRAIT = { build: 'Building', gather: 'Gathering', farm: 'Farming', craft: 'Crafting', fight: 'Fighting', heal: 'Healing' };
const skills = u => Object.keys(TRAIT).map(k => [k, G.level(u, k)]).filter(s => s[1]).map(([k, n]) => TRAIT[k] + ' ' + '★'.repeat(n)).join(', ');
function about(u) {
  const mate = u.partner && G.units.find(o => o.id === u.partner), home = G.buildings.find(b => b.id === u.home);
  return `<p>${mood(u)} (${Math.round(u.morale)}) · Age ${Math.floor(u.age)}${u.sick > 0 ? ' · <b class="danger">Sick</b>' : ''}${u.bleed > 0 ? ' · <b class="danger">Bleeding</b>' : ''}<br>${skills(u) || 'No skills yet'}<br>${(u.traits || []).map(t => `<b>${TRAITS[t].name}</b>: ${TRAITS[t].note.toLowerCase()}`).join('<br>')}<br>${home ? 'Lives in a ' + DEFS[home.type].name.toLowerCase() : 'No bed'}${mate ? ' with ' + mate.name : ''}</p>`;
}
function tradePanel() {
  const t = G.trader;
  setHTML($('trade'), t ? `<p>They want <b>${costText(t.give)}</b><br>and offer <b>${costText(t.get)}</b>.</p><button data-act="trade" ${Object.keys(t.give).some(r => G.res[r] < t.give[r]) ? 'disabled' : ''}>Make the trade</button><p class="note">They leave at dawn.</p>` : '<p>The caravan has gone.</p>');
}
function ordersPanel() {
  const order = (act, on, name, note) => `<button data-act="${act}" aria-pressed="${on}">${name}<span>${note}</span></button>`;
  setHTML($('orders'), order('cover', G.cover, 'Take cover', 'Everyone without a weapon goes indoors. Ends at dawn.') + order('ration', G.rationing, 'Ration food', 'Meals last longer, spirits drop.') + order('autojobs', G.autoJobs, 'Balance jobs', 'Each dawn, move people to where the camp is short.')
    + Object.entries(ORDERS).map(([id, o]) => order('order:' + id, G.on(id), o[0], o[1])).join('')
    + '<h2>Camp log</h2>' + G.log.slice().reverse().map(e => `<p class="${e.tone === 'bad' ? 'danger' : ''}">Day ${e.day}: ${e.text}</p>`).join(''));
}
function visitPanel() {
  const s = G.stranger;
  setHTML($('visit'), s ? `<p>A stranger who says they can work as a <b>${s.job}</b>${s.sick ? '. They look feverish' : ''}.</p><button data-act="welcome">Let them in</button><button data-act="refuse">Turn them away</button><p class="note">They move on at dawn.</p>` : '<p>Nobody is at the gate.</p>');
}
function peoplePanel() {
  const rows = JOBS.map(j => `<div class="jobrow"><span>${cap1(j)}s</span><button data-shift="-1" data-job="${j}" aria-label="One fewer ${j}">−</button><b>${G.units.filter(u => u.job === j).length}</b><button data-shift="1" data-job="${j}" aria-label="One more ${j}">+</button></div>`).join('');
  const focus = `<label class="row">Gather first <select id="focus">${['auto', 'wood', 'stone', 'metal', 'fuel', 'meds'].map(f => `<option value="${f}" ${G.focus === f ? 'selected' : ''}>${f === 'auto' ? 'Whatever is short' : cap1(f)}</option>`).join('')}</select></label>`;
  setHTML($('peopleJobs'), rows + focus + `<p>Storage ${G.cap()} of each. A newcomer arrives at dawn if there is a free bed, ${G.units.length * 2} food and ${G.units.length} water.</p>`);
  setHTML($('people'), G.units.map(u => `<div class="person"><button data-find="${u.id}"><b>${u.name}</b><span>${doing(u)}</span></button>${jobSelect(u)}<small>${mood(u)}${u.sick > 0 ? ', sick' : ''}${skills(u) ? ' · ' + skills(u) : ''}<br>${(u.traits || []).map(t => TRAITS[t].name).join(', ')}<br>Health ${Math.round(u.hp)} · Food ${Math.round(u.hunger)} · Water ${Math.round(u.thirst)} · Energy ${Math.round(u.energy)}</small></div>`).join(''));
}
function researchPanel() {
  const cur = G.research;
  let h = !G.has('lab') ? '<p class="note">Build a research desk (Production) so someone can study.</p>' : cur ? '' : '<p class="note">Pick a topic. An engineer or a spare worker studies it.</p>';
  h += Object.entries(TECH).map(([id, t]) => {
    const have = G.tech[id], active = cur && cur.id === id, needs = t.needs && !G.tech[t.needs];
    const state = have ? 'Done' : active ? `Studying ${Math.floor(cur.pts / t.pts * 100)}%` : needs ? 'Needs ' + TECH[t.needs].name : costText(t.res);
    return `<button data-tech="${id}" ${have || active || cur || needs ? 'disabled' : ''} class="${have ? 'have' : ''}"><b>${t.name}</b><span>${t.gives}</span><span>${state}</span></button>`;
  }).join('');
  setHTML($('research'), h);
}
function tripPanel() {
  const e = G.expedition;
  let h;
  if (e) h = `<p><b>${e.team.map(u => u.name).join(', ')}</b><br>at the ${EXPEDITIONS[e.id].name.toLowerCase()}. Back in ${Math.ceil(e.left)}s of game time.</p>`;
  else {
    const team = G.team(squad);
    h = `<div class="jobrow"><span>Squad</span><button data-squad="-1" aria-label="Smaller squad">−</button><b>${squad}</b><button data-squad="1" aria-label="Larger squad">+</button></div><p>${team.length === squad ? team.map(u => u.name + ' (' + u.job + ')').join(', ') : 'Not enough healthy people.'}<br>Soldiers are safest. At least two people stay home.</p>`;
    h += Object.entries(EXPEDITIONS).map(([id, d]) => `<button data-trip="${id}" ${G.night || team.length < squad || G.units.length - squad < 2 ? 'disabled' : ''}><b>${d.name}</b><span>${Object.keys(d.loot).join(', ')} · ${d.risk > 40 ? 'very dangerous' : d.risk > 20 ? 'dangerous' : 'some risk'} · ${d.time}s</span></button>`).join('');
    if (G.night) h += '<p class="note">Squads only leave by day.</p>';
  }
  setHTML($('trips'), h);
}
function statsPanel() {
  const hist = G.history, max = Math.max(4, ...hist.map(p => p.pop));
  const bars = hist.slice(-20).map((p, i) => { const bh = p.pop / max * 46; return `<rect x="${i * 11}" y="${50 - bh}" width="8" height="${bh}" fill="#8fd047"><title>Day ${p.day}: ${p.pop}</title></rect>`; }).join('');
  const nests = G.nodes.filter(n => n.type === 'nest').length;
  setHTML($('stats'), `<p class="note">People at each dawn (peak ${max})</p><svg viewBox="0 0 220 50" width="100%" role="img" aria-label="Population by day">${bars}</svg>
    <p>Day ${G.day}<br>Zombies stopped ${G.kills}<br>Buildings finished ${G.built}<br>People lost ${G.lost}<br>Graves ${G.graves.length}<br>Nests left ${nests} of 3<br>Power ${G.power.supply} made, ${G.power.demand} needed</p>
    <p class="note">${nests ? 'Goal: clear every nest.' : 'Goal reached. Keep growing the camp.'}</p>`);
}
function infoPanel() {
  if (!sel || sel.gone || sel.away) { sel = null; $('info').hidden = true; return; }
  let h;
  if (sel.kind === 'unit') h = `<h2>${sel.name}</h2>${about(sel)}<p>${doing(sel)}${sel.carry ? ', holding ' + sel.carry.n + ' ' + sel.carry.res : ''}</p><p>Health ${Math.round(sel.hp)} · Food ${Math.round(sel.hunger)} · Water ${Math.round(sel.thirst)} · Energy ${Math.round(sel.energy)}</p>${jobSelect(sel)}<button data-act="follow" aria-pressed="${follow === sel}">Follow</button>`;
  else if (sel.type === 'tree') h = `<h2>${sel.stump ? 'Stump' : sel.sapling ? 'Sapling' : 'Tree'}</h2><p>${sel.stump ? 'A worker can dig it out. You can also build straight over it.' : sel.sapling ? 'Grows in ' + sel.sapling + (sel.sapling === 1 ? ' day.' : ' days.') : sel.amount + ' wood left.'}</p>${sel.stump ? `<button data-act="clear" aria-pressed="${!!sel.marked}">${sel.marked ? 'Marked for clearing' : 'Clear it next'}</button>` : ''}`;
  else if (sel.type === 'nest') h = `<h2>Zombie nest</h2><p>Condition ${Math.ceil(sel.hp)}/${sel.maxHp}<br>Each nest makes the night waves bigger.</p><button data-act="attack" aria-pressed="${G.order === sel}">${G.order === sel ? 'Call off the attack' : 'Send soldiers'}</button><p class="note">Soldiers ready: ${G.units.filter(u => u.job === 'soldier').length}. Change jobs under People. They attack by day.</p>`;
  else if (sel.type === 'ruin') h = `<h2>${({ house: 'Abandoned house', factory: 'Old factory', bunker: 'Military bunker' })[sel.ruin]}</h2><p>Left to scavenge:<br>${Object.entries(sel.loot).filter(([, n]) => n > 0).map(([r, n]) => n + ' ' + r).join(', ') || 'Nothing'}</p>${G.guarded(sel) ? '<p class="note">A nest is too close. Clear it first.</p>' : ''}`;
  else {
    const def = DEFS[sel.type], site = G.isSite(sel), plan = G.plan(sel);
    h = `<h2>${def.name}</h2>`;
    if (site) h += `<p>${sel.upgrading ? 'Upgrading to ' + plan.name : 'Under construction'}<br>` + Object.entries(plan.cost).map(([r, n]) => `${cap1(r)} ${sel.delivered[r] || 0}/${n}`).join(' · ') + `</p>`;
    else {
      h += `<p>Condition ${Math.ceil(sel.hp)}/${def.hp}`;
      if (def.beds) h += '<br>Beds ' + def.beds + '<br>' + (G.residents(sel).map(u => u.name + (u.inside ? ' (asleep)' : '')).join(', ') || 'Nobody lives here yet');
      if (def.farm) h += '<br>' + G.crop(sel).name + ', best in ' + G.crop(sel).best.toLowerCase() + '<br>Soil ' + Math.round(sel.soil * 100) + '%';
      if (sel.fire > 0) h += '<br><b class="danger">On fire</b>';
      if (def.range) h += `<br>Range ${def.range} m${def.auto ? '' : ', needs a guard'}`;
      if (def.farm) h += '<br>' + ['Waiting for a farmer', 'Sprouting', 'Growing', 'Ripe'][sel.stage] + (G.res.water ? '' : '. Dry, growing slowly');
      if (def.use) h += G.power.on ? '<br>Powered' : '<br>No power';
      if (def.supply) h += `<br>${sel.broken ? 'Broken. Needs an engineer' : 'Fuel ' + Math.ceil(sel.tank) + '/12'}`;
      h += '</p>';
      if (def.farm) h += `<button data-act="crop">Plant something else next</button>`;
      if (sel.hp < def.hp - 1) h += `<p class="note">A builder repairs it when no building site is waiting. Costs a little wood.</p><button data-act="priority" aria-pressed="${sel.priority}">${sel.priority ? 'Repair first: on' : 'Repair this first'}</button>`;
    }
    if (site) h += `<button data-act="priority" aria-pressed="${sel.priority}">${sel.priority ? 'Priority: high' : 'Priority: normal'}</button>`;
    if (!site && def.next) { const lock = G.locked(def.next); h += `<button data-act="upgrade" ${lock ? 'disabled' : ''}>Upgrade to ${DEFS[def.next].name}<span>${lock ? 'Research ' + TECH[lock].name : costText(DEFS[def.next].cost)}</span></button>`; }
    if (!site && def.next && !G.locked(def.next)) { const n = G.upgradable(sel.type).length; if (n > 1) h += `<button data-act="upgradeAll">Upgrade all ${n}</button>`; }
    if (sel.upgrading) h += `<button data-act="cancel">Cancel upgrade</button>`;
    if (!def.fixed) h += `<button data-act="move">Move or rotate</button><button class="danger" data-act="demolish">${sel.armed ? 'Tap again to remove' : site && !sel.upgrading ? 'Cancel building' : 'Demolish'}<span>Returns ${costText(G.refundOf(sel)) || 'nothing'}</span></button>`;
  }
  setHTML($('info'), h.replace('</h2>', CLOSE + '</h2>'));
}
function refresh() {
  const under = Math.round($('clock').getBoundingClientRect().bottom - $('stage').getBoundingClientRect().top) + 6; // keep Pause reachable
  for (const id of PANELS) if (id !== 'buildPanel') $(id).style.top = innerHeight > innerWidth ? '' : under + 'px';
  for (const r of RES) { const el = $('r_' + r); el.textContent = G.res[r]; el.parentElement.classList.toggle('low', (r === 'food' || r === 'water') && G.res[r] < 8); }
  $('r_pop').textContent = G.units.length + '/' + G.beds();
  $('r_power').textContent = G.power.supply + '/' + G.power.demand; $('r_power').parentElement.classList.toggle('low', G.power.demand > G.power.supply);
  const t = (G.time % DAY) / DAY;
  $('day').textContent = 'Day ' + G.day;
  const attackers = G.zombies.filter(z => !z.nest).length + G.toSpawn;
  $('phase').textContent = G.night ? (attackers ? 'Zombies: ' + attackers : 'Night, all clear') : 'Night in ' + Math.max(0, Math.ceil((NIGHT_AT - t) * DAY / (speed || 1))) + 's';
  $('phase').classList.toggle('danger', G.night);
  const left = G.nextSiege() - G.day;
  $('siege').textContent = left ? `Siege in ${left} ${left === 1 ? 'night' : 'nights'}` : `Siege tonight: about ${G.waveSize(G.day)}`;
  $('siege').classList.toggle('danger', !left);
  if (!$('buildPanel').hidden) buildList();
  if (!$('peoplePanel').hidden) peoplePanel();
  if (!$('researchPanel').hidden) researchPanel();
  if (!$('tripPanel').hidden) tripPanel();
  if (!$('statsPanel').hidden) statsPanel();
  if (!$('tradePanel').hidden) tradePanel();
  if (!$('ordersPanel').hidden) ordersPanel();
  if (!$('visitPanel').hidden) visitPanel();
  $('bVisit').hidden = !G.stranger;
  $('bTrade').hidden = !G.trader;
  $('bAuto').setAttribute('aria-pressed', G.autoClear);
  $('bShadows').setAttribute('aria-pressed', shadowsOn);
  $('sky').textContent = G.season() + (G.weather === 'clear' ? '' : ', ' + (G.weather === 'drought' ? 'dry heat' : G.weather));
  if (!$('info').hidden) infoPanel();
  placeInfo();
}
function toast(text, tone) {
  const el = document.createElement('div'); el.className = 'toast ' + (tone || ''); el.textContent = text;
  $('toasts').prepend(el); while ($('toasts').children.length > 2) $('toasts').lastChild.remove();
  setTimeout(() => el.remove(), 5500);
}

/* ---------- shortcuts ---------- */
const prefs = { names: false, ranges: false, nightPause: false };
try { Object.assign(prefs, JSON.parse(localStorage.getItem('holdout-camp-view'))); } catch (_) { /* storage blocked or empty */ }
for (const [id, k] of [['bNames', 'names'], ['bRanges', 'ranges'], ['bNightPause', 'nightPause']]) $(id).setAttribute('aria-pressed', !!prefs[k]);
let found = 0, undone = [], wasNight = false, tapped = null;
function find(list, none) {
  if (!list.length) return toast(none, 'good');
  const e = list[found++ % list.length]; follow = null; view.cam.x = e.x; view.cam.z = e.z; view.cam.zoom = Math.min(view.cam.zoom, 11);
  sel = e.kind === 'zombie' ? null : e; show(sel ? 'info' : null);
}
/* what most wants attention: fires first, then people, then damage */
const troubles = () => [...G.buildings.filter(b => b.fire > 0), ...G.zombies.filter(z => !z.nest), ...G.units.filter(u => !u.inside && (u.hp < 45 || u.sick > 0 || u.bleed > 0)), ...G.buildings.filter(b => b.done && b.hp < DEFS[b.type].hp * .5)];
/* remember what one press of a Place button added, so it can be taken back */
function remembering(fn) {
  const had = new Set(G.buildings.map(b => b.id)); fn();
  const ids = G.buildings.filter(b => !had.has(b.id)).map(b => b.id);
  if (ids.length) undone.push({ game: G, ids });
  if (undone.length > 30) undone.shift();
  placeInfo();
}
function undo() {
  const last = undone.pop(); if (!last || last.game !== G) return placeInfo();
  for (const b of G.buildings.filter(b => last.ids.includes(b.id))) G.demolish(b);
  if (tool) delete memory[tool.type];
  placeInfo();
}

/* ---------- saving (this browser only) ---------- */
function save() {
  try { if (!G.over && started) { localStorage.setItem(SAVE, G.save()); return true; } if (G.over) localStorage.removeItem(SAVE); } catch (_) { /* storage blocked */ }
  return false;
}
function stored() { try { const s = localStorage.getItem(SAVE); return s ? new Game(0, s) : null; } catch (_) { return null; } }
function open_(game) {
  G = game; sel = null; follow = null; setTool(null); show(null); $('over').hidden = true; $('toasts').textContent = ''; seen.clear(); rags.clear(); herd.clear();
  view.cam = { x: 0, z: 1, zoom: 15, yaw: 0.7 }; window.game = G;
}
function begin(game) { open_(game); started = true; speed = 1; pressSpeed(); $('intro').hidden = true; }
const fresh = () => new Game((Date.now() % 100000) + 1);
const pressSpeed = () => document.querySelectorAll('[data-speed]').forEach(x => x.setAttribute('aria-pressed', +x.dataset.speed === speed));
window.addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

/* ---------- buttons ---------- */
const TOGGLE = { bBuild: 'buildPanel', bPeople: 'peoplePanel', bResearch: 'researchPanel', bTrips: 'tripPanel', bStats: 'statsPanel', bTrade: 'tradePanel', bOrders: 'ordersPanel', bVisit: 'visitPanel', bTools: 'toolsPanel', bMenu: 'menuPanel' };
let armedNew = false;
document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b || b.disabled) return;
  const d = b.dataset;
  if (d.close !== undefined) { sel = null; return show(null); }
  if (TOGGLE[b.id]) { setTool(null); return show($(TOGGLE[b.id]).hidden ? TOGGLE[b.id] : null); }
  if (d.cat) { cat = d.cat; return buildList(); }
  if (d.build) return setTool(d.build);
  if (d.find) { sel = G.units.find(u => u.id == d.find); if (sel) { view.cam.x = sel.x; view.cam.z = sel.z; show('info'); } return; }
  if (d.shift) { G.shift(d.job, +d.shift); return refresh(); }
  if (d.tech) { if (!G.startResearch(d.tech)) toast('Not enough materials for that research yet.', 'warn'); return refresh(); }
  if (d.squad) { squad = Math.max(1, Math.min(6, squad + +d.squad)); return refresh(); }
  if (d.trip) { G.launch(d.trip, squad); return refresh(); }
  if (d.speed !== undefined) { speed = +d.speed; return pressSpeed(); }
  if (d.act) {
    if (d.act.startsWith('order:')) G.setOrder(d.act.slice(6));
    if (d.act === 'cover') { G.cover = !G.cover; if (!G.cover) for (const u of G.units) if (u.task && u.task.cover) G.drop(u); }
    if (d.act === 'ration') G.rationing = !G.rationing;
    if (d.act === 'autojobs') { G.autoJobs = !G.autoJobs; if (G.autoJobs) G.balanceJobs(); }
    if (d.act === 'welcome' || d.act === 'refuse') { G.welcome(d.act === 'welcome'); refresh(); return show(null); }
    if (d.act === 'crop') { G.nextCrop(sel); toast(G.crop(sel).name + ' it is.', 'good'); }
    if (d.act === 'follow') follow = follow === sel ? null : sel;
    if (d.act === 'attack') G.order = G.order === sel ? null : sel;
    if (d.act === 'priority') sel.priority = !sel.priority;
    if (d.act === 'upgrade') G.upgrade(sel);
    if (d.act === 'upgradeAll') toast(G.upgradeAll(sel.type) + ' upgrades ordered.', 'good');
    if (d.act === 'cancel') G.cancelUpgrade(sel);
    if (d.act === 'clear') sel.marked = !sel.marked;
    if (d.act === 'trade') { if (G.acceptTrade()) return show(null); }
    if (d.act === 'move') return setTool(sel.type, sel);
    if (d.act === 'demolish') { if (sel.armed) { G.demolish(sel); sel = null; return show(null); } sel.armed = true; const s = sel; setTimeout(() => s.armed = false, 3000); }
    return refresh();
  }
  switch (b.id) {
    case 'bRotate': tool.rot = (tool.rot + 1) % 4; tool.run = null; clamp(); placeInfo(); break;
    case 'bRow': rowMode[tool.type] = !rowOn(); tool.run = null; placeInfo(); break;
    case 'bGap': gapAt = (gapAt + 1) % GAPS.length; if (memory[tool.type]) delete memory[tool.type]; tool.run = null; placeInfo(); break;
    case 'bThree': remembering(placeThree); break;
    case 'bPlace': remembering(confirmPlace); break;
    case 'bDone': setTool(null); break;
    case 'bUndo': undo(); break;
    case 'bHome': follow = null; view.cam.x = G.stores.x; view.cam.z = G.stores.z; view.cam.zoom = 15; show(null); break;
    case 'bIdle': find(G.units.filter(u => !u.inside && !u.task), 'Everyone has something to do.'); break;
    case 'bDanger': find(troubles(), 'Nothing needs you right now.'); break;
    case 'bNames': case 'bRanges': case 'bNightPause': { const k = { bNames: 'names', bRanges: 'ranges', bNightPause: 'nightPause' }[b.id]; prefs[k] = !prefs[k]; b.setAttribute('aria-pressed', prefs[k]); try { localStorage.setItem('holdout-camp-view', JSON.stringify(prefs)); } catch (_) { /* ignore */ } break; }
    case 'bPhoto': setTool(null); show(null); document.body.classList.add('photo'); $('bUnhide').hidden = false; break;
    case 'bUnhide': document.body.classList.remove('photo'); $('bUnhide').hidden = true; break;
    case 'bShadows': shadowsOn = !shadowsOn; try { localStorage.setItem('holdout-camp-shadows', shadowsOn ? 'on' : 'off'); } catch (_) { /* ignore */ } refresh(); break;
    case 'bAuto': G.autoClear = !G.autoClear; refresh(); break;
    case 'bLeft': view.cam.yaw -= Math.PI / 4; break;
    case 'bRight': view.cam.yaw += Math.PI / 4; break;
    case 'bStart': begin(fresh()); break;
    case 'bContinue': { const s = stored(); begin(s || fresh()); break; }
    case 'bAgain': begin(fresh()); break;
    case 'bSave': toast(save() ? 'Camp saved in this browser.' : 'This browser would not store the save.', 'good'); break;
    case 'bNew':
      if (!armedNew) { armedNew = true; b.textContent = 'Tap again to abandon this camp'; setTimeout(() => { armedNew = false; b.textContent = 'Start a new camp'; }, 3000); return; }
      armedNew = false; b.textContent = 'Start a new camp'; try { localStorage.removeItem(SAVE); } catch (_) { /* ignore */ } begin(fresh()); break;
    case 'bMore': b.setAttribute('aria-pressed', $('res').classList.toggle('all')); break;
  }
});
document.addEventListener('change', ev => {
  if (ev.target.id === 'focus') G.focus = ev.target.value;
  const id = ev.target.dataset.unit;
  if (id) { const u = G.units.find(x => x.id == id); if (u) G.setJob(u, ev.target.value); }
  ev.target.blur(); refresh();
});

/* ---------- touch and mouse ---------- */
const pointers = new Map(); let gesture = null;
const zoomTo = z => view.cam.zoom = Math.max(6, Math.min(42, z));
const pos = e => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
function two() { const [a, b] = [...pointers.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, a: Math.atan2(b.y - a.y, b.x - a.x), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
function pan(from, to) { const a = view.ground(from.x, from.y), b = view.ground(to.x, to.y); view.cam.x = Math.max(-N, Math.min(N, view.cam.x + a.x - b.x)); view.cam.z = Math.max(-N, Math.min(N, view.cam.z + a.z - b.z)); }
canvas.addEventListener('pointerdown', e => {
  try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* pointer already gone */ }
  pointers.set(e.pointerId, pos(e));
  if (pointers.size === 1) {
    const p = pos(e), g = view.ground(p.x, p.y);
    let drag = false;
    if (tool) { const [w, d] = footprint(), c = center(tool.i, tool.j, w, d); drag = Math.abs(g.x - c.x) < w * CELL / 2 + .8 && Math.abs(g.z - c.z) < d * CELL / 2 + .8; }
    gesture = { start: p, moved: false, ghost: drag, from: drag && !tool.moving && rowOn() ? [tool.i, tool.j] : null };
  } else gesture = { two: two(), moved: true };
});
canvas.addEventListener('pointermove', e => {
  const prev = pointers.get(e.pointerId); if (!prev || !gesture) return;
  const p = pos(e); pointers.set(e.pointerId, p);
  if (pointers.size >= 2 && gesture.two) {
    const n = two(), o = gesture.two;
    zoomTo(view.cam.zoom * o.d / n.d);
    let turn = n.a - o.a; if (turn > Math.PI) turn -= 2 * Math.PI; if (turn < -Math.PI) turn += 2 * Math.PI;
    view.cam.yaw += turn; pan(o, n); gesture.two = n; return;
  }
  if (!gesture.start) return;
  if (!gesture.moved && Math.hypot(p.x - gesture.start.x, p.y - gesture.start.y) < 9) return;
  gesture.moved = true; follow = null;
  if (gesture.ghost && tool) {
    const g = view.ground(p.x, p.y); moveGhost(g.x, g.z, !!gesture.from);
    const [w, d] = footprint(), gap = GAPS[gapAt];
    tool.run = gesture.from ? G.runCells(gesture.from, [tool.i, tool.j], [w + gap, d + gap], !(isWall(tool.type) || DEFS[tool.type].line && !DEFS[tool.type].farm && !DEFS[tool.type].plant)) : null;
    if (tool.run) { tool.i = gesture.from[0]; tool.j = gesture.from[1]; }
    placeInfo();
  } else pan(prev, p);
});
function up(e) {
  const p = pointers.get(e.pointerId); if (!p) return;
  pointers.delete(e.pointerId);
  if (gesture && !gesture.moved && e.type === 'pointerup') {
    const now = performance.now();
    if (!tool && tapped && now - tapped.t < 320 && Math.hypot(p.x - tapped.x, p.y - tapped.y) < 30) { const g = view.ground(p.x, p.y); follow = null; view.cam.x = g.x; view.cam.z = g.z; zoomTo(view.cam.zoom > 11 ? 9 : 18); tapped = null; }
    else { tapped = { x: p.x, y: p.y, t: now }; tap(p); }
  }
  if (!pointers.size) gesture = null;
}
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', e => { e.preventDefault(); zoomTo(view.cam.zoom * (e.deltaY > 0 ? 1.1 : 1 / 1.1)); }, { passive: false });
function tap(p) {
  if (!tool && PANELS.every(id => $(id).hidden)) { const m = window.FX.mapTap(p.x, p.y, canvas.clientWidth, canvas.clientHeight); if (m) { follow = null; view.cam.x = m.x; view.cam.z = m.z; return; } }
  const g = view.ground(p.x, p.y);
  if (tool) { tool.run = null; moveGhost(g.x, g.z); placeInfo(); return; }
  let best = null, bd = 30;
  for (const u of G.units) { if (u.inside) continue; const q = view.project(u.x, u.tower ? 4.5 : 1, u.z), d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; best = u; } }
  if (!best && Math.abs(g.x) < N && Math.abs(g.z) < N) {
    const e = G.at(g.x, g.z) || G.nodes.find(n => Math.hypot(n.x - g.x, n.z - g.z) < 1.1);
    if (e && (e.kind === 'building' || e.type === 'nest' || e.type === 'ruin' || e.type === 'tree')) best = e;
  }
  sel = best; show(best ? 'info' : null);
}
window.addEventListener('keydown', e => { if (e.key === 'r' && tool) $('bRotate').click(); if (e.key === 'Escape') { setTool(null); show(null); } if (e.key === 'q') $('bLeft').click();
  if (e.key === ' ') { e.preventDefault(); speed = speed ? 0 : 1; pressSpeed(); }
  if (e.key === '1' || e.key === '3' || e.key === '5') { speed = +e.key; pressSpeed(); }
  const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (way) { e.preventDefault(); const c = Math.cos(view.cam.yaw), s = Math.sin(view.cam.yaw), k = view.cam.zoom * .15; follow = null; view.cam.x += (way[0] * c + way[1] * s) * k; view.cam.z += (way[1] * c - way[0] * s) * k; } if (e.key === 'e') $('bRight').click(); });

/* ---------- loop ---------- */
let last = performance.now(), acc = 0, ui = 0, autosave = 0, wasWon = false;
function frame(now) {
  const real = Math.min(.1, (now - last) / 1000); last = now; clock += real * (speed ? 1 : 0);
  if ($('intro').hidden) {
    acc += real * speed; while (acc >= .05) { G.step(.05); acc -= .05; }
    if ((autosave += real) > 10) { autosave = 0; save(); }
  }
  if (G.night && !wasNight && prefs.nightPause && speed) { speed = 0; pressSpeed(); toast('Night has fallen. Paused.', 'warn'); }
  wasNight = G.night;
  for (const e of G.events.splice(0)) toast(e.text, e.tone);
  if (G.over && $('over').hidden) { save(); $('over').hidden = false; $('overText').textContent = `The camp held out until day ${G.day}. ${G.kills} zombies stopped, ${G.built} buildings finished.`; }
  if (follow && (follow.gone || !G.units.includes(follow))) follow = null;
  if (follow) { view.cam.x += (follow.x - view.cam.x) * Math.min(1, real * 5); view.cam.z += (follow.z - view.cam.z) * Math.min(1, real * 5); }
  window.FX.update(G, view, $('intro').hidden ? real * speed : real, clock);
  window.GFX.update(G, view, $('intro').hidden ? real * Math.min(1, speed) : real, nightAmount());
  render();
  if ((ui += real) > .25) { ui = 0; refresh(); }
  requestAnimationFrame(frame);
}
window.app = { view, prefs, get speed() { return speed; }, step: s => { for (let t = 0; t < s; t += .05) G.step(.05); }, save, get tool() { return tool; } };
const saved = stored();
open_(saved || fresh());
if (saved) { $('bContinue').hidden = false; $('bContinue').textContent = 'Continue day ' + saved.day; $('bStart').textContent = 'New camp'; }
refresh(); requestAnimationFrame(frame);
})();
