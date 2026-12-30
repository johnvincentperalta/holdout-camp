/* Simulated movement, with no graphics in it: springs, leg solving, planted feet and ragdolls. */
(function (root) {
'use strict';
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]), norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const apply = (M, v) => [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[6] * v[0] + M[7] * v[1] + M[8] * v[2]];
const times = (A, B) => [0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => { const r = (k / 3) | 0, c = k % 3; return A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c]; });
/* the shortest rotation (3x3, row major) that turns direction a into direction b */
function between(a, b) {
  const u = norm(a), v = norm(b), k = cross(u, v), c = dot(u, v);
  if (c < -.9999) { const n = norm(cross(u, Math.abs(u[0]) < .9 ? [1, 0, 0] : [0, 1, 0])); return [2 * n[0] * n[0] - 1, 2 * n[0] * n[1], 2 * n[0] * n[2], 2 * n[0] * n[1], 2 * n[1] * n[1] - 1, 2 * n[1] * n[2], 2 * n[0] * n[2], 2 * n[1] * n[2], 2 * n[2] * n[2] - 1]; }
  const f = 1 / (1 + c), [x, y, z] = k;
  return [c + x * x * f, x * y * f - z, x * z * f + y, x * y * f + z, c + y * y * f, y * z * f - x, x * z * f - y, y * z * f + x, c + z * z * f];
}

/* damped spring: s = {x, v} chases target; stiffness in 1/s, damping 1 = no overshoot */
function spring(s, target, stiffness, damping, dt) {
  for (let left = dt; left > 1e-6; left -= 1 / 120) {
    const h = Math.min(left, 1 / 120);
    s.v += ((target - s.x) * stiffness * stiffness - s.v * 2 * damping * stiffness) * h; s.x += s.v * h;
  }
  return s.x;
}

/* two bones from hip H through knee K to ankle A: where do knee and ankle go so the ankle reaches T? */
function legIK(H, K, A, T) {
  const a = len(sub(K, H)), b = len(sub(A, K)), to = sub(T, H), d = Math.max(Math.abs(a - b) + .01, Math.min((a + b) * .999, len(to))), dir = norm(to);
  // the knee keeps pointing the way it was, and forwards when the leg is straight
  let pole = sub(K, H); pole = sub(add(pole, [0, 0, .02]), mul(dir, dot(add(pole, [0, 0, .02]), dir))); pole = norm(pole);
  const along = (a * a - b * b + d * d) / (2 * d), out = Math.sqrt(Math.max(0, a * a - along * along));
  return { knee: add(H, add(mul(dir, along), mul(pole, out))), ankle: add(H, mul(dir, d)) };
}

/* decides when a foot is on the ground and keeps it there: st = {on, x, z, w}; foot is where the clip wants it, in the world */
function plant(st, x, z, height, moving, dt) {
  const low = height < .06;
  if (low && !st.on) { st.on = true; st.x = x; st.z = z; }
  if (st.on && (!low || Math.hypot(st.x - x, st.z - z) > .45 || !moving)) st.on = false;
  st.w = Math.max(0, Math.min(1, st.w + (st.on ? dt / .07 : -dt / .12)));
  return st.w > 0 ? [x + (st.x - x) * st.w, z + (st.z - z) * st.w] : null;
}

/* ---------- ragdoll ---------- */
/* particles sit on the joints of a posed skeleton and are held together by rods; gravity and the ground do the rest */
const JOINT = { hips: 1, chest: 3, head: 4, shL: 5, elL: 6, haL: 7, knL: 9, ftL: 10, shR: 11, elR: 12, haR: 13, knR: 15, ftR: 16, hpL: 8, hpR: 14 };
const RODS = [['hips', 'chest'], ['chest', 'head'], ['chest', 'shL'], ['chest', 'shR'], ['shL', 'shR'], ['shL', 'elL'], ['elL', 'haL'], ['shR', 'elR'], ['elR', 'haR'],
  ['hips', 'hpL'], ['hips', 'hpR'], ['hpL', 'hpR'], ['hpL', 'knL'], ['knL', 'ftL'], ['hpR', 'knR'], ['knR', 'ftR'], ['shL', 'hips'], ['shR', 'hips'], ['chest', 'hpL'], ['chest', 'hpR']];
