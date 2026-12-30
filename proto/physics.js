/* A small rigid-body solver: tumbling boxes with mass and spin, impulses at their corners against the ground and
   against solid blocks, friction, bounce and sleep. Bodies push each other apart as rounded shapes. No graphics here. */
(function (root) {
'use strict';
const G = 9.81, STEP = 1 / 90;
const CORNERS = [[-1, -1, -1], [1, -1, -1], [-1, 1, -1], [1, 1, -1], [-1, -1, 1], [1, -1, 1], [-1, 1, 1], [1, 1, 1]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/* rotation matrix (row major) from a quaternion */
function matrix(q) {
  const [x, y, z, w] = q;
  return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
}
const turn = (R, v) => [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]];
const back = (R, v) => [R[0] * v[0] + R[3] * v[1] + R[6] * v[2], R[1] * v[0] + R[4] * v[1] + R[7] * v[2], R[2] * v[0] + R[5] * v[1] + R[8] * v[2]];

class World {
  constructor(max = 180) { this.bodies = []; this.blocks = []; this.max = max; this.acc = 0; }
  /* size is the full width, height and depth; o: {v, w, q, density, bounce, friction, life, kind} */
  box(p, size, o = {}) {
    const half = size.map(s => s / 2), mass = Math.max(.05, size[0] * size[1] * size[2] * (o.density || 1));
    const inv = [0, 1, 2].map(k => 12 / (mass * (size[(k + 1) % 3] ** 2 + size[(k + 2) % 3] ** 2)));
    const b = { p: p.slice(), v: (o.v || [0, 0, 0]).slice(), q: (o.q || [0, 0, 0, 1]).slice(), w: (o.w || [0, 0, 0]).slice(), half, size: size.slice(), im: 1 / mass, inv,
      r: Math.min(...half) * .5 + (half[0] + half[1] + half[2]) / 6, bounce: o.bounce === undefined ? .2 : o.bounce, friction: o.friction === undefined ? .6 : o.friction,
      life: o.life || 25, age: 0, still: 0, asleep: false, kind: o.kind };
    b.R = matrix(b.q);
    this.bodies.push(b); if (this.bodies.length > this.max) this.bodies.shift();
    return b;
  }
  /* world-space inverse inertia applied to a vector */
  spin(b, v) { const l = back(b.R, v); return turn(b.R, [l[0] * b.inv[0], l[1] * b.inv[1], l[2] * b.inv[2]]); }
  /* stops the point r of body b moving into the surface with normal n */
  contact(b, r, n, share, bounce) {
    const at = () => { const c = cross(b.w, r); return [b.v[0] + c[0], b.v[1] + c[1], b.v[2] + c[2]]; };
    const apply = J => { for (let k = 0; k < 3; k++) b.v[k] += J[k] * b.im; const d = this.spin(b, cross(r, J)); for (let k = 0; k < 3; k++) b.w[k] += d[k]; };
    const mass = dir => b.im + dot(cross(this.spin(b, cross(r, dir)), r), dir);
    const vn = dot(at(), n);
    if (vn >= 0) return;
    const jn = -(1 + (vn < -1 ? bounce : 0)) * vn / mass(n) * share;
    apply([n[0] * jn, n[1] * jn, n[2] * jn]);
    const u = at(), slide = dot(u, n), t = [u[0] - n[0] * slide, u[1] - n[1] * slide, u[2] - n[2] * slide], speed = Math.hypot(...t);
    if (speed < 1e-5) return;
    const dir = [t[0] / speed, t[1] / speed, t[2] / speed], jt = Math.min(b.friction * jn, speed / mass(dir) * share);
    apply([-dir[0] * jt, -dir[1] * jt, -dir[2] * jt]);
  }
  integrate(b, h) {
    b.v[1] -= G * h;
    for (let k = 0; k < 3; k++) b.p[k] += b.v[k] * h;
    const [x, y, z, w] = b.q, [a, c, d] = b.w;
    const q = [x + .5 * h * (a * w + c * z - d * y), y + .5 * h * (c * w + d * x - a * z), z + .5 * h * (d * w + a * y - c * x), w - .5 * h * (a * x + c * y + d * z)];
    const l = Math.hypot(...q); b.q = q.map(v => v / l); b.R = matrix(b.q);
  }
  collide(b) {
    const touching = [];
    let sink = 0, out = null;
    for (const c of CORNERS) {
      const r = turn(b.R, [c[0] * b.half[0], c[1] * b.half[1], c[2] * b.half[2]]), x = b.p[0] + r[0], y = b.p[1] + r[1], z = b.p[2] + r[2];
      if (y < 0) { touching.push([r, [0, 1, 0]]); sink = Math.max(sink, -y); }
      for (const s of this.blocks) {
        if (x <= s.x0 || x >= s.x1 || z <= s.z0 || z >= s.z1 || y >= s.y1) continue;
        // leave by the nearest face
        const faces = [[x - s.x0, [-1, 0, 0]], [s.x1 - x, [1, 0, 0]], [z - s.z0, [0, 0, -1]], [s.z1 - z, [0, 0, 1]], [s.y1 - y, [0, 1, 0]]].sort((p, q) => p[0] - q[0]);
        touching.push([r, faces[0][1]]); if (!out || faces[0][0] > out[0]) out = faces[0];
      }
    }
    // several gentle passes over every touching corner, so a resting body really comes to rest
    for (let pass = 0; pass < 6; pass++) for (const [r, n] of touching) this.contact(b, r, n, pass ? .6 : 1 / Math.min(4, touching.length), pass ? 0 : b.bounce);
    if (sink) b.p[1] += sink * .8;
    if (out) for (let k = 0; k < 3; k++) b.p[k] += out[1][k] * out[0] * .5;
    return touching.length;
  }
  pairs() {
    const bs = this.bodies;
    for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
      const a = bs[i], b = bs[j]; if (a.asleep && b.asleep) continue;
      const d = [b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]], reach = a.r + b.r, l = Math.hypot(...d);
      if (l >= reach || l < 1e-5) continue;
      const n = d.map(v => v / l), rel = dot([b.v[0] - a.v[0], b.v[1] - a.v[1], b.v[2] - a.v[2]], n), push = (reach - l) * .3;
      const total = a.im + b.im, jn = rel < 0 ? -1.15 * rel / total : 0;
      for (let k = 0; k < 3; k++) { a.v[k] -= n[k] * jn * a.im; b.v[k] += n[k] * jn * b.im; a.p[k] -= n[k] * push * a.im / total; b.p[k] += n[k] * push * b.im / total; }
      if (jn > .3 * total) { a.asleep = b.asleep = false; a.still = b.still = 0; }
    }
  }
  step(dt) {
    for (this.acc = Math.min(this.acc + dt, .1); this.acc >= STEP; this.acc -= STEP) {
      for (const b of this.bodies) {
        b.age += STEP; if (b.asleep) continue;
        this.integrate(b, STEP);
        const hits = this.collide(b);
        if (hits) { for (let k = 0; k < 3; k++) { b.w[k] *= .99; b.v[k] *= .998; } }
        const quiet = hits && Math.hypot(...b.v) < .15 && Math.hypot(...b.w) < .3;
        b.still = quiet ? b.still + STEP : 0;
        if (b.still > .4) { b.asleep = true; b.v = [0, 0, 0]; b.w = [0, 0, 0]; }
      }
      this.pairs();
    }
    this.bodies = this.bodies.filter(b => b.age < b.life && Math.abs(b.p[0]) < 200);
  }
}
const api = { World, matrix };
if (typeof module !== 'undefined') module.exports = api; else root.Physics = api;
})(this);
