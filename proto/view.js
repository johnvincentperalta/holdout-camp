/* Minimal WebGL renderer: flat-shaded vertex colours, orthographic camera. */
(function () {
'use strict';
const PITCH = 0.74;
const VS = `attribute vec3 p,n,c; attribute float j; uniform mat4 vp,model; uniform mat4 bones[17]; uniform float skinned,sway; uniform mediump float time,water,casting; uniform mediump vec3 sun;
varying vec3 vc,vn,vw;
void main(){
  mat4 M=model; if(skinned>.5) M=model*bones[int(j+.5)];
  vn=normalize(mat3(M[0].xyz,M[1].xyz,M[2].xyz)*n); vc=c;
  vec4 w=M*vec4(p,1.);
  if(sway>0.){ float h=max(p.y,0.); w.x+=sin(time*1.7+w.x*.5+w.z*.35)*sway*h*h*.011; w.z+=sin(time*1.3+w.z*.6)*sway*h*h*.005; }
  if(water>.5) w.y+=sin(time*2.2+w.x*2.7+w.z*1.9)*.025;
  if(casting>.5){ w.xz-=sun.xz*(max(w.y,0.)/sun.y); w.y=.025; }
  vw=w.xyz;
  gl_Position=vp*w;
}`;
const FS = `precision mediump float; varying vec3 vc,vn,vw; uniform vec4 tint; uniform float night,alpha,glow,time,water,casting,wet,snow;
uniform vec3 sun,suncol,mood; uniform vec4 lamps[8];
void main(){
  if(casting>.5){ gl_FragColor=vec4(0.,.03,.02,alpha); return; }
  vec3 N=normalize(vn);
  float s=.56+.55*max(dot(N,sun),0.)+.07*max(N.y,0.);
  vec3 base=vc;
  if(water>.5) base+=vec3(.16,.2,.22)*max(0.,sin(vw.x*4.+time*2.)*sin(vw.z*5.-time*1.6)-.45);
  base=mix(base, vec3(.93,.95,1.), snow*clamp((N.y-.55)*2.6,0.,1.)*(1.-water));
  base*=1.-.2*wet;
  vec3 col=base*s*mix(suncol, vec3(1.), night);
  col+=wet*.09*max(N.y,0.)*vec3(.6,.7,.85);
  col=mix(col, col*vec3(.5,.6,.95)*mood, night*(1.-glow));
  if(night>.05){
    float warm=0.;
    for(int i=0;i<8;i++){ if(lamps[i].w>0.){ vec3 d=lamps[i].xyz-vw; float l=length(d); float f=max(0.,1.-l/lamps[i].w); warm+=f*f*(.55+.45*max(dot(N,d/max(l,.01)),0.)); } }
    col+=base*vec3(1.25,.82,.38)*min(warm,1.2)*night*(1.-glow);
  }
  col=mix(col, tint.rgb, tint.a);
  gl_FragColor=vec4(col,alpha);
}`;
const SWAYS = /Tree_|Grass|Fern|Bush_|Flowers|Cattails|Cornstalk|Laundry|Sapling/;
const FLAT = { disc: 1, pad: 1, water: 1, flame: 1, smoke: 1, bit: 1, bolt: 1, spit: 1 };

class View {
  constructor(canvas, packed) {
    this.canvas = canvas;
    const gl = this.gl = canvas.getContext('webgl', { antialias: true, alpha: false, stencil: true });
    if (!gl) throw new Error('no-webgl');
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr)); gl.useProgram(pr);
    this.a = {}; for (const k of ['p', 'n', 'c', 'j']) { this.a[k] = gl.getAttribLocation(pr, k); gl.enableVertexAttribArray(this.a[k]); }
    this.u = {}; for (const k of ['vp', 'model', 'bones[0]', 'skinned', 'tint', 'night', 'alpha', 'glow', 'time', 'sway', 'water', 'casting', 'wet', 'snow', 'sun', 'suncol', 'mood', 'lamps[0]']) this.u[k] = gl.getUniformLocation(pr, k);
    this.meshes = {};
    for (const name in packed.models) this.meshes[name] = this.unpack(packed.models[name], packed.colors);
    this.meshes.disc = this.flat([0.09, 0.14, 0.08], 14, 1);
    this.meshes.pad = this.quad([1, 1, 1]);
    this.meshes.bit = this.cube();
    for (const name in this.meshes) { this.meshes[name].sways = SWAYS.test(name); this.meshes[name].water = name === 'water' || name === 'SM_LilyPads_A'; this.meshes[name].flat = !!FLAT[name]; }
    this.cam = { x: 0, z: 1, zoom: 13, yaw: 0.7 };
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
  }
  buffer(data) { const gl = this.gl, b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; }
  mesh(pos, col, joints) {
    const nor = new Float32Array(pos.length);
    let reach = 0, high = 0;
    for (let i = 0; i < pos.length; i += 3) { reach = Math.max(reach, pos[i] * pos[i] + pos[i + 1] * pos[i + 1] + pos[i + 2] * pos[i + 2]); high = Math.max(high, pos[i + 1]); }
    for (let i = 0; i < pos.length; i += 9) {
      const ax = pos[i + 3] - pos[i], ay = pos[i + 4] - pos[i + 1], az = pos[i + 5] - pos[i + 2];
      const bx = pos[i + 6] - pos[i], by = pos[i + 7] - pos[i + 1], bz = pos[i + 8] - pos[i + 2];
      let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = Math.hypot(x, y, z) || 1;
      for (let k = 0; k < 9; k += 3) { nor[i + k] = x / l; nor[i + k + 1] = y / l; nor[i + k + 2] = z / l; }
    }
    return { p: this.buffer(pos), n: this.buffer(nor), c: this.buffer(col), j: this.buffer(joints || new Uint8Array(pos.length / 3)), count: pos.length / 3, reach: Math.sqrt(reach), high };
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
  terrain(pos, col) {
    const old = this.meshes.land; if (old) for (const k of ['p', 'n', 'c', 'j']) this.gl.deleteBuffer(old[k]);
    this.meshes.land = this.mesh(pos, col); this.meshes.land.flat = true; this.meshes.land.land = true; this.bound = null;
  }
  cube() {
    const pos = [], col = [];
    const v = [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]];
    for (const [a, b, c, d] of [[4,5,6,7],[1,0,3,2],[0,4,7,3],[5,1,2,6],[3,7,6,2],[0,1,5,4]]) for (const i of [a, b, c, a, c, d]) { pos.push(...v[i].map(x => x / 2)); col.push(255, 255, 255); }
    return this.mesh(new Float32Array(pos), new Uint8Array(col));
  }
  /* turns the following draws into shadows on the ground; the stencil stops them doubling up */
  shadows(on, strength) {
    const gl = this.gl; this.casting = on; this.strength = strength;
    this.blend(on); gl.uniform1f(this.u.casting, on ? 1 : 0);
    if (on) { gl.clear(gl.STENCIL_BUFFER_BIT); gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); gl.disable(gl.CULL_FACE); }
    else { gl.disable(gl.STENCIL_TEST); gl.enable(gl.CULL_FACE); }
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
  begin(night, light = {}, lamps = [], time = 0) {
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
    gl.uniform1f(this.u.night, night); this.bound = null; this.seen = { r, u, hw, hh };
    gl.uniform1f(this.u.time, time); gl.uniform1f(this.u.casting, 0); gl.uniform1f(this.u.wet, light.wet || 0);
    gl.uniform3fv(this.u.sun, light.sun || [.42, .82, .39]); gl.uniform3fv(this.u.suncol, light.color || [1, 1, 1]); gl.uniform3fv(this.u.mood, light.mood || [1, 1, 1]);
    const L = new Float32Array(32); lamps.forEach((l, i) => L.set(l, i * 4)); gl.uniform4fv(this.u['lamps[0]'], L);
    this.snow = light.snow || 0; this.wind = light.wind || 1; this.casting = false; this.drawn = 0;
  }
  /* o.bones: Float32Array of 17 skin matrices for a character */
  draw(name, x, y, z, yaw = 0, o = {}) {
    const gl = this.gl, m = this.meshes[name]; if (!m) return;
    const k = o.scale || 1;
    if (this.casting && (m.flat || m.high * k < .45 || o.alpha !== undefined)) return;
    // skip what is well outside the screen
    const { r, u, hw, hh } = this.seen, rx = x - this.cam.x, rz = z - this.cam.z, pad = m.reach * k * Math.max(1, o.sy || 1) + (this.casting ? 5 : 1);
    if (Math.abs(r[0] * rx + r[2] * rz) > hw + pad || Math.abs(u[0] * rx + u[1] * y + u[2] * rz) > hh + pad) return;
    this.drawn++;
    if (this.bound !== m) {
      for (const k of ['p', 'n', 'c', 'j']) {
        gl.bindBuffer(gl.ARRAY_BUFFER, m[k]);
        gl.vertexAttribPointer(this.a[k], k === 'j' ? 1 : 3, k === 'c' || k === 'j' ? gl.UNSIGNED_BYTE : gl.FLOAT, k === 'c', 0, 0);
      }
      this.bound = m;
    }
    const c = Math.cos(yaw) * k, s = Math.sin(yaw) * k;
    const cr = o.roll ? Math.cos(o.roll) : 1, sr = o.roll ? Math.sin(o.roll) : 0, ky = k * (o.sy || 1);
    let M = [c * cr, k * sr, -s * cr, 0, -c * sr * (o.sy || 1), ky * cr, s * sr * (o.sy || 1), 0, s, 0, c, 0, x, y, z, 1];
    if (o.pitch) { const cp = Math.cos(o.pitch), sp = Math.sin(o.pitch); for (let i = 0; i < 3; i++) { const a = M[4 + i], b = M[8 + i]; M[4 + i] = a * cp + b * sp; M[8 + i] = b * cp - a * sp; } }
    if (o.basis) { const [R, S] = [o.basis, o.size]; M = [R[0] * S[0], R[3] * S[0], R[6] * S[0], 0, R[1] * S[1], R[4] * S[1], R[7] * S[1], 0, R[2] * S[2], R[5] * S[2], R[8] * S[2], 0, x, y, z, 1]; }
    gl.uniformMatrix4fv(this.u.model, false, M);
    gl.uniform1f(this.u.skinned, o.bones ? 1 : 0);
    if (o.bones) gl.uniformMatrix4fv(this.u['bones[0]'], false, o.bones);
    gl.uniform4fv(this.u.tint, o.tint || [0, 0, 0, 0]);
    gl.uniform1f(this.u.alpha, o.alpha === undefined ? 1 : o.alpha);
    gl.uniform1f(this.u.glow, o.glow ? 1 : 0);
    gl.uniform1f(this.u.sway, m.sways ? this.wind : 0);
    gl.uniform1f(this.u.water, m.water ? 1 : 0);
    gl.uniform1f(this.u.snow, o.bones || o.glow || m.flat && !m.water ? 0 : this.snow);
    if (this.casting) gl.uniform1f(this.u.alpha, this.strength);
    gl.drawArrays(gl.TRIANGLES, 0, m.count);
  }
  blend(on) { const gl = this.gl; if (on) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); } else { gl.disable(gl.BLEND); gl.depthMask(true); } }
}
window.View = View;
})();