/* soft limits keep it from folding flat: [a, b, shortest share of the starting distance] */
const HOLD = [['head', 'hips', .85], ['ftL', 'hpL', .55], ['ftR', 'hpR', .55], ['haL', 'shL', .45], ['haR', 'shR', .45], ['knL', 'knR', .6], ['haL', 'hips', .5], ['haR', 'hips', .5]];
class Ragdoll {
  /* pos: joint positions in the world; push: [x, y, z] metres per second given to the upper body */
  constructor(pos, push) {
    this.p = {}; this.o = {}; this.t = 0; this.still = 0; this.asleep = false;
    for (const n in JOINT) {
      const q = pos[JOINT[n]], k = /head|chest|sh/.test(n) ? 1 : /hips|el|ha|hp/.test(n) ? .6 : .15;
      this.p[n] = q.slice(); this.o[n] = sub(q, mul(push, k / 60));
    }
    this.rods = RODS.map(([a, b]) => [a, b, len(sub(this.p[a], this.p[b]))]);
    this.hold = HOLD.map(([a, b, k]) => [a, b, len(sub(this.p[a], this.p[b])) * k]);
  }
  step(dt) {
    if (this.asleep) return;
    for (this.t += dt, this.acc = Math.min(.1, (this.acc || 0) + dt); this.acc >= 1 / 60; this.acc -= 1 / 60) {
      let motion = 0;
      for (const n in this.p) {
        const p = this.p[n], o = this.o[n], v = mul(sub(p, o), .99);
        this.o[n] = p.slice(); p[0] += v[0]; p[1] += v[1] - 9.81 / 3600; p[2] += v[2]; motion = Math.max(motion, len(v));
      }
      for (let k = 0; k < 6; k++) {
        for (const [a, b, l] of this.rods) this.pull(a, b, l, false);
        for (const [a, b, l] of this.hold) this.pull(a, b, l, true);
        for (const n in this.p) {
          const p = this.p[n], floor = n === 'head' ? .14 : /chest|hips/.test(n) ? .13 : .07;
          if (p[1] < floor) { p[1] = floor; const o = this.o[n]; o[0] += (p[0] - o[0]) * .35; o[2] += (p[2] - o[2]) * .35; }
        }
      }
      this.still = motion < .004 ? this.still + 1 / 60 : 0;
      if (this.still > .4 || this.t > 4) this.asleep = true;
    }
  }
  pull(a, b, l, onlyPush) {
    const p = this.p[a], q = this.p[b], d = sub(q, p), x = len(d) || 1e-6;
    if (onlyPush && x >= l) return;
    const k = (x - l) / x * .5;
    for (let i = 0; i < 3; i++) { p[i] += d[i] * k; q[i] -= d[i] * k; }
  }
  /* 17 skin matrices for the current particle positions, drawn relative to (x, z) with no turning */
  skin(bones, x, z) {
    const P = n => [this.p[n][0] - x, this.p[n][1], this.p[n][2] - z], B = i => bones[i].slice(1, 4);
    const basis = (up, side) => { const u = norm(up), s = norm(sub(side, mul(u, dot(side, u)))), f = cross(s, u); return [s[0], u[0], f[0], s[1], u[1], f[1], s[2], u[2], f[2]]; };
    const chest = basis(sub(P('chest'), P('hips')), sub(P('shL'), P('shR'))), pelvis = basis(sub(P('chest'), P('hips')), sub(P('hpL'), P('hpR')));
    const M = [], at = [];
    const set = (i, R, pos) => { M[i] = R; at[i] = pos; };
    const child = (i, parent) => add(at[parent], apply(M[parent], sub(B(i), B(parent))));
    const limb = (i, parent, from, to, next) => { const pos = child(i, parent), want = sub(P(to), P(from)), bind = sub(B(next), B(i)); set(i, times(between(apply(M[parent], bind), want), M[parent]), pos); };
    set(1, pelvis, P('hips')); set(0, pelvis, sub(P('hips'), apply(pelvis, sub(B(1), B(0))))); set(2, chest, child(2, 1)); set(3, chest, child(3, 2));
    { const pos = child(4, 3); set(4, times(between(apply(chest, [0, 1, 0]), sub(P('head'), P('chest'))), chest), pos); }
    for (const [u, side] of [[5, 'L'], [11, 'R']]) { limb(u, 3, 'sh' + side, 'el' + side, u + 1); limb(u + 1, u, 'el' + side, 'ha' + side, u + 2); set(u + 2, M[u + 1], child(u + 2, u + 1)); }
    for (const [u, side] of [[8, 'L'], [14, 'R']]) { limb(u, 1, 'hp' + side, 'kn' + side, u + 1); limb(u + 1, u, 'kn' + side, 'ft' + side, u + 2); set(u + 2, M[u + 1], child(u + 2, u + 1)); }
    const out = new Float32Array(17 * 16);
    for (let i = 0; i < 17; i++) {
      const R = M[i], b = B(i), T = sub(at[i], apply(R, b)), o = i * 16;
      for (let r = 0; r < 3; r++) { for (let c = 0; c < 3; c++) out[o + c * 4 + r] = R[r * 3 + c]; out[o + 12 + r] = T[r]; }
      out[o + 15] = 1;
    }
    return out;
  }
}
const api = { spring, legIK, plant, between, apply, times, Ragdoll, JOINT };
if (typeof module !== 'undefined') module.exports = api; else root.Motion = api;
})(this);
