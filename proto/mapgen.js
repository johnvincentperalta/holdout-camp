/* Procedural valley: every seed gets its own roads, neighbourhoods, wrecks, river, ponds, forests, rock ridges and nests. No graphics here. */
(function (root) {
'use strict';
function install(S) {
const { Game, N, CELL } = S;
const MID = (N - 1) / 2, H = N / 2 - 20, far = (i, j) => Math.hypot(i - MID, j - MID);

/* smooth value noise in 0..1, two octaves */
function noise(seed) {
  const at = (x, y) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const soft = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; };
  return (x, y, scale) => soft(x / scale, y / scale) * .7 + soft(x * 2.3 / scale, y * 2.3 / scale) * .3;
}
S.noise = noise;

/* Where things go, before any nature grows: two roads past the camp, streets of houses off them,
   cars left where they were driven, then river, forest and rock filling what is left. */
Game.prototype.setup = function () {
  this.mapSeed = 1 + Math.floor(this.rand() * 1e9);
  const n = noise(this.mapSeed), rand = () => this.rand();
  this.stores = this.add('stores', H + 19, H + 19, 0, true);
  this.add('campfire', H + 21, H + 20, 0, true);
  this.add('tent', H + 16, H + 17, 0, true);
  this.add('tent', H + 22, H + 16, 0, true);
  for (const i of [17, 18, 19]) this.add('farm', H + i, H + 22, 0, true);

  // the town plan is drawn once and mirrored at random, so each valley lies differently
  const fx = rand() < .5, fz = rand() < .5, mi = (i, w = 1) => fx ? N - i - w : i, mj = (j, d = 1) => fz ? N - j - d : j;
  const road = new Set(), yard = new Set(), streets = [], phase = rand() * 6.3;
  const bend = t => Math.sin(t * .085 + phase) * 2.6 * Math.max(0, Math.min(1, (Math.abs(t - MID) - 13) / 10));
  const lineA = i => MID - 10 + bend(i), lineB = j => MID + 12 - bend(j + 31), rowA = i => Math.round(lineA(i)), colB = j => Math.round(lineB(j));
  const pave = (i, j) => { if (i >= 0 && j >= 0 && i < N && j < N) road.add(mj(j) * N + mi(i)); };
  const world = (x, z) => [(fx ? N - x : x) * CELL - N, (fz ? N - z : z) * CELL - N];
  const ptsA = [], ptsB = [];
  for (let i = 0; i < N; i++) for (let k = -1; k <= 1; k++) pave(i, rowA(i) + k);
  for (let j = 0; j < N; j++) for (let k = -1; k <= 1; k++) pave(colB(j) + k, j);
  for (let t = -8; t <= N + 8; t += 2) { const c = Math.max(0, Math.min(N - 1, t)); ptsA.push(world(t, lineA(c) + .5)); ptsB.push(world(lineB(c) + .5, t)); }
  streets.push({ w: 6, pts: ptsA }, { w: 6, pts: ptsB });

  const lots = [], side = [];   // side streets: [along x?, fixed tile, from, to]
  const jog = () => Math.floor(rand() * 3) - 1;
  for (const [sx, from, to] of [[12 + jog(), 5, rowA(12) - 2], [66 + jog(), 6, rowA(66) - 2], [13 + jog(), rowA(13) + 2, 52]]) {
    side.push([false, sx, from, to]);
    const north = to < rowA(sx);
    for (let k = 0; k < 3; k++) { const j = north ? to - 5 - k * 6 : from + 1 + k * 6; lots.push([sx - 5, j, Math.PI / 2], [sx + 3, j, -Math.PI / 2]); }
  }
  const sz = 62 + jog(); side.push([true, sz, 22, colB(sz) - 2]);
  for (let k = 0; k < 4; k++) lots.push([colB(sz) - 8 - k * 6, sz - 5, 0], [colB(sz) - 8 - k * 6, sz + 3, Math.PI]);
  for (const [flat, at, from, to] of side) {
    for (let t = from; t <= to + 2; t++) for (let k = 0; k < 2; k++) flat ? pave(t, at + k) : pave(at + k, t);
    // the tarmac meets the main road it branches from
    const main = flat ? lineB(at) + .5 : lineA(at) + .5, ends = [from, to + 1].map(v => Math.abs(v - main) < 4 ? main : v);
    streets.push({ w: 4, pts: ends.map(v => flat ? world(v, at + 1) : world(at + 1, v)) });
  }
  this.road = [...road]; this.streets = streets;

  const HOUSE = { wood: 14, meds: 3, fuel: 2 };
  let first = true;
  for (const [x, z, face] of lots) {
    if (!first && rand() < .18) continue;   // some plots were never built on
    const i = mi(x, 4), j = mj(z, 4);
    if (!this.clearArea(i, j, 4)) continue;
    let clash = false; for (let y = j; y < j + 4; y++) for (let a = i; a < i + 4; a++) if (road.has(y * N + a)) clash = true;
    if (clash || far(i + 1.5, j + 1.5) < 17) continue;
    let yaw = face; if (fx) yaw = -yaw; if (fz) yaw = Math.PI - yaw;
    this.addNode('ruin', i, j, 4, 4, { ruin: 'house', model: Math.floor(rand() * 4), yaw, loot: Object.assign({}, HOUSE), amount: 1 });
    for (let y = j - 1; y <= j + 4; y++) for (let a = i - 1; a <= i + 4; a++) if (a >= 0 && y >= 0 && a < N && y < N) yard.add(y * N + a);
    first = false;
  }

  // a works and a bunker stand apart, and the nests are out in the trees
  const turn = rand() * 6.283, spot = (angle, radius, size) => {
    for (let k = 0; k < 300; k++) {
      const a = angle + (rand() - .5) * (.6 + k * .03), r = radius + (rand() - .5) * 5;
      const i = Math.max(1, Math.min(N - size - 1, Math.round(MID + Math.cos(a) * r - size / 2))), j = Math.max(1, Math.min(N - size - 1, Math.round(MID + Math.sin(a) * r - size / 2)));
      let free = far(i, j) >= radius - 5 && this.clearArea(i - 1, j - 1, size + 2);
      for (let y = j - 1; free && y <= j + size; y++) for (let x = i - 1; x <= i + size; x++) if (road.has(y * N + x) || yard.has(y * N + x)) { free = false; break; }
      if (free) return [i, j];
    }
    return null;
  };
  [['factory', 4, { metal: 90, fuel: 30 }], ['bunker', 3, { metal: 50, meds: 8, parts: 6 }]].forEach(([type, size, loot], k) => {
    const p = spot(turn + k * 3.1, 18, size);
    if (p) this.addNode('ruin', p[0], p[1], size, size, { ruin: type, yaw: 0, loot, amount: 1 });
  });
  for (let k = 0; k < 3; k++) {
    const p = spot(turn + 1.6 + k * 2.094, 19, 2);
    if (p) this.addNode('nest', p[0], p[1], 2, 2, { hp: 260, maxHp: 260, spawn: 20 + rand() * 30 });
  }

  // cars: pulled onto the verge, stalled in a lane, or slewed across it
  const cars = [];
  const car = (x, z, flat) => {
    const w = flat ? 2 : 1, d = flat ? 1 : 2, i = mi(x, w), j = mj(z, d);
    if (i < 0 || j < 0 || i + w > N || j + d > N || cars.some(c => Math.hypot(c[0] - i, c[1] - j) < 4)) return false;
    const yaw = (flat ? 0 : Math.PI / 2) + (rand() < .5 ? Math.PI : 0) + (rand() - .5) * (rand() < .15 ? 1.1 : .16);
    if (!this.addNode('scrap', i, j, w, d, { amount: 14, max: 14, yaw, model: Math.floor(rand() * 3) })) return false;
    cars.push([i, j]); return true;
  };
  const onMain = (flat, t) => { const s = rand() < .5 ? -1 : 1; return flat ? car(t, rowA(t) + s, true) : car(colB(t) + s, t, false); };
  for (let k = 0, made = 0; k < 300 && made < 6; k++) { const t = Math.floor(MID - 8 + rand() * 16); if (onMain(true, t)) made++; }
  for (let k = 0, made = 0; k < 400 && made < 16; k++) if (onMain(rand() < .5, 2 + Math.floor(rand() * (N - 5)))) made++;
  for (const [flat, at, from, to] of side) for (let k = 0, made = 0; k < 40 && made < 2; k++) {
    const t = from + Math.floor(rand() * Math.max(1, to - from - 2)), lane = at + (rand() < .5 ? 0 : 1);
    if (flat ? car(t, lane, true) : car(lane, t, false)) made++;
  }

  const open = (i, j) => i >= 0 && j >= 0 && i < N && j < N && !this.tile(i, j) && !road.has(j * N + i) && !yard.has(j * N + i);
  const put = (type, i, j, amount) => open(i, j) && !!this.addNode(type, i, j, 1, 1, { amount, max: amount });

  // a river crosses one side of the valley; the roads ford it
  const bank = rand() * 6.283, nx = Math.cos(bank), ny = Math.sin(bank), off = 27 + rand() * 4, wave = rand() * 6.3;
  for (let t = -60; t <= 60; t += .4) {
    const sway = Math.sin(t * .17 + wave) * 3 + (n(t + 70, 7, 6) - .5) * 5;
    const i = Math.round(MID + nx * (off + sway) - ny * t), j = Math.round(MID + ny * (off + sway) + nx * t);
    if (far(i, j) > 14) { put('water', i, j, 0); put('water', i + Math.round(nx), j + Math.round(ny), 0); }
  }
  // a pond within reach of the camp, and two further out
  for (const [reach, spread] of [[11, 2], [22, 6], [28, 8]]) for (let k = 0; k < 60; k++) {
    const a = rand() * 6.283, r = reach + rand() * spread - spread / 2, ci = Math.round(MID + Math.cos(a) * r), cj = Math.round(MID + Math.sin(a) * r);
    if (!this.clearArea(ci - 2, cj - 2, 4) || !open(ci, cj)) continue;
    for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) if (Math.hypot(di, dj * 1.3) < 1.7 + rand() * .7) put('water', ci + di, cj + dj, 0);
    break;
  }

  // forests and rock ridges follow the noise; the densest places fill first
  const cells = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (far(i, j) > 6) cells.push([i, j]);
  const fill = (type, count, amount, score, jitter = .16) => {
    const ranked = cells.filter(([i, j]) => open(i, j)).map(c => [score(c[0], c[1]) + rand() * jitter, c]).sort((a, b) => b[0] - a[0]);
    for (let k = 0, made = 0; k < ranked.length && made < count; k++) if (put(type, ranked[k][1][0], ranked[k][1][1], amount)) made++;
  };
  fill('rock', 100, 16, (i, j) => 1 - Math.abs(n(i + 90, j + 30, 9) - .5) * 3.2);   // ridges run along a noise contour
  fill('tree', 2300, 12, (i, j) => far(i, j) > 12.5 ? n(i, j, 13) + Math.min(.2, far(i, j) * .006) : -9);
  fill('tree', 24, 12, (i, j) => far(i, j) > 9 && far(i, j) < 16 ? n(i, j, 5) : -9);
  const edge = (i, j) => { for (let y = j - 1; y <= j + 1; y++) for (let x = i - 1; x <= i + 1; x++) if (x >= 0 && y >= 0 && x < N && y < N) { const e = this.tile(x, y); if (e && e.type === 'tree') return .5; } return 0; };
  fill('berry', 55, 6, (i, j) => edge(i, j) + n(i + 200, j, 5) * .4 - far(i, j) * .006);
  // the first day needs wood, stone and food close by
  for (const [type, amount, least] of [['tree', 12, 8], ['rock', 16, 4], ['berry', 6, 4]]) {
    let have = this.nodes.filter(o => o.type === type && far(o.i, o.j) < 11).length;
    for (let k = 0; k < 400 && have < least; k++) { const a = rand() * 6.283, r = 7 + rand() * 3.5; if (put(type, Math.round(MID + Math.cos(a) * r), Math.round(MID + Math.sin(a) * r), amount)) have++; }
  }
  this.openPaths();
  this.forest = this.nodes.filter(o => o.type === 'tree').length + 20;
  for (let k = 0; k < 8; k++) this.spawnDeer();
  for (const job of ['builder', 'builder', 'gatherer', 'farmer', 'guard', 'worker']) this.spawnUnit(job);
};
Game.prototype.clearArea = function (i, j, size) {
  for (let y = j; y < j + size; y++) for (let x = i; x < i + size; x++) if (x < 0 || y < 0 || x >= N || y >= N || this.tile(x, y)) return false;
  return true;
};
/* cells that can be walked to from the camp */
Game.prototype.reachable = function () {
  const start = (H + 21) * N + H + 19, seen = new Set([start]), todo = [start];
  while (todo.length) {
    const c = todo.pop(), i = c % N, j = (c / N) | 0;
    for (const [x, y] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
      const d = y * N + x;
      if (x < 0 || y < 0 || x >= N || y >= N || seen.has(d)) continue;
      const e = this.tile(x, y); if (e && e.kind === 'node' && e.type !== 'tree') continue;   // trunks can be walked between
      seen.add(d); todo.push(d);
    }
  }
  return seen;
};
Game.prototype.touches = function (e, set) {
  for (let y = e.j - 1; y <= e.j + e.d; y++) for (let x = e.i - 1; x <= e.i + e.w; x++) if (x >= 0 && y >= 0 && x < N && y < N && set.has(y * N + x)) return true;
  return false;
};
/* clears a way to any ruin or nest that the river or forest has shut off */
Game.prototype.openPaths = function () {
  for (const goal of this.nodes.filter(o => o.type === 'ruin' || o.type === 'nest')) {
    if (this.touches(goal, this.reachable())) continue;
    const gx = goal.i + (goal.w >> 1), gy = goal.j + (goal.d >> 1);
    let x = H + 19, y = H + 21;
    while (x !== gx || y !== gy) {
      if (Math.abs(gx - x) > Math.abs(gy - y)) x += Math.sign(gx - x); else y += Math.sign(gy - y);
      const e = this.tile(x, y);
      if (e === goal) break;
      if (e && e.kind === 'node' && e.type !== 'ruin' && e.type !== 'nest') this.remove(e);
    }
  }
};
}
if (typeof module !== 'undefined') module.exports = install; else install(root.Sim);
})(this);
