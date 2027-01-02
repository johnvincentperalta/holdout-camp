/* Purely visual effects: light, particles, wildlife in the sky, and on-screen touches. Never changes the game. */
(function () {
'use strict';
const S = window.Sim, { N, CELL, DAY, NIGHT_AT, DEFS } = S;
const MAX = 360, bits = [], prints = [], floats = [];
const world = new window.Physics.World(160);
let stumps = new Map(), zs = new Set(), game = null, shots = new WeakSet(), seenHp = new WeakMap(), standing = new Map(), tick = 0, gainTick = 0, lastRes = {}, lastDay = 0, banner = 0, flock = null, flockIn = 12, shake = 0;
const rnd = (a, b) => a + Math.random() * (b - a);
const rgb = (r, g, b) => [r, g, b, 1];
function bit(o) { if (bits.length < MAX) bits.push(Object.assign({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, life: 1, s: .08, grow: 0, a: 1, glow: false }, o, { max: o.life || 1 })); }
function burst(x, y, z, n, color, more) { for (let i = 0; i < n; i++) bit(Object.assign({ x: x + rnd(-.2, .2), y: y + rnd(-.1, .2), z: z + rnd(-.2, .2), vx: rnd(-1.2, 1.2), vy: rnd(.5, 2), vz: rnd(-1.2, 1.2), g: 6, life: rnd(.3, .7), color }, more)); }

function reset(G) {
  game = G; bits.length = prints.length = floats.length = world.bodies.length = 0; stumps = new Map(G.nodes.filter(n => n.type === 'tree').map(n => [n, !!n.stump])); zs = new Set(G.zombies); shots = new WeakSet(); seenHp = new WeakMap(); flock = null; shake = 0;
  standing = new Map(G.buildings.map(b => [b.id, b])); lastRes = Object.assign({}, G.res); lastDay = G.day; banner = 3;
}

/* ---------- things that break and fall (physics.js) ---------- */
const PIECE = { wood: ['deb_wood', 1], stone: ['deb_stone', 2.4], metal: ['deb_metal', 2], canvas: ['deb_cloth', .4] };
function stuff(type) {
  if (/tent|medbay|bedroll/.test(type)) return 'canvas';
  const c = DEFS[type].cost || {}; return (c.metal || 0) > (c.wood || 0) + (c.stone || 0) ? 'metal' : (c.stone || 0) > (c.wood || 0) ? 'stone' : 'wood';
}
/* solid buildings nearby, for debris to bounce off */
function blocks(G, gone) {
  world.blocks.length = 0;
  if (!world.bodies.some(b => !b.asleep)) return;
  for (const b of G.buildings) if (b.done && b !== gone && (DEFS[b.type].solid || DEFS[b.type].wall) && world.bodies.some(p => Math.hypot(p.p[0] - b.x, p.p[2] - b.z) < 6))
    world.blocks.push({ x0: b.x - b.w * .8, x1: b.x + b.w * .8, z0: b.z - b.d * .8, z1: b.z + b.d * .8, y1: DEFS[b.type].wall ? 1.7 : 1.3 });
}
function wreck(b, count, force) {
  const kind = stuff(b.type), [mesh, density] = PIECE[kind], W = b.w * CELL * .42, D = b.d * CELL * .42;
  for (let i = 0; i < count; i++) {
    const size = kind === 'stone' ? [rnd(.25, .55), rnd(.2, .35), rnd(.25, .45)] : kind === 'wood' ? [rnd(.6, 1.5), rnd(.09, .16), rnd(.14, .24)] : [rnd(.45, .9), rnd(.05, .09), rnd(.35, .7)];
    const x = rnd(-W, W), z = rnd(-D, D);
    world.box([b.x + x, rnd(.3, 2), b.z + z], size, { kind: mesh, density, v: [x * rnd(.4, 1.6) * force, rnd(1, 4.5) * force, z * rnd(.4, 1.6) * force], w: [rnd(-5, 5), rnd(-3, 3), rnd(-5, 5)], bounce: kind === 'canvas' ? .02 : .25, life: rnd(14, 24) });
  }
}
/* a felled tree tips over from its cut */
function fell(n) {
  const away = Math.random() * 6.283, dx = Math.cos(away), dz = Math.sin(away);
  world.box([n.x + dx * .12, 2.1, n.z + dz * .12], [.34, 3.2, .34], { kind: 'deb_log', density: 1.2, w: [dz * .9, 0, -dx * .9], v: [dx * 1.45, 0, dz * 1.45], bounce: .1, friction: .9, life: 14 });
  for (let i = 0; i < 9; i++) world.box([n.x + dx * .4 + rnd(-.5, .5), rnd(2.6, 4.2), n.z + dz * .4 + rnd(-.5, .5)], [rnd(.3, .6), rnd(.25, .45), rnd(.3, .6)], { kind: 'deb_leaf', density: .3, v: [dx * rnd(1, 3), rnd(-.5, 1), dz * rnd(1, 3)], w: [rnd(-3, 3), rnd(-3, 3), rnd(-3, 3)], bounce: .05, life: rnd(5, 8) });
}
function debris(view) {
  for (const b of world.bodies) view.draw(b.kind, b.p[0], b.p[1], b.p[2], 0, { basis: b.R, size: b.size.map(s => s * Math.min(1, (b.life - b.age) / 2)) });
}

/* ---------- light ---------- */
function light(G, night) {
  const t = (G.time % DAY) / DAY, day = Math.min(1, t / NIGHT_AT), a = Math.PI * day;
  let sun = [Math.cos(a) * .85, .5 + Math.sin(a) * .5, .39];
  const edge = Math.max(0, 1 - Math.min(t, Math.abs(NIGHT_AT - t)) / .09);   // near sunrise or sunset
  let color = [1 + .14 * edge, 1 - .1 * edge, 1 - .32 * edge];
  if (night > .5) sun = [-.35, .8, .45];
  const l = Math.hypot(...sun); sun = sun.map(v => v / l);
  const siege = (G.day % S.SIEGE_EVERY) === 0;
  const wet = G.weather === 'rain' || G.weather === 'storm';
  return { sun, color, mood: siege ? [1.3, .72, .66] : [1, 1, 1], wet: wet ? 1 : 0, snow: G.weather === 'snow' ? 1 : G.cold() ? .35 : 0,
    wind: G.weather === 'storm' ? 3.2 : G.weather === 'rain' ? 1.7 : 1, shadow: (wet || G.weather === 'fog' || G.weather === 'snow' ? .5 : .95) * (1 - night * .45) };
}
/* up to 8 warm lamps nearest to what the camera looks at */
function lamps(G, cam) {
  const out = [];
  for (const b of G.buildings) {
    if (!b.done) continue;
    if (b.fire > 0) out.push([b.x, 1.5, b.z, 9]);
    else if (b.type === 'campfire') out.push([b.x, 1, b.z, 8]);
    else if (b.type === 'lantern') out.push([b.x + .45, 1.5, b.z, 7]);
    else if (b.type === 'lamp' && G.power.on) out.push([b.x, 3.2, b.z, 12]);
    else if (b.type === 'kitchen' || b.type === 'forge') out.push([b.x, .8, b.z, 4.5]);
    else if (DEFS[b.type].beds && G.occupied(b)) out.push([b.x, 1.6, b.z, 4.5]);
  }
  out.sort((p, q) => Math.hypot(p[0] - cam.x, p[2] - cam.z) - Math.hypot(q[0] - cam.x, q[2] - cam.z));
  return out.slice(0, 8);
}

/* ---------- what happens ---------- */
function update(G, view, dt, clock) {
  if (G !== game) reset(G);
  if (!dt) return;
  const cam = view.cam, night = G.night, near = (x, z) => Math.abs(x - cam.x) < cam.zoom * 2.4 && Math.abs(z - cam.z) < cam.zoom * 2.4;
  const around = () => [cam.x + rnd(-1, 1) * cam.zoom * 1.6, cam.z + rnd(-1, 1) * cam.zoom * 1.3];
  if (G.day !== lastDay) { lastDay = G.day; banner = 3.5; }
  banner -= dt; shake = Math.max(0, shake - dt);
  if ((tick += dt) > .12) {
    tick = 0;
    for (const u of G.units) {
      if (u.inside || !u.task || u.anim !== 'work' || !near(u.x, u.z) || Math.random() > .4) continue;
      const fx = u.x + Math.sin(u.yaw) * .7, fz = u.z + Math.cos(u.yaw) * .7, t = u.task.type;
      if (t === 'gather' && u.task.res === 'wood') burst(fx, .9, fz, 3, rgb(.85, .66, .38));                 // wood chips
      else if (t === 'gather' && (u.task.res === 'stone' || u.task.res === 'metal')) burst(fx, .5, fz, 3, rgb(.62, .6, .58));   // rock dust
      else if (t === 'build' || t === 'repair') burst(fx, .4, fz, 3, rgb(.78, .68, .5), { g: .5, life: rnd(.4, .9), grow: .12, a: .7 });  // construction dust
    }
    for (const b of G.buildings) {
      if (!b.done || !near(b.x, b.z)) continue;
      const smoky = b.type === 'smokehouse' || (night || G.cold()) && (b.type === 'forge' || DEFS[b.type].beds && b.type !== 'tent');
      if (smoky && Math.random() < .5) bit({ x: b.x + .35, y: b.type === 'smokehouse' ? 2.5 : 3.1, z: b.z - .2, vx: .35, vy: .8, life: 2.6, s: .16, grow: .14, a: .45, color: rgb(.5, .5, .52) });
      if ((b.type === 'campfire' || b.type === 'kitchen' || b.type === 'forge' || b.fire > 0) && Math.random() < (b.fire > 0 ? .9 : .4))
        bit({ x: b.x + rnd(-.3, .3), y: .6, z: b.z + rnd(-.3, .3), vx: rnd(-.3, .3), vy: rnd(.8, 1.8), vz: rnd(-.3, .3), life: rnd(.6, 1.5), s: .06, color: rgb(1, rnd(.45, .8), .15), glow: true });  // embers
    }
    if ((G.weather === 'rain' || G.weather === 'storm')) for (let k = 0; k < 9; k++) { const [x, z] = around(); bit({ x, y: .08, z, vy: .7, g: 5, life: .25, s: .07, a: .65, color: rgb(.75, .85, .98) }); }
    if (G.season() === 'Autumn' && Math.random() < .8) {
      const oaks = G.nodes.filter(n => n.type === 'tree' && n.variant === 3 && !n.stump && near(n.x, n.z));
      if (oaks.length) { const n = oaks[Math.floor(Math.random() * oaks.length)]; bit({ x: n.x + rnd(-1, 1), y: rnd(1.8, 3), z: n.z + rnd(-1, 1), vx: rnd(.1, .8), vy: -.5, vz: rnd(-.3, .3), life: 4, s: .1, color: rgb(.88, rnd(.35, .65), .08) }); }
    }
    if (night && G.season() === 'Summer' && Math.random() < .7) { const [x, z] = around(); bit({ x, y: rnd(.4, 1.8), z, vx: rnd(-.3, .3), vy: rnd(-.1, .2), vz: rnd(-.3, .3), life: rnd(2, 4), s: .07, color: rgb(.8, 1, .35), glow: true }); }
    if (G.weather === 'snow' || G.cold()) for (const u of G.units.concat(G.zombies, G.deer)) {
      if (u.inside || u.tower || !near(u.x, u.z)) continue;
      const last = u.print || (u.print = { x: u.x, z: u.z });
      if (Math.hypot(u.x - last.x, u.z - last.z) > .7) { last.x = u.x; last.z = u.z; prints.push({ x: u.x, z: u.z, yaw: u.yaw, t: 22 }); if (prints.length > 220) prints.shift(); }
    }
  }
  for (const s of G.shots) if (!shots.has(s)) {
    shots.add(s); if (s.kind) continue;
    bit({ x: s.a.x, y: s.a.y, z: s.a.z, life: .09, s: .34, color: rgb(1, .85, .35), glow: true });               // muzzle flash
  }
  for (const z of G.zombies) {
    const was = seenHp.get(z); seenHp.set(z, z.hp);
    if (was !== undefined && was - z.hp > 4) burst(z.x, 1.1, z.z, 7, rgb(.35, .47, .2), { s: .09 });             // hit puff
  }
  // buildings that were destroyed sink in a cloud of dust and shake the view
  const now = new Map(G.buildings.map(b => [b.id, b]));
  for (const [id, b] of standing) if (!now.has(id) && b.hp <= 0) {
    if (near(b.x, b.z)) shake = .45;
    wreck(b, Math.min(44, 12 + b.w * b.d * 9), 1);
    for (let k = 0; k < 40; k++) bit({ x: b.x + rnd(-b.w, b.w), y: rnd(0, 1.4), z: b.z + rnd(-b.d, b.d), vx: rnd(-1.5, 1.5), vy: rnd(.3, 2), vz: rnd(-1.5, 1.5), g: 2, life: rnd(.6, 1.6), s: .2, grow: .2, a: .6, color: rgb(.6, .52, .42) });
  }
  // pulled down on purpose: a smaller, gentler heap
  for (const [id, b] of standing) if (!now.has(id) && b.hp > 0 && b.done) wreck(b, 7 + b.w * b.d * 2, .35);
  standing = now;
  for (const n of G.nodes) if (n.type === 'tree') { if (n.stump && stumps.get(n) === false) fell(n); stumps.set(n, !!n.stump); }
  // the fallen dead drop what they carried
  for (const z of zs) if (!G.zombies.includes(z) && z.hp <= 0 && near(z.x, z.z)) for (let i = 0; i < 4; i++) world.box([z.x, rnd(.6, 1.4), z.z], [rnd(.1, .3), .08, rnd(.1, .22)], { kind: 'deb_rag', density: .6, v: [rnd(-2, 2), rnd(1, 3), rnd(-2, 2)], w: [rnd(-6, 6), rnd(-6, 6), rnd(-6, 6)], life: 6 });
  zs = new Set(G.zombies);
  blocks(G); world.step(dt);
  if ((gainTick += dt) > 1.6) {
    gainTick = 0; let n = 0;
    for (const r of ['wood', 'stone', 'metal', 'food', 'meals', 'water', 'meds', 'parts']) {
      const d = Math.round(G.res[r] - (lastRes[r] || 0));
      if (d > 0 && d < 60) floats.push({ x: G.stores.x, y: 2.6 + (n++) * .9, z: G.stores.z, text: '+' + d + ' ' + r, t: 1.6 });
    }
    lastRes = Object.assign({}, G.res);
  }
  for (let i = bits.length - 1; i >= 0; i--) {
    const p = bits[i]; p.life -= dt; if (p.life <= 0) { bits.splice(i, 1); continue; }
    p.vy -= p.g * dt; p.x += p.vx * dt; p.y = Math.max(.04, p.y + p.vy * dt); p.z += p.vz * dt; p.s += p.grow * dt;
  }
  for (let i = prints.length - 1; i >= 0; i--) if ((prints[i].t -= dt) <= 0) prints.splice(i, 1);
  for (let i = floats.length - 1; i >= 0; i--) { const f = floats[i]; f.y += dt * 1.1; if ((f.t -= dt) <= 0) floats.splice(i, 1); }
  // birds cross the sky in the daytime
  if (!flock && !night && G.weather === 'clear' && (flockIn -= dt) <= 0) { flockIn = rnd(20, 45); flock = { x: cam.x - cam.zoom * 2.6, z: cam.z + rnd(-8, 8), vx: rnd(4, 5.5), vz: rnd(-1, 1), t: 0 }; }
  if (flock) { flock.x += flock.vx * dt; flock.z += flock.vz * dt; if ((flock.t += dt) > 18) flock = null; }
}

/* ---------- drawing in the world ---------- */
function ground(view) { for (const p of prints) view.draw('pad', p.x, .015, p.z, p.yaw, { scale: .3, alpha: Math.min(.35, p.t / 30), tint: [.35, .42, .55, 1] }); }
function birds(view, clock) {
  if (!flock) return;
  const yaw = Math.atan2(flock.vx, flock.vz);
  for (let i = 0; i < 7; i++) { const side = i % 2 ? 1 : -1, rank = Math.ceil(i / 2);
    view.draw('SM_Crow_A', flock.x - rank * .9, 7.5 + Math.sin(clock * 3 + i) * .2, flock.z + side * rank * .8, yaw, { scale: 1.6, bones: window.Anim.beast(window.BEASTS.SM_Crow_A, { fly: 1, t: clock, id: i }) }); }
}
function particles(view) {
  for (const p of bits) view.draw('bit', p.x, p.y, p.z, p.x * 3, { scale: p.s, alpha: p.a * Math.min(1, p.life / p.max * 2), tint: p.color, glow: p.glow });
}

/* ---------- drawing on the screen ---------- */
function bubble(ctx, x, y, kind) {
  ctx.fillStyle = '#f1eee4'; ctx.beginPath(); ctx.arc(x, y - 10, 9, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(x - 4, y - 3); ctx.lineTo(x + 4, y - 3); ctx.lineTo(x, y + 3); ctx.fill();
  if (kind === 'food') { ctx.fillStyle = '#d8452f'; ctx.beginPath(); ctx.arc(x, y - 9, 4.5, 0, 7); ctx.fill(); ctx.fillStyle = '#4e8a2a'; ctx.fillRect(x, y - 17, 2, 4); }
  else if (kind === 'water') { ctx.fillStyle = '#2f86c9'; ctx.beginPath(); ctx.moveTo(x, y - 17); ctx.quadraticCurveTo(x + 8, y - 5, x, y - 5); ctx.quadraticCurveTo(x - 8, y - 5, x, y - 17); ctx.fill(); }
  else { ctx.fillStyle = kind === 'tired' ? '#4b5aa8' : '#b4492f'; ctx.font = '900 12px system-ui,sans-serif'; ctx.fillText(kind === 'tired' ? 'Z' : '!', x, y - 6); }
}
function overlay(ctx, view, G, w, h, clock) {
  ctx.textAlign = 'center';
  for (const u of G.units) {
    if (u.inside || u.anim === 'sleep') continue;
    const need = u.thirst < 25 ? 'water' : u.hunger < 25 ? 'food' : u.energy < 15 ? 'tired' : u.morale < 30 ? 'sad' : null;
    if (need) { const p = view.project(u.x, u.tower ? 7.2 : 2.8, u.z); bubble(ctx, p.x, p.y, need); }
  }
  ctx.font = '700 12px system-ui,sans-serif'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(15,20,16,.8)';
  for (const f of floats) { const p = view.project(f.x, f.y, f.z); ctx.globalAlpha = Math.min(1, f.t); ctx.strokeText(f.text, p.x, p.y); ctx.fillStyle = '#d9f5a8'; ctx.fillText(f.text, p.x, p.y); }
  ctx.globalAlpha = 1;
  if (banner > 0) {
    ctx.globalAlpha = Math.min(1, banner, (3.5 - banner) * 3); ctx.font = "700 30px 'Barlow Condensed',system-ui,sans-serif";
    const text = 'Day ' + G.day + ' · ' + G.season(), y = h * .27; ctx.lineWidth = 5; ctx.strokeText(text, w / 2, y); ctx.fillStyle = '#f1eee4'; ctx.fillText(text, w / 2, y); ctx.globalAlpha = 1;
  }
}
/* forked lightning, on the same beat as the flash */
function bolt(ctx, w, h, t) {
  let x = (Math.floor(t / 7) * 211) % w, y = 0;
  ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x, y);
  for (let i = 1; y < h * .55; i++) { x += ((i * 73 + Math.floor(t / 7) * 31) % 37) - 18; y += h * .07; ctx.lineTo(x, y); if (i === 3) { ctx.lineTo(x + 26, y + h * .1); ctx.moveTo(x, y); } }
  ctx.stroke();
}
/* ---------- minimap ---------- */
const mapBox = (w, h) => { const tall = h > w, s = Math.min(92, (tall ? w : h) * .23); return { x: w - s - 8, y: h - s - (tall ? 64 : 50), s }; };
/* the land on the little map changes slowly, so it is painted to one side and reused */
let charted = {};
function chart(G, s) {
  const now = performance.now();
  if (charted.G === G && charted.s === s && now - charted.at < 2000) return charted.canvas;
  const canvas = charted.canvas || document.createElement('canvas'), dpr = 2, k = s / (N * CELL), c = canvas.getContext('2d');
  canvas.width = canvas.height = s * dpr; c.scale(dpr, dpr);
  const at = (px, pz) => [(px + N) * k, (pz + N) * k];
  c.strokeStyle = '#6d6a63';
  for (const road of G.streets || []) { c.lineWidth = Math.max(1, road.w * k * 1.2); c.beginPath(); road.pts.forEach(([px, pz], i) => c[i ? 'lineTo' : 'moveTo'](...at(px, pz))); c.stroke(); }
  for (const n of G.nodes) {
    const [a, b] = at(n.x, n.z), r = n.type === 'nest' ? 6 : n.type === 'ruin' ? n.w * .9 : 1.6;
    c.fillStyle = n.type === 'tree' ? '#3f6b2c' : n.type === 'water' ? '#2f86c9' : n.type === 'nest' ? '#e0533d' : n.type === 'ruin' ? '#a78b6a' : '#9a978e';
    c.fillRect(a - r / 2, b - r / 2, r, r);
  }
  charted = { G, s, at: now, canvas };
  return canvas;
}
function minimap(ctx, view, G, w, h) {
  const { x, y, s } = mapBox(w, h), k = s / (N * CELL), at = (px, pz) => [x + (px + N) * k, y + (pz + N) * k], dot = (e, c, r) => { const [a, b] = at(e.x, e.z); ctx.fillStyle = c; ctx.fillRect(a - r / 2, b - r / 2, r, r); };
  ctx.save(); ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, s, s, 8) : ctx.rect(x, y, s, s); ctx.clip(); ctx.fillStyle = 'rgba(19,27,23,.82)'; ctx.fillRect(x, y, s, s);
  ctx.drawImage(chart(G, s), x, y, s, s);
  for (const b of G.buildings) dot(b, DEFS[b.type].wall ? '#c9a063' : '#f1eee4', Math.max(2, b.w * 2.4));
  for (const u of G.units) if (!u.inside) dot(u, '#8fd047', 3);
  for (const z of G.zombies) dot(z, '#ff5a45', 3);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, s, s); ctx.clip();
  const [a, b] = at(view.cam.x, view.cam.z), v = view.cam.zoom * k; ctx.strokeStyle = '#eeb018'; ctx.lineWidth = 1.5; ctx.strokeRect(a - v * 1.4, b - v, v * 2.8, v * 2); ctx.restore(); ctx.restore();
}
function mapTap(px, py, w, h) {
  const { x, y, s } = mapBox(w, h);
  if (px < x || py < y || px > x + s || py > y + s) return null;
  const k = s / (N * CELL); return { x: (px - x) / k - N, z: (py - y) / k - N };
}

window.FX = { update, light, lamps, ground, debris, world, birds, particles, overlay, bolt, minimap, mapTap, offset: clock => shake ? [Math.sin(clock * 70) * shake * .6, Math.cos(clock * 57) * shake * .6] : [0, 0] };
})();
