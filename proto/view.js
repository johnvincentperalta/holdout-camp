/* Minimal WebGL renderer: flat-shaded vertex colours, orthographic camera. */
(function () {
'use strict';
const PITCH = 0.74;
/* shared by the picture and the shadow passes, so shadows sway and ripple with what casts them */
const POSE = `attribute vec3 p; attribute float j; uniform mat4 model; uniform mat4 bones[17]; uniform float skinned,sway;
uniform mediump float time,water;
mat4 place(){ mat4 M=model; if(skinned>.5) M=model*bones[int(j+.5)]; return M; }
vec4 world(mat4 M){
  vec4 w=M*vec4(p,1.);
  if(sway>0.){ float h=max(p.y,0.); w.x+=sin(time*1.7+w.x*.5+w.z*.35)*sway*h*h*.011; w.z+=sin(time*1.3+w.z*.6)*sway*h*h*.005; }
  if(water>.5) w.y+=sin(time*2.2+w.x*2.7+w.z*1.9)*.025;
  return w;
}`;
const VS = POSE + `attribute vec3 n,c; uniform mat4 vp; varying vec3 vc,vn,vw;
void main(){
  mat4 M=place(); vn=normalize(mat3(M[0].xyz,M[1].xyz,M[2].xyz)*n); vc=c;
  vec4 w=world(M); vw=w.xyz; gl_Position=vp*w;
}`;
const HIGH = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;
const DEPTH_VS = POSE + `uniform mat4 lvp; void main(){ gl_Position=lvp*world(place()); }`;
/* depth packed into the four colour bytes, which every phone can read back */
const DEPTH_FS = HIGH + `void main(){
  vec4 e=fract(gl_FragCoord.z*vec4(1.,255.,65025.,16581375.)); e-=e.yzww*vec4(1./255.,1./255.,1./255.,0.); gl_FragColor=e;
}`;
const FS = HIGH + `varying vec3 vc,vn,vw; uniform vec4 tint; uniform float night,alpha,glow,wet,snow;
uniform mediump float time,water;
uniform vec3 sun,suncol,mood; uniform vec4 lamps[8];
uniform sampler2D atlas; uniform mat4 cascade[3]; uniform float shade;
float unpack(vec4 c){ return dot(c, vec4(1.,1./255.,1./65025.,1./16581375.)); }
/* four soft-edged taps in one tile of the atlas */
float tap(vec2 uv, vec2 tile, float depth){
  vec2 px=uv*1024.-.5, f=fract(px), base=(floor(px)+.5)/1024.; float o=1./1024.;
  float a=step(depth,unpack(texture2D(atlas,(base+tile)*.5))), b=step(depth,unpack(texture2D(atlas,(base+vec2(o,0.)+tile)*.5))),
        c=step(depth,unpack(texture2D(atlas,(base+vec2(0.,o)+tile)*.5))), d=step(depth,unpack(texture2D(atlas,(base+vec2(o,o)+tile)*.5)));
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
}
/* the sharpest cascade that covers this point */
float lit(vec3 N){
  if(shade<=0.) return 1.;
  float slope=1.-clamp(dot(N,sun),0.,1.);
  vec3 q=(cascade[0]*vec4(vw+N*.04,1.)).xyz*.5+.5;
  if(q.x>.004&&q.x<.996&&q.y>.004&&q.y<.996) return tap(q.xy,vec2(0.,0.),q.z-.0006-.0012*slope);
  q=(cascade[1]*vec4(vw+N*.08,1.)).xyz*.5+.5;
  if(q.x>.004&&q.x<.996&&q.y>.004&&q.y<.996) return tap(q.xy,vec2(1.,0.),q.z-.001-.0018*slope);
  q=(cascade[2]*vec4(vw+N*.14,1.)).xyz*.5+.5;
  if(q.x>.004&&q.x<.996&&q.y>.004&&q.y<.996) return tap(q.xy,vec2(0.,1.),q.z-.0016-.0028*slope);
  return 1.;
}
void main(){
  vec3 N=normalize(vn);
  float facing=max(dot(N,sun),0.);
  float l=mix(1., lit(N), shade*(1.-glow));
  // cool light from the open sky, warm light bounced off the ground, and the sun on top
  vec3 s=mix(vec3(.53,.48,.44), vec3(.60,.65,.74), N.y*.5+.5)*mix(.84,1.,l) + vec3(.60,.55,.45)*facing*l;
  vec3 base=vc;
  if(water>.5) base+=vec3(.16,.2,.22)*max(0.,sin(vw.x*4.+time*2.)*sin(vw.z*5.-time*1.6)-.45);
  base=mix(base, vec3(.93,.95,1.), snow*clamp((N.y-.55)*2.6,0.,1.)*(1.-water));
  base*=1.-.2*wet;
  vec3 col=base*s*mix(suncol, vec3(1.), night);
  col+=base*.11*pow(1.-clamp(abs(N.y),0.,1.),2.)*max(dot(N.xz,-sun.xz),0.)*(1.-night);
  col+=wet*.09*max(N.y,0.)*vec3(.6,.7,.85);
  col=mix(col, col*vec3(.5,.6,.95)*mood, night*(1.-glow));
  if(night>.05){
    float warm=0.;
    for(int i=0;i<8;i++){ if(lamps[i].w>0.){ vec3 d=lamps[i].xyz-vw; float ld=length(d); float f=max(0.,1.-ld/lamps[i].w); warm+=f*f*(.55+.45*max(dot(N,d/max(ld,.01)),0.)); } }
    col+=base*vec3(1.25,.82,.38)*min(warm,1.2)*night*(1.-glow);
  }
  col=mix(col, tint.rgb, tint.a);
  gl_FragColor=vec4(col,alpha);
}`;
const TILE = 1024;
const SWAYS = /Tree_|Grass|Fern|Bush_|Flowers|Cattails|Cornstalk|Laundry|Sapling/;
const FLAT = { disc: 1, pad: 1, water: 1, shore: 1, flame: 1, smoke: 1, bit: 1, bolt: 1, spit: 1 };

class View {
  constructor(canvas, packed) {
    this.canvas = canvas;
    const gl = this.gl = canvas.getContext('webgl', { antialias: true, alpha: false });
    if (!gl) throw new Error('no-webgl');
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const program = (vs, fs, names) => {
      const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs));
      ['p', 'n', 'c', 'j'].forEach((k, i) => gl.bindAttribLocation(pr, i, k));
      gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      const u = { pr }; for (const k of names) u[k] = gl.getUniformLocation(pr, k); return u;
    };
    this.main = program(VS, FS, ['vp', 'model', 'bones[0]', 'skinned', 'tint', 'night', 'alpha', 'glow', 'time', 'sway', 'water', 'wet', 'snow', 'sun', 'suncol', 'mood', 'lamps[0]', 'atlas', 'cascade[0]', 'shade']);
    this.depth = program(DEPTH_VS, DEPTH_FS, ['lvp', 'model', 'bones[0]', 'skinned', 'time', 'sway', 'water']);
    this.a = { p: 0, n: 1, c: 2, j: 3 }; for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i);
    this.u = this.main; gl.useProgram(this.main.pr);
    // the shadow atlas: three 1024 tiles in one texture
    this.atlas = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.atlas);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, TILE * 2, TILE * 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    this.shadowBuffer = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowBuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.atlas, 0);
    const rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, TILE * 2, TILE * 2);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
    this.canShadow = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.uniform1i(this.main.atlas, 0);
    this.cascades = new Float32Array(48); this.radius = [0, 0, 0]; this.centres = [];
    this.meshes = {};
    for (const name in packed.models) this.meshes[name] = this.unpack(packed.models[name], packed.colors, /Tree_/.test(name));
    
    this.meshes.disc = this.flat([0.09, 0.14, 0.08], 14, 1);
    this.meshes.pad = this.quad([1, 1, 1]);
    this.meshes.bit = this.cube();
    // ponds: rounded sheets that run into each other, ringed by sand
    this.meshes.shore = this.pool([.72, .62, .4], 1.62, .004);
    this.meshes.water = this.pool([.18, .53, .79], 1.36, .022);
    for (const name in this.meshes) { this.meshes[name].sways = SWAYS.test(name); this.meshes[name].water = name === 'water' || name === 'SM_LilyPads_A'; this.meshes[name].flat = !!FLAT[name]; }
    this.cam = { x: 0, z: 1, zoom: 13, yaw: 0.7 };
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
  }
  buffer(data) { const gl = this.gl, b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; }
  /* soft: { angle, blend } rounds off edges gentler than angle degrees, keeping a little of the facets */
  mesh(pos, col, joints, soft, keep) {
    const nor = new Float32Array(pos.length);
    let reach = 0, high = 0;
    for (let i = 0; i < pos.length; i += 3) { reach = Math.max(reach, pos[i] * pos[i] + pos[i + 1] * pos[i + 1] + pos[i + 2] * pos[i + 2]); high = Math.max(high, pos[i + 1]); }
    for (let i = 0; i < pos.length; i += 9) {
      const ax = pos[i + 3] - pos[i], ay = pos[i + 4] - pos[i + 1], az = pos[i + 5] - pos[i + 2];
      const bx = pos[i + 6] - pos[i], by = pos[i + 7] - pos[i + 1], bz = pos[i + 8] - pos[i + 2];
      let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = Math.hypot(x, y, z) || 1;
      for (let k = 0; k < 9; k += 3) { nor[i + k] = x / l; nor[i + k + 1] = y / l; nor[i + k + 2] = z / l; }
    }
    if (soft) this.smooth(pos, nor, soft);
    const m = { p: this.buffer(pos), n: this.buffer(nor), c: this.buffer(col), j: this.buffer(joints || new Uint8Array(pos.length / 3)), count: pos.length / 3, reach: Math.sqrt(reach), high };
    if (keep) m.data = { pos, nor, col };
    return m;
  }
  smooth(pos, nor, { angle, blend }) {
    const limit = Math.cos(angle * Math.PI / 180), shared = new Map(), flat = nor.slice(), weight = new Float32Array(pos.length / 9);
    for (let i = 0; i < pos.length; i += 9) {
      const ax = pos[i + 3] - pos[i], ay = pos[i + 4] - pos[i + 1], az = pos[i + 5] - pos[i + 2], bx = pos[i + 6] - pos[i], by = pos[i + 7] - pos[i + 1], bz = pos[i + 8] - pos[i + 2];
      weight[i / 9] = Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx);
    }
    for (let i = 0; i < pos.length; i += 3) {
      const key = Math.round(pos[i] * 500) + ',' + Math.round(pos[i + 1] * 500) + ',' + Math.round(pos[i + 2] * 500);
      const list = shared.get(key); if (list) list.push(i); else shared.set(key, [i]);
    }
    for (const list of shared.values()) for (const i of list) {
      let x = 0, y = 0, z = 0;
      for (const j of list) if (flat[i] * flat[j] + flat[i + 1] * flat[j + 1] + flat[i + 2] * flat[j + 2] >= limit) { const w = weight[(j / 9) | 0]; x += flat[j] * w; y += flat[j + 1] * w; z += flat[j + 2] * w; }
      const l = Math.hypot(x, y, z) || 1;
      nor[i] = flat[i] * (1 - blend) + x / l * blend; nor[i + 1] = flat[i + 1] * (1 - blend) + y / l * blend; nor[i + 2] = flat[i + 2] * (1 - blend) + z / l * blend;
    }
  }
  /* many still copies of kept meshes as one: items {mesh, x, z, yaw, scale, tint: [r, g, b]} */
  bake(key, items) {
    let size = 0, reach = 1, high = 0;
    for (const it of items) { const m = this.meshes[it.mesh]; it.from = m; size += m.data.pos.length; }
    const pos = new Float32Array(size), nor = new Float32Array(size), col = new Uint8Array(size);
    let o = 0;
    for (const it of items) {
      const { pos: p, nor: n, col: q } = it.from.data, k = it.scale || 1, c = Math.cos(it.yaw), s = Math.sin(it.yaw), t = it.tint;
      for (let i = 0; i < p.length; i += 3, o += 3) {
        pos[o] = (p[i] * c + p[i + 2] * s) * k + it.x; pos[o + 1] = p[i + 1] * k; pos[o + 2] = (p[i + 2] * c - p[i] * s) * k + it.z;
        nor[o] = n[i] * c + n[i + 2] * s; nor[o + 1] = n[i + 1]; nor[o + 2] = n[i + 2] * c - n[i] * s;
        // autumn colours the leaves (the greener corners) and leaves the trunks alone
        if (t && q[i + 1] > q[i] * .95 && q[i + 1] > q[i + 2] * 1.2) { const l = q[i + 1] * 1.25; col[o] = Math.min(255, l * t[0]); col[o + 1] = Math.min(255, l * t[1]); col[o + 2] = Math.min(255, l * t[2]); }
        else { col[o] = q[i]; col[o + 1] = q[i + 1]; col[o + 2] = q[i + 2]; }
        reach = Math.max(reach, pos[o] * pos[o] + pos[o + 1] * pos[o + 1] + pos[o + 2] * pos[o + 2]); high = Math.max(high, pos[o + 1]);
      }
    }
    this.unbake(key);
    this.meshes[key] = { p: this.buffer(pos), n: this.buffer(nor), c: this.buffer(col), j: this.buffer(new Uint8Array(size / 3)), count: size / 3, reach: Math.sqrt(reach), high, sways: true };
  }
  unbake(key) {
    const old = this.meshes[key]; if (!old) return;
    for (const k of ['p', 'n', 'c', 'j']) this.gl.deleteBuffer(old[k]);
    delete this.meshes[key]; this.bound = null;
  }
  unpack(b64, colors, keep) {
    const bytes = Uint8Array.from(atob(b64), ch => ch.charCodeAt(0));
    const tris = bytes.length / 23, joints = new Uint8Array(tris * 3), pos = new Float32Array(tris * 9), col = new Uint8Array(tris * 9);
    const dv = new DataView(bytes.buffer);
    for (let t = 0; t < tris; t++) {
      for (let k = 0; k < 9; k++) pos[t * 9 + k] = dv.getInt16(t * 23 + k * 2, true) / 500;
      const c = colors[bytes[t * 23 + 18]];
      joints.fill(bytes[t * 23 + 19], t * 3, t * 3 + 3);
      for (let v = 0; v < 3; v++) { const ao = bytes[t * 23 + 20 + v] / 255; for (let k = 0; k < 3; k++) col[t * 9 + v * 3 + k] = c[k] * ao; }
    }
    return this.mesh(pos, col, joints, joints.some(j => j) ? { angle: 62, blend: .75 } : { angle: 38, blend: .6 }, keep);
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
  pool(rgb, r, y) {
    const pos = [], col = [], n = 14, at = i => { const a = (i % n) / n * 6.2832, k = r * (1 + .09 * Math.sin(a * 3 + 1) + .06 * Math.sin(a * 5)); return [Math.cos(a) * k, y, Math.sin(a) * k]; };
    for (let i = 0; i < n; i++) { pos.push(0, y, 0, ...at(i + 1), ...at(i)); for (let k = 0; k < 3; k++) col.push(...rgb.map(v => v * 255)); }
    return this.mesh(new Float32Array(pos), new Uint8Array(col));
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
  /* Cascaded shadows: three light-facing boxes around what the camera looks at, tight and sharp near the middle.
     scene() is drawn into each; the widest is refreshed every third frame. */
  shadows(light, scene, time) {
    const gl = this.gl; if (!this.canShadow) return false;
    const sun = light.sun, norm = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
    const right = norm([sun[2], 0, -sun[0]]), up = [sun[1] * right[2] - sun[2] * right[1], sun[2] * right[0] - sun[0] * right[2], sun[0] * right[1] - sun[1] * right[0]];
    const { hw, hh } = this.basis(), view = Math.hypot(hw, hh / Math.sin(PITCH)), reach = [view * .36, view * .66, view * 1.15], DEEP = 90;
    this.frame = (this.frame || 0) + 1;
    gl.useProgram(this.depth.pr); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowBuffer); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.SCISSOR_TEST);
    gl.uniform1f(this.depth.time, time); this.wind = light.wind || 1;
    this.u = this.depth; this.casting = true; this.bound = null;
    for (let k = 0; k < 3; k++) {
      const R = reach[k];
      if (k === 2 && this.frame % 3 && Math.abs(R - this.radius[2]) < R * .1) continue;
      this.radius[k] = R;
      // snap to whole texels so edges do not crawl as the camera moves
      const c = [this.cam.x, 0, this.cam.z], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], step = 2 * R / TILE;
      const cu = Math.round(dot(c, right) / step) * step, cv = Math.round(dot(c, up) / step) * step, cw = dot(c, sun);
      const M = this.cascades.subarray(k * 16, k * 16 + 16);
      M.set([right[0] / R, up[0] / R, -sun[0] / DEEP, 0, right[1] / R, up[1] / R, -sun[1] / DEEP, 0, right[2] / R, up[2] / R, -sun[2] / DEEP, 0, -cu / R, -cv / R, cw / DEEP, 1]);
      this.box = { right, up, cu, cv, R };
      const x = (k % 2) * TILE, y = (k >> 1) * TILE;
      gl.viewport(x, y, TILE, TILE); gl.scissor(x, y, TILE, TILE); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(this.depth.lvp, false, M);
      scene();
    }
    this.casting = false; this.u = this.main; this.bound = null;
    gl.disable(gl.SCISSOR_TEST); gl.enable(gl.CULL_FACE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(this.main.pr); gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.uniformMatrix4fv(this.main['cascade[0]'], false, this.cascades); gl.uniform1f(this.main.shade, light.shadow);
    return true;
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
    gl.uniform1f(this.u.time, time); gl.uniform1f(this.u.shade, 0); gl.uniform1f(this.u.wet, light.wet || 0);
    gl.uniform3fv(this.u.sun, light.sun || [.42, .82, .39]); gl.uniform3fv(this.u.suncol, light.color || [1, 1, 1]); gl.uniform3fv(this.u.mood, light.mood || [1, 1, 1]);
    const L = new Float32Array(32); lamps.forEach((l, i) => L.set(l, i * 4)); gl.uniform4fv(this.u['lamps[0]'], L);
    this.snow = light.snow || 0; this.wind = light.wind || 1; this.casting = false; this.drawn = 0;
  }
  /* o.bones: Float32Array of 17 skin matrices for a character */
  draw(name, x, y, z, yaw = 0, o = {}) {
    const gl = this.gl, m = this.meshes[name]; if (!m) return;
    const k = o.scale || 1;
    if (this.casting && (m.flat || !o.basis && m.high * k < .45 || o.alpha !== undefined)) return;
    // skip what is well outside the screen, or outside the light box being drawn
    const size = o.size ? Math.max(...o.size) : k * Math.max(1, o.sy || 1), pad = m.reach * size + 1;
    if (this.casting) {
      const b = this.box;
      if (m.land || Math.abs(b.right[0] * x + b.right[2] * z - b.cu) > b.R + pad || Math.abs(b.up[0] * x + b.up[1] * y + b.up[2] * z - b.cv) > b.R + pad) return;
    } else {
      const { r, u, hw, hh } = this.seen, rx = x - this.cam.x, rz = z - this.cam.z;
      if (!m.land && (Math.abs(r[0] * rx + r[2] * rz) > hw + pad || Math.abs(u[0] * rx + u[1] * y + u[2] * rz) > hh + pad)) return;
      this.drawn++;
    }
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
    gl.uniform1f(this.u.sway, m.sways ? this.wind : 0);
    gl.uniform1f(this.u.water, m.water ? 1 : 0);
    if (!this.casting) {
      gl.uniform4fv(this.u.tint, o.tint || [0, 0, 0, 0]);
      gl.uniform1f(this.u.alpha, o.alpha === undefined ? 1 : o.alpha);
      gl.uniform1f(this.u.glow, o.glow ? 1 : 0);
      gl.uniform1f(this.u.snow, o.bones || o.glow || m.flat && !m.water && !m.land ? 0 : this.snow);
    }
    gl.drawArrays(gl.TRIANGLES, 0, m.count);
  }
  blend(on) { const gl = this.gl; if (on) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); } else { gl.disable(gl.BLEND); gl.depthMask(true); } }
}
window.View = View;
})();
