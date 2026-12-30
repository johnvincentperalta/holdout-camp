/* Flocking for the dead: each one keeps its distance, matches its neighbours and drifts toward them, so hordes move as hordes.
   It only nudges; path-finding still decides where they go. No graphics here. */
(function (root) {
'use strict';
function install(S) {
const P = S.Game.prototype;
const RANGE = 4.2, CLOSE = 1.15;
const RULES = { walker: { apart: 1.6, match: 1.4, together: .28 }, wolf: { apart: 1.8, match: 2.4, together: .55 } };

P.flock = function (dt) {
  if (!(dt > 0)) return;
  const zs = this.zombies, grid = new Map(), key = (x, z) => Math.floor(x / RANGE) * 1000 + Math.floor(z / RANGE);
  for (const z of zs) {
    // how it actually moved this step
    if (z.lx === undefined) { z.lx = z.x; z.lz = z.z; z.vx = z.vz = 0; }
    z.vx = (z.x - z.lx) / dt; z.vz = (z.z - z.lz) / dt;
    const k = key(z.x, z.z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(z);
  }
  const nudges = [];
  for (const z of zs) {
    if (z.anim !== 'walk') continue;
    const wolf = z.type === 'wolf', rule = wolf ? RULES.wolf : RULES.walker;
    let n = 0, cx = 0, cz = 0, ax = 0, az = 0, sx = 0, sz = 0;
    const gx = Math.floor(z.x / RANGE), gz = Math.floor(z.z / RANGE);
    for (let i = gx - 1; i <= gx + 1; i++) for (let j = gz - 1; j <= gz + 1; j++) for (const o of grid.get(i * 1000 + j) || []) {
      if (o === z || (o.type === 'wolf') !== wolf) continue;
      const dx = o.x - z.x, dz = o.z - z.z, d = Math.hypot(dx, dz);
      if (d > RANGE) continue;
      n++; cx += o.x; cz += o.z; ax += o.vx; az += o.vz;
      if (d < CLOSE && d > 1e-4) { sx -= dx / d * (CLOSE - d); sz -= dz / d * (CLOSE - d); }
    }
    if (!n) continue;
    let fx = sx * rule.apart + (ax / n - z.vx) * rule.match * .25 + (cx / n - z.x) * rule.together * .25;
    let fz = sz * rule.apart + (az / n - z.vz) * rule.match * .25 + (cz / n - z.z) * rule.together * .25;
    const f = Math.hypot(fx, fz), most = wolf ? 1.1 : .55;   // never enough to overpower where it is heading
    if (f > most) { fx *= most / f; fz *= most / f; }
    nudges.push([z, fx * dt, fz * dt]);
  }
  for (const [z, dx, dz] of nudges) {
    if (this.freeAt(z.x + dx, z.z + dz)) { z.x += dx; z.z += dz; }
    else if (this.freeAt(z.x + dx, z.z)) z.x += dx;
    else if (this.freeAt(z.x, z.z + dz)) z.z += dz;
  }
  for (const z of zs) { z.lx = z.x; z.lz = z.z; }
};
const separate = P.separate;
P.separate = function (dt) { separate.call(this, dt); this.flock(dt); };
}
if (typeof module !== 'undefined') module.exports = install; else install(root.Sim);
})(this);
