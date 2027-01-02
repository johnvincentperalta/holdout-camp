/* The forest and the scenery. Thousands of trees cannot be one draw call each, so the standing ones are
   merged into one mesh per 16 m square, built when it first comes into view and again when a tree falls.
   Graphics only: the simulation knows nothing of this file. */
(function () {
'use strict';
const { N, CELL, noise } = window.Sim;
const CH = 16, KEEP = 90;
const KINDS = {
  conifer: ['SM_Tree_Pine_A', 'SM_Tree_Pine_B', 'SM_Tree_Spruce_B', 'SM_Tree_Pine_C', 'SM_Tree_Scots_B', 'SM_Tree_Spruce_A', 'SM_Tree_Scots_A', 'SM_Tree_Spruce_C'],
  broad: ['SM_Tree_Oak_B', 'SM_Tree_Birch_A', 'SM_Tree_Oak_B', 'SM_Tree_Maple_B', 'SM_Tree_Oak_A', 'SM_Tree_Poplar_A', 'SM_Tree_Willow_A', 'SM_Tree_Birch_A'],
  birch: ['SM_Tree_Birch_A', 'SM_Tree_Poplar_A', 'SM_Tree_Birch_A', 'SM_Tree_Poplar_A', 'SM_Tree_Pine_C', 'SM_Tree_Birch_A', 'SM_Tree_Maple_B', 'SM_Tree_Spruce_C'],
};
const UNDER = ['SM_Tree_Pine_D', 'SM_Tree_Spruce_C', 'SM_Tree_Pine_C'], DEAD = ['SM_Tree_Dead_A', 'SM_Tree_Dead_B'];
const AUTUMN = { SM_Tree_Oak_A: [.86, .45, .1], SM_Tree_Oak_B: [.9, .58, .12], SM_Tree_Birch_A: [.95, .74, .16], SM_Tree_Maple_B: [.82, .25, .1], SM_Tree_Poplar_A: [.93, .68, .14], SM_Tree_Willow_A: [.72, .66, .2] };
const rnd = (a, b) => { const h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return h - Math.floor(h); };

let map = null, region = null, ring = new Map(), scatter = [];
/* which tree grows at tile (i, j): stands of one sort, with a stranger here and there */
function kind(i, j, id) {
  const r = region ? region(i, j, 17) : .5, list = r < .43 ? KINDS.broad : r < .53 ? KINDS.birch : KINDS.conifer, k = rnd(id, 3);
  return k > .985 ? DEAD[id % 2] : k < .012 ? ['SM_Tree_Maple_A', 'SM_Tree_Birch_B'][id % 2] : list[Math.floor(rnd(id, 7) * list.length)];
}
const chunkKey = (x, z) => Math.floor((x + N) / CH) + ',' + Math.floor((z + N) / CH);
const put = (map_, x, z, item) => { const k = chunkKey(x, z); let l = map_.get(k); if (!l) map_.set(k, l = []); l.push(item); };
/* distance from a point to the nearest road, for keeping scenery off the tarmac */
function offRoad(G, x, z) {
  let best = 1e9;
  for (const s of G.streets || []) for (let k = 1; k < s.pts.length; k++) {
    const [ax, az] = s.pts[k - 1], [bx, bz] = s.pts[k], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t) - s.w / 2);
  }
  return best;
}
/* everything outside the playing field, and the litter inside it, is fixed by the map's seed */
function setMap(G, view) {
  map = G.mapSeed; region = noise((G.mapSeed || 1) + 5); ring = new Map(); scatter = [];
  for (const key of [...baked.keys()]) drop(view, key);
  for (let x = -N - 24; x < N + 24; x += 2.6) for (let z = -N - 24; z < N + 24; z += 2.6) {
    const a = rnd(x, z), px = x + (a - .5) * 2, pz = z + (rnd(z, x) - .5) * 2;
    if (Math.max(Math.abs(px), Math.abs(pz)) < N + 1 || offRoad(G, px, pz) < 2.5) continue;
    const i = Math.floor((px + N) / CELL), j = Math.floor((pz + N) / CELL), id = Math.floor(a * 100000);
    put(ring, px, pz, { name: kind(i, j, id), x: px, z: pz, yaw: a * 40, scale: .85 + rnd(id, 5) * .4 });
  }
  let s = 5 + (map % 1000); const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const anywhere = (gap) => { for (let k = 0; k < 30; k++) { const x = (r() - .5) * (N * 2 - 2), z = (r() - .5) * (N * 2 - 2); if (offRoad(G, x, z) > gap && Math.max(Math.abs(x), Math.abs(z)) > 12) return [x, z]; } return null; };
  const small = ['SM_Grass_C', 'SM_Grass_B', 'SM_Flowers_White_A', 'SM_Flowers_Yellow_A', 'SM_Fern_B', 'SM_Rock_Small_A'];
  for (let i = 0; i < 900; i++) { const p = anywhere(.6); if (p) scatter.push([small[i % small.length], p[0], p[1], r() * 6.3]); }
  for (const [name, n] of [['SM_FallenLog_A', 30], ['SM_Bones_A', 14], ['SM_BrokenFence_A', 24]]) for (let i = 0; i < n; i++) { const p = anywhere(1.5); if (p) scatter.push([name, p[0], p[1], r() * 6.3]); }
  // poles and signs follow the two main roads
  (G.streets || []).slice(0, 2).forEach((st, road) => {
    for (let k = 3; k < st.pts.length - 1; k += 4) {
      const [x, z] = st.pts[k], [nx, nz] = st.pts[k + 1], len = Math.hypot(nx - x, nz - z) || 1, ox = -(nz - z) / len, oz = (nx - x) / len, yaw = Math.atan2(nx - x, nz - z) + Math.PI / 2;
      scatter.push(['SM_PowerPole_A', x + ox * 4, z + oz * 4, yaw]);
      if (k % 16 === 3 + road * 4) scatter.push(['SM_RoadSign_A', x - ox * 3.8, z - oz * 3.8, yaw + 1.57]);
    }
  });
}

