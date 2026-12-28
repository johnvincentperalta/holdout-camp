/* Skeleton playback: samples a shared clip and builds 17 skin matrices for one character. */
(function () {
'use strict';
const { bones, clips, hips } = window.CHARS;
const cache = {};
for (const g in clips) for (const n in clips[g]) {
  const bytes = Uint8Array.from(atob(clips[g][n].q), c => c.charCodeAt(0));
  cache[g + n] = new Int16Array(bytes.buffer);
}
/* quaternion + translation -> 3x4 rows kept as a column-major mat4 */
function pose(kind, clipName, time) {
  const g = kind[0], clip = clips[g][clipName], data = cache[g + clipName], frames = data.length / 68 - 1;
  let t = time / clip.dur; t = clip.loop ? t - Math.floor(t) : Math.min(1, Math.max(0, t));
  const f = t * frames, a = Math.min(frames - 1, Math.floor(f)), u = f - a;
  const lift = hips[kind][clipName][a] * (1 - u) + hips[kind][clipName][a + 1] * u;
  const world = [], out = new Float32Array(17 * 16);
  for (let i = 0; i < 17; i++) {
    let x = 0, y = 0, z = 0, w = 0, dot = 0;
    const p = a * 68 + i * 4, q = p + 68;
    for (let k = 0; k < 4; k++) dot += data[p + k] * data[q + k];
    const s = dot < 0 ? -1 : 1;
    x = data[p] * (1 - u) + s * data[q] * u; y = data[p + 1] * (1 - u) + s * data[q + 1] * u;
    z = data[p + 2] * (1 - u) + s * data[q + 2] * u; w = data[p + 3] * (1 - u) + s * data[q + 3] * u;
    const l = Math.hypot(x, y, z, w); x /= l; y /= l; z /= l; w /= l;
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
    const o = i * 16;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) out[o + c * 4 + r] = M[r * 3 + c];
      out[o + 12 + r] = T[r] - (M[r * 3] * bx + M[r * 3 + 1] * by + M[r * 3 + 2] * bz);
    }
    out[o + 15] = 1;
  }
  return out;
}
window.Anim = { pose, duration: (kind, clip) => clips[kind[0]][clip].dur };
})();
