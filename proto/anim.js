/* Skeleton playback: samples a shared clip and builds 17 skin matrices for one character. */
(function () {
'use strict';
const { bones, clips, hips } = window.CHARS;
const cache = {};
for (const g in clips) for (const n in clips[g]) {
  const bytes = Uint8Array.from(atob(clips[g][n].q), c => c.charCodeAt(0));
  cache[g + n] = new Int16Array(bytes.buffer);
}
/* one clip at one moment: 17 quaternions and the hip height */
function sample(kind, clipName, time, q) {
  const g = kind[0], clip = clips[g][clipName], data = cache[g + clipName], frames = data.length / 68 - 1;
  let t = time / clip.dur; t = clip.loop ? t - Math.floor(t) : Math.min(1, Math.max(0, t));
  const f = t * frames, a = Math.min(frames - 1, Math.floor(f)), u = f - a;
  for (let i = 0; i < 17; i++) {
    const p = a * 68 + i * 4, r = p + 68;
    let dot = 0; for (let k = 0; k < 4; k++) dot += data[p + k] * data[r + k];
    const s = dot < 0 ? -1 : 1;
    let l = 0; for (let k = 0; k < 4; k++) { const v = data[p + k] * (1 - u) + s * data[r + k] * u; q[i * 4 + k] = v; l += v * v; }
    l = Math.sqrt(l); for (let k = 0; k < 4; k++) q[i * 4 + k] /= l;
  }
  return hips[kind][clipName][a] * (1 - u) + hips[kind][clipName][a + 1] * u;
}
/* turns one bone further by small x, y, z angles on top of the clip */
function twist(q, i, x, y, z) {
  const cx = Math.cos(x / 2), sx = Math.sin(x / 2), cy = Math.cos(y / 2), sy = Math.sin(y / 2), cz = Math.cos(z / 2), sz = Math.sin(z / 2);
  const bx = sx * cy * cz + cx * sy * sz, by = cx * sy * cz - sx * cy * sz, bz = cx * cy * sz + sx * sy * cz, bw = cx * cy * cz - sx * sy * sz;
  const o = i * 4, ax = q[o], ay = q[o + 1], az = q[o + 2], aw = q[o + 3];
  q[o] = aw * bx + ax * bw + ay * bz - az * by; q[o + 1] = aw * by - ax * bz + ay * bw + az * bx;
  q[o + 2] = aw * bz + ax * by - ay * bx + az * bw; q[o + 3] = aw * bw - ax * bx - ay * by - az * bz;
}
const qa = new Float32Array(68), qb = new Float32Array(68);
let last = [];
/* bends one leg so its ankle reaches a target; the foot keeps its own angle */
function reach(world, u, target) {
  if (!target) return;
  const Mo = window.Motion, [Mu, H] = world[u], [Ml, K] = world[u + 1], [Mf, A] = world[u + 2];
  const { knee, ankle } = Mo.legIK(H, K, A, target), sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const swing = Mo.between(sub(K, H), sub(knee, H)), bend = Mo.between(Mo.apply(swing, sub(A, K)), sub(ankle, knee));
  world[u] = [Mo.times(swing, Mu), H]; world[u + 1] = [Mo.times(bend, Mo.times(swing, Ml)), knee]; world[u + 2] = [Mf, ankle];
}
const BONE = { hips: 1, spine: 2, chest: 3, head: 4, armL: 5, forearmL: 6, armR: 11, forearmR: 12, legL: 8, legR: 14 };
/* mod: { from: [clip, time], mix: 0..1 (how far into the new clip), add: { bone: [x, y, z] },
          plant: (side, ankle) => a place for that ankle in model space, or nothing } */
function pose(kind, clipName, time, mod) {
  let lift = sample(kind, clipName, time, qa);
  if (mod && mod.from && mod.mix < 1) {
    const before = sample(kind, mod.from[0], mod.from[1], qb), m = mod.mix * mod.mix * (3 - 2 * mod.mix);
    lift = before + (lift - before) * m;
    for (let i = 0; i < 68; i += 4) {
      let dot = 0; for (let k = 0; k < 4; k++) dot += qa[i + k] * qb[i + k];
      const s = dot < 0 ? -1 : 1; let l = 0;
      for (let k = 0; k < 4; k++) { const v = qb[i + k] * (1 - m) * s + qa[i + k] * m; qa[i + k] = v; l += v * v; }
      l = Math.sqrt(l); for (let k = 0; k < 4; k++) qa[i + k] /= l;
    }
  }
  if (mod && mod.add) for (const name in mod.add) twist(qa, BONE[name], ...mod.add[name]);
  const world = [], out = new Float32Array(17 * 16);
  for (let i = 0; i < 17; i++) {
    const x = qa[i * 4], y = qa[i * 4 + 1], z = qa[i * 4 + 2], w = qa[i * 4 + 3];
    const [parent, bx, by, bz] = bones[i];
    let tx = bx, ty = by, tz = bz;
    if (parent >= 0) { tx -= bones[parent][1]; ty -= bones[parent][2]; tz -= bones[parent][3]; }
    if (i === 1) ty += lift;
    const R = [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w),
      2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w),
      2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
    let M = R, T = [tx, ty, tz];
    if (parent >= 0) {
      const [P, Q] = world[parent];
      M = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => { const r = (k / 3) | 0, c = k % 3; return P[r * 3] * R[c] + P[r * 3 + 1] * R[3 + c] + P[r * 3 + 2] * R[6 + c]; });
      T = [0, 1, 2].map(r => P[r * 3] * tx + P[r * 3 + 1] * ty + P[r * 3 + 2] * tz + Q[r]);
    }
    world.push([M, T]);
  }
  if (mod && mod.plant) for (const [side, u] of [[0, 8], [1, 14]]) reach(world, u, mod.plant(side, world[u + 2][1]));
  for (let i = 0; i < 17; i++) {
    const [M, T] = world[i], [, bx, by, bz] = bones[i], o = i * 16;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) out[o + c * 4 + r] = M[r * 3 + c];
      out[o + 12 + r] = T[r] - (M[r * 3] * bx + M[r * 3 + 1] * by + M[r * 3 + 2] * bz);
    }
    out[o + 15] = 1;
  }
  last = world;
  return out;
}
/* ---------- animals ---------- */
const lift = Math.sin, TAU = 6.2832;
/* legs: [upper bone, lower bone, front?, left?]; offsets say when in the stride each foot leaves the ground */
const LEGS = [[3, 4, true, true], [5, 6, true, false], [7, 8, false, true], [9, 10, false, false]];
const GAITS = { walk: [.25, .75, 0, .5], trot: [0, .5, .5, 0], gallop: [.05, .15, .55, .65], hop: [.5, .52, 0, .02] };
const rx = a => [1, 0, 0, 0, Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a)];
const ry = a => [Math.cos(a), 0, Math.sin(a), 0, 1, 0, -Math.sin(a), 0, Math.cos(a)];
const rz = a => [Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0, 0, 0, 1];
const mm = (A, B) => [0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => { const r = (k / 3) | 0, c = k % 3; return A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c]; });
const I = rx(0);
/* a: { phase (strides walked), move 0..1, gait, graze 0..1, attack 0..1, look, t (seconds), id } */
function beast(rig, a) {
  const R = rig.bones.map(() => I), t = a.t + a.id * 1.7, m = a.move || 0, p = a.phase || 0;
  let bob = 0, pitch = 0, fore = 0;
  if (rig.kind === 'bird') {
    const peck = (a.graze || 0) * Math.max(0, lift(t * 7)), fly = a.fly || 0;
    R[0] = rx(peck * .45 + fly * -.1);
    R[1] = mm(ry((a.look || 0) * (1 - peck) + lift(t * 1.3) * .25 * (1 - m)), rx(peck * .7 + lift(p * TAU * 2) * .22 * m));
    R[2] = ry(lift(t * 2.1) * .12);
    R[3] = rx(fly ? .9 : -lift(p * TAU) * .7 * m); R[4] = rx(fly ? .9 : lift(p * TAU) * .7 * m);
    const flap = fly ? lift(t * 14) * 1.1 - .2 : Math.max(0, lift(t * .9) - .93) * 9 * lift(t * 30);
    R[5] = rz(flap); R[6] = rz(-flap);
    bob = Math.abs(lift(p * TAU)) * .025 * m;
  } else {
    const hop = a.gait === 'hop', run = a.gait === 'gallop' || hop, off = GAITS[a.gait] || GAITS.walk;
    const reachF = hop ? .8 : run ? .75 : a.gait === 'trot' ? .55 : .42;
    for (let k = 0; k < 4; k++) {
      const [u, l, front] = LEGS[k], c = (p + off[k]) * TAU;
      const swing = -lift(c) * reachF * m, curl = Math.max(0, Math.cos(c)) * (run ? 1.25 : .9) * m;
      R[u] = rx(swing - (front ? curl * .25 : -curl * .2));
      R[l] = rx(front ? curl : curl * .8);
      if (!m) { const shift = Math.max(0, lift(t * .5 + k * 1.9) - .9) * 2; R[u] = rx(-shift * .3); R[l] = rx(shift * .8); }
    }
    bob = hop ? Math.max(0, lift(p * TAU)) * .2 * m : (run ? Math.max(0, lift(p * TAU)) * .09 : Math.abs(lift(p * TAU * 2)) * .014) * m;
    pitch = run ? Math.cos(p * TAU) * (hop ? .26 : .1) * m : 0;
    const graze = a.graze || 0, bite = a.attack || 0;
    fore = graze * (1.15 + lift(t * 6) * .07) + bite * (-.35 + Math.max(0, lift(t * 9)) * .7);
    R[1] = mm(ry((a.look || 0) * (1 - graze) + lift(t * .7) * .22 * (1 - m) * (1 - graze)), rx(fore + lift(p * TAU * 2) * .05 * m + lift(t * 2) * .025));
    R[2] = mm(ry(lift(t * (a.wag || 2)) * (a.wag ? .5 : .22)), rx(run ? .35 * m : lift(t * 1.6) * .08));
  }
  const world = [], out = new Float32Array(17 * 16);
  for (let i = 0; i < rig.bones.length; i++) {
    const [parent, x, y, z] = rig.bones[i];
    if (parent < 0) world.push([i === 0 && rig.kind !== 'bird' ? rx(pitch) : R[0], [x, y + bob, z]]);
    else {
      const [P, Q] = world[parent], [, px, py, pz] = rig.bones[parent], v = [x - px, y - py, z - pz];
      world.push([mm(P, R[i]), [0, 1, 2].map(r => P[r * 3] * v[0] + P[r * 3 + 1] * v[1] + P[r * 3 + 2] * v[2] + Q[r])]);
    }
    const [M, T] = world[i], o = i * 16;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) out[o + c * 4 + r] = M[r * 3 + c];
      out[o + 12 + r] = T[r] - (M[r * 3] * x + M[r * 3 + 1] * y + M[r * 3 + 2] * z);
    }
    out[o + 15] = 1;
  }
  return out;
}
window.Anim = { beast, pose, bones, joints: () => last.map(w => w[1]), duration: (kind, clip) => clips[kind[0]][clip].dur };
})();
