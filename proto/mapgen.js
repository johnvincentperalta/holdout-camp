/* Procedural valley: every seed gets its own river, ponds, forests, rock ridges, roads, ruins and nests. No graphics here. */
(function (root) {
'use strict';
function install(S) {
const { Game, N } = S;
const MID = 19.5, far = (i, j) => Math.hypot(i - MID, j - MID);

/* smooth value noise in 0..1, two octaves */
function noise(seed) {
  const at = (x, y) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const soft = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; };
  return (x, y, scale) => soft(x / scale, y / scale) * .7 + soft(x * 2.3 / scale, y * 2.3 / scale) * .3;
}
S.noise = noise;

Game.prototype.setup = function () {
  this.mapSeed = 1 + Math.floor(this.rand() * 1e9);
  const n = noise(this.mapSeed), rand = () => this.rand();
  this.stores = this.add('stores', 19, 19, 0, true);
  this.add('campfire', 21, 20, 0, true);
  this.add('tent', 16, 17, 0, true);
  this.add('tent', 22, 16, 0, true);
  for (const i of [17, 18, 19]) this.add('farm', i, 22, 0, true);

  // one site per quarter of the valley, turned at random, for the ruins and nests
  const turn = rand() * 6.283, spot = (angle, radius, size) => {
    for (let k = 0; k < 200; k++) {
      const a = angle + (rand() - .5) * (.6 + k * .02), r = radius + (rand() - .5) * 4;
      const i = Math.max(1, Math.min(N - size - 1, Math.round(MID + Math.cos(a) * r))), j = Math.max(1, Math.min(N - size - 1, Math.round(MID + Math.sin(a) * r)));
      if (far(i, j) >= radius - 4 && this.clearArea(i - 1, j - 1, size + 2)) return [i, j];
    }
    return null;
  };
  const ruins = [['house', { wood: 40, meds: 10, fuel: 6 }], ['factory', { metal: 90, fuel: 30 }], ['bunker', { metal: 50, meds: 8, parts: 6 }]];
  ruins.forEach(([type, loot], k) => {
    const p = spot(turn + k * 2.094, 16, 3);
    if (p) this.addNode('ruin', p[0], p[1], 3, 3, { ruin: type, loot, amount: 1 });
  });
  for (let k = 0; k < 3; k++) {
    const p = spot(turn + 1.047 + k * 2.094, 17.5, 2);
    if (p) this.addNode('nest', p[0], p[1], 2, 2, { hp: 260, maxHp: 260, spawn: 20 + rand() * 30 });
  }

  // roads wander from the camp to each ruin, and are kept clear
  const road = new Set();
  for (const r of this.nodes.filter(o => o.type === 'ruin')) {
    const tx = r.i + 1, ty = r.j + 1, len = Math.hypot(tx - MID, ty - MID), sway = (rand() - .5) * 8;
    for (let t = 4 / len; t <= 1; t += .5 / len) {
      const bend = Math.sin(t * Math.PI) * sway, i = Math.round(MID + (tx - MID) * t - (ty - MID) / len * bend), j = Math.round(MID + (ty - MID) * t + (tx - MID) / len * bend);
      if (i >= 0 && j >= 0 && i < N && j < N && !this.tile(i, j)) road.add(j * N + i);
    }
  }
  this.road = [...road];
  const open = (i, j) => i >= 0 && j >= 0 && i < N && j < N && !this.tile(i, j) && !road.has(j * N + i);
  const put = (type, i, j, amount) => open(i, j) && !!this.addNode(type, i, j, 1, 1, { amount, max: amount });

  // a river crosses one side of the valley; where a road meets it there is a ford
  const side = rand() * 6.283, nx = Math.cos(side), ny = Math.sin(side), off = 12.5 + rand() * 3, phase = rand() * 6.3;
  const fords = [(rand() - .5) * 10, (rand() > .5 ? 1 : -1) * (9 + rand() * 4)];
  for (let t = -30; t <= 30; t += .4) {
    const bend = Math.sin(t * .23 + phase) * 2.6 + (n(t + 50, 7, 6) - .5) * 4;
    if (fords.some(f => Math.abs(t - f) < 1.6)) continue;
    const i = Math.round(MID + nx * (off + bend) - ny * t), j = Math.round(MID + ny * (off + bend) + nx * t);
    if (far(i, j) > 8) put('water', i, j, 0);
  }
  // a pond within reach of the camp
  for (let k = 0; k < 40; k++) {
    const a = rand() * 6.283, ci = Math.round(MID + Math.cos(a) * 10), cj = Math.round(MID + Math.sin(a) * 10);
    if (!this.clearArea(ci - 2, cj - 2, 4)) continue;
    for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) if (Math.hypot(di, dj * 1.3) < 1.7 + rand() * .7) put('water', ci + di, cj + dj, 0);
    break;
  }

  // forests and rock ridges follow the noise; the densest places fill first
  const cells = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (far(i, j) > 5.5) cells.push([i, j]);
  const fill = (type, count, amount, score) => {
    const ranked = cells.filter(([i, j]) => open(i, j)).map(c => [score(c[0], c[1]) + rand() * .16, c]).sort((a, b) => b[0] - a[0]);
    for (let k = 0, made = 0; k < ranked.length && made < count; k++) if (put(type, ranked[k][1][0], ranked[k][1][1], amount)) made++;
  };
  fill('rock', 36, 16, (i, j) => 1 - Math.abs(n(i + 90, j + 30, 9) - .5) * 3.2);   // ridges run along a noise contour
  fill('tree', 155, 12, (i, j) => n(i, j, 8) + Math.min(.15, far(i, j) * .006));
  const edge = (i, j) => this.nodes.some(o => o.type === 'tree' && Math.abs(o.i - i) <= 1 && Math.abs(o.j - j) <= 1) ? .5 : 0;
  fill('berry', 22, 6, (i, j) => edge(i, j) + n(i + 200, j, 5) * .4);
  fill('scrap', 12, 14, (i, j) => (this.road.some(c => Math.abs(c % N - i) + Math.abs(((c / N) | 0) - j) <= 2) ? .8 : 0) + rand() * .2);
  // the first day needs wood, stone and food close by
  for (const [type, amount, least] of [['tree', 12, 8], ['rock', 16, 4], ['berry', 6, 4], ['scrap', 14, 3]]) {
    let have = this.nodes.filter(o => o.type === type && far(o.i, o.j) < 11).length;
    for (let k = 0; k < 400 && have < least; k++) { const a = rand() * 6.283, r = 7 + rand() * 3.5; if (put(type, Math.round(MID + Math.cos(a) * r), Math.round(MID + Math.sin(a) * r), amount)) have++; }
  }
  this.openPaths();
  for (let k = 0; k < 5; k++) this.spawnDeer();
  for (const job of ['builder', 'builder', 'gatherer', 'farmer', 'guard', 'worker']) this.spawnUnit(job);
};
Game.prototype.clearArea = function (i, j, size) {
  for (let y = j; y < j + size; y++) for (let x = i; x < i + size; x++) if (x < 0 || y < 0 || x >= N || y >= N || this.tile(x, y)) return false;
  return true;
};
/* cells that can be walked to from the camp */
Game.prototype.reachable = function () {
  const start = 21 * N + 19, seen = new Set([start]), todo = [start];
  while (todo.length) {
    const c = todo.pop(), i = c % N, j = (c / N) | 0;
    for (const [x, y] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
      const d = y * N + x;
      if (x < 0 || y < 0 || x >= N || y >= N || seen.has(d)) continue;
      const e = this.tile(x, y); if (e && e.kind === 'node') continue;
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
    let x = 19, y = 21;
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