const baked = new Map();
let frame = 0, live = [], shown = [];
const drop = (view, key) => { view.unbake(key); view.unbake(key + '~'); baked.delete(key); };
/* once a frame: see which squares are on screen or close enough to throw shadows onto it, and (re)build those */
function prepare(view, G) {
  if (G.mapSeed !== map) setMap(G, view);
  frame++;
  const groups = new Map(), sign = new Map();
  live = G.nodes;
  for (const n of live) {
    if (n.type !== 'tree' || !standing(n)) continue;
    const k = chunkKey(n.x, n.z); let l = groups.get(k); if (!l) { groups.set(k, l = []); sign.set(k, 0); }
    l.push(n); sign.set(k, (sign.get(k) * 31 + n.id) % 1000000007);
  }
  const { r, u, hw, hh } = view.basis(), cam = view.cam;
  const detail = cam.zoom <= 17 ? 0 : cam.zoom <= 27 ? 1 : 2, autumn = G.season() === 'Autumn';
  shown = [];
  for (const k of new Set([...groups.keys(), ...ring.keys()])) {
    const [a, b] = k.split(',').map(Number), cx = (a + .5) * CH - N, cz = (b + .5) * CH - N, rx = cx - cam.x, rz = cz - cam.z;
    if (Math.abs(r[0] * rx + r[2] * rz) > hw + CH * .95 || Math.abs(u[0] * rx + u[2] * rz) > hh + CH * .95) continue;
    const key = 'forest_' + k, tag = (sign.get(k) || 0) + ':' + detail + ':' + autumn;
    let c = baked.get(key);
    if (!c || c.tag !== tag) {
      const items = [];
      // grade 0 is the model as drawn up close, 1 lighter, 2 the few-triangle one used far off and for shadows
      const proxies = [], add = (name, x, z, yaw, scale, grade) => {
        const item = { mesh: ['', 'far_', 'tiny_'][grade] + name, x: x - cx, z: z - cz, yaw, scale, tint: autumn ? AUTUMN[name] : undefined };
        items.push(item); proxies.push(Object.assign({}, item, { mesh: 'tiny_' + name }));
      };
      for (const n of groups.get(k) || []) {
        add(kind(n.i, n.j, n.id), n.x, n.z, n.yaw, .82 + rnd(n.id, 1) * .3, detail);
        if (detail > 1) continue;
        // in the thick of a wood each tile carries a second trunk or a young tree beside the one that is felled
        const dense = ((n.i * 7 + n.j * 13) % 5) < 4 && rnd(n.id, 2) < .9 && surrounded(G, n);
        if (dense) { const t = rnd(n.id, 4) * 6.283, young = rnd(n.id, 9) < .35;
          add(young ? UNDER[n.id % 3] : kind(n.i, n.j, n.id + 7), n.x + Math.cos(t) * .95, n.z + Math.sin(t) * .95, t * 3, young ? .75 : .68 + rnd(n.id, 6) * .25, detail + 1); }
      }
      (ring.get(k) || []).forEach((t, i) => { if (detail < 2 || i % 3) add(t.name, t.x, t.z, t.yaw, t.scale, detail ? 2 : 1); });
      view.bake(key, items);
      view.bake(key + '~', proxies);
      baked.set(key, c = { tag });
    }
    c.used = frame; shown.push([key, cx, cz]);
  }
  if (baked.size > KEEP) for (const [key, c] of [...baked].sort((p, q) => p[1].used - q[1].used)) { if (baked.size <= KEEP || c.used === frame) break; drop(view, key); }
}
const standing = n => !n.stump && !n.sapling && n.amount > 0;
function surrounded(G, n) {
  let k = 0;
  for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const e = G.tile(n.i + x, n.j + y); if (e && e.type === 'tree') k++; }
  return k >= 2;
}
function draw(view) {
  for (const [key, x, z] of shown) view.draw(view.casting ? key + '~' : key, x, 0, z);
  for (const [m, x, z, yaw] of scatter) view.draw(m, x, 0, z, yaw);
}
window.Forest = { prepare, draw, kind, standing, trees: () => shown.length };
})();
