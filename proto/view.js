/* Minimal WebGL renderer: flat-shaded vertex colours, orthographic camera. */
(function () {
'use strict';
const PITCH = 0.74;
const VS = `attribute vec3 p,n,c; attribute float j; uniform mat4 vp,model; uniform mat4 bones[17]; uniform float skinned;
varying vec3 vc,vn;
void main(){
  mat4 M=model; if(skinned>.5) M=model*bones[int(j+.5)];
  vn=normalize(mat3(M[0].xyz,M[1].xyz,M[2].xyz)*n); vc=c;
  gl_Position=vp*(M*vec4(p,1.));
}`;
const FS = `precision mediump float; varying vec3 vc,vn; uniform vec4 tint; uniform float night,alpha,glow;
void main(){
  float s=.56+.55*max(dot(normalize(vn),vec3(.42,.82,.39)),0.)+.07*max(vn.y,0.);
  vec3 col=vc*s;
  col=mix(col, col*vec3(.55,.63,.9), night*(1.-glow));
  col=mix(col, tint.rgb, tint.a);
  gl_FragColor=vec4(col,alpha);
}`;

class View {
  constructor(canvas, packed) {
    this.canvas = canvas;
    const gl = this.gl = canvas.getContext('webgl', { antialias: true, alpha: false });
    if (!gl) throw new Error('no-webgl');
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
    this.a = {}; for (const k of ['p', 'n', 'c', 'j']) { this.a[k] = gl.getAttribLocation(pr, k); gl.enableVertexAttribArray(this.a[k]); }
    this.u = {}; for (const k of ['vp', 'model', 'bones[0]', 'skinned', 'tint', 'night', 'alpha', 'glow']) this.u[k] = gl.getUniformLocation(pr, k);
    this.meshes = {};
    for (const name in packed.models) this.meshes[name] = this.unpack(packed.models[name], packed.colors);
    this.meshes.disc = this.flat([0.09, 0.14, 0.08], 14, 1);
    this.meshes.pad = this.quad([1, 1, 1]);
    this.cam = { x: 0, z: 1, zoom: 13, yaw: 0.7 };
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
  }
  buffer(data) { const gl = this.gl, b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; }
  mesh(pos, col, joints) {
    const nor = new Float32Array(pos.length);
    for (let i = 0; i < pos.length; i += 9) {
      const ax = pos[i + 3] - pos[i], ay = pos[i + 4] - pos[i + 1], az = pos[i + 5] - pos[i + 2];
      const bx = pos[i + 6] - pos[i], by = pos[i + 7] - pos[i + 1], bz = pos[i + 8] - pos[i + 2];
      let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = Math.hypot(x, y, z) || 1;
      for (let k = 0; k < 9; k += 3) { nor[i + k] = x / l; nor[i + k + 1] = y / l; nor[i + k + 2] = z / l; }
    }
    return { p: this.buffer(pos), n: this.buffer(nor), c: this.buffer(col), j: this.buffer(joints || new Uint8Array(pos.length / 3)), count: pos.length / 3 };
  }
  unpack(b64, colors) {
    const bytes = Uint8Array.from(atob(b64), ch => ch.charCodeAt(0));
    const tris = bytes.length / 20, joints = new Uint8Array(tris * 3), pos = new Float32Array(tris * 9), col = new Uint8Array(tris * 9);
    const dv = new DataView(bytes.buffer);
    for (let t = 0; t < tris; t++) {
      for (let k = 0; k < 9; k++) pos[t * 9 + k] = dv.getInt16(t * 20 + k * 2, true) / 500;
      const c = colors[bytes[t * 20 + 18]];
      joints.fill(bytes[t * 20 + 19], t * 3, t * 3 + 3);
      for (let v = 0; v < 3; v++) col.set(c, t * 9 + v * 3);
    }
    return this.mesh(pos, col, joints);
  }
  flat(rgb, n, r) {
    const pos = [], col = [];
    for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; pos.push(0, 0, 0, Math.cos(b) * r, 0, Math.sin(b) * r, Math.cos(a) * r, 0, Math.sin(a) * r); for (let k = 0; k < 3; k++) col.push(...rgb.map(v => v * 255)); }
    return this.mesh(new Float32Array(pos), new Uint8Array(col));
  }
  quad(rgb) {
    const pos = new Float32Array([-.5, 0, -.5, -.5, 0, .5, .5, 0, .5, -.5, 0, -.5, .5, 0, .5, .5, 0, -.5]);
    const col = []; for (let i = 0; i < 6; i++) col.push(...rgb.map(v => v * 255));
    return this.mesh(pos, new Uint8Array(col));
  }
  basis() {
    const y = this.cam.yaw, cp = Math.cos(PITCH), sp = Math.sin(PITCH);
    const d = [-Math.sin(y) * cp, -sp, -Math.cos(y) * cp], r = [Math.cos(y), 0, -Math.sin(y)];
    const u = [r[1] * d[2] - r[2] * d[1], r[2] * d[0] - r[0] * d[2], r[0] * d[1] - r[1] * d[0]];
    const hh = this.cam.zoom, hw = hh * this.canvas.clientWidth / this.canvas.clientHeight;
    return { d, r, u, hw, hh };
  }
  /* screen pixels -> point on the ground */
  ground(px, py) {
    const { d, r, u, hw, hh } = this.basis(), sx = px / this.canvas.clientWidth * 2 - 1, sy = 1 - py / this.canvas.clientHeight * 2;
    const o = [this.cam.x + r[0] * sx * hw + u[0] * sy * hh, r[1] * sx * hw + u[1] * sy * hh, this.cam.z + r[2] * sx * hw + u[2] * sy * hh];
    const t = -o[1] / d[1];
    return { x: o[0] + d[0] * t, z: o[2] + d[2] * t };
  }
  project(x, y, z) {
    const { r, u, hw, hh } = this.basis(), v = [x - this.cam.x, y, z - this.cam.z];
    const dot = a => a[0] * v[0] + a[1] * v[1] + a[2] * v[2];
    return { x: (dot(r) / hw + 1) / 2 * this.canvas.clientWidth, y: (1 - dot(u) / hh) / 2 * this.canvas.clientHeight };
  }
  begin(night) {
    const gl = this.gl, c = this.canvas, dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    const w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    gl.viewport(0, 0, w, h);
    const mix = (a, b) => a + (b - a) * night;
    gl.clearColor(mix(.36, .07), mix(.55, .11), mix(.2, .17), 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const { d, r, u, hw, hh } = this.basis(), x = this.cam.x, z = this.cam.z, far = 200;
    const tx = -(r[0] * x + r[2] * z), ty = -(u[0] * x + u[2] * z), tz = -(d[0] * x + d[2] * z);
    gl.uniformMatrix4fv(this.u.vp, false, new Float32Array([
      r[0] / hw, u[0] / hh, d[0] / far, 0,
      r[1] / hw, u[1] / hh, d[1] / far, 0,
      r[2] / hw, u[2] / hh, d[2] / far, 0,
      tx / hw, ty / hh, tz / far, 1]));
    gl.uniform1f(this.u.night, night); this.bound = null;
  }
  /* o.bones: Float32Array of 17 skin matrices for a character */
  draw(name, x, y, z, yaw = 0, o = {}) {
    const gl = this.gl, m = this.meshes[name]; if (!m) return;
    if (this.bound !== m) {
      for (const k of ['p', 'n', 'c', 'j']) {
        gl.bindBuffer(gl.ARRAY_BUFFER, m[k]);
        gl.vertexAttribPointer(this.a[k], k === 'j' ? 1 : 3, k === 'c' || k === 'j' ? gl.UNSIGNED_BYTE : gl.FLOAT, k === 'c', 0, 0);
      }
      this.bound = m;
    }
    const k = o.scale || 1, c = Math.cos(yaw) * k, s = Math.sin(yaw) * k;
    const cr = o.roll ? Math.cos(o.roll) : 1, sr = o.roll ? Math.sin(o.roll) : 0, ky = k * (o.sy || 1);
    gl.uniformMatrix4fv(this.u.model, false, [c * cr, k * sr, -s * cr, 0, -c * sr * (o.sy || 1), ky * cr, s * sr * (o.sy || 1), 0, s, 0, c, 0, x, y, z, 1]);
    gl.uniform1f(this.u.skinned, o.bones ? 1 : 0);
    if (o.bones) gl.uniformMatrix4fv(this.u['bones[0]'], false, o.bones);
    gl.uniform4fv(this.u.tint, o.tint || [0, 0, 0, 0]);
    gl.uniform1f(this.u.alpha, o.alpha === undefined ? 1 : o.alpha);
    gl.uniform1f(this.u.glow, o.glow ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, m.count);
  }
  blend(on) { const gl = this.gl; if (on) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); } else { gl.disable(gl.BLEND); gl.depthMask(true); } }
}
window.View = View;
})();
