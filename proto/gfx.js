/* Ten small effects that make the camp feel lived in. Drawing only; nothing here touches the simulation. */
(function () {
'use strict';
const rnd = (a, b) => a + Math.random() * (b - a);
let bits = [], game = null, timers = {}, hurt = 0, last = new Map(), flashes = [];
const counts = { dust: 0, sparks: 0, steam: 0, embers: 0, butterflies: 0, ripples: 0, breath: 0, eyes: 0, muzzle: 0, hurtflash: 0 };
function every(key, dt, gap) { timers[key] = (timers[key] || 0) - dt; if (timers[key] > 0) return false; timers[key] = gap; return true; }
function add(kind, o) { if (bits.length < 160) { bits.push(Object.assign({ vx: 0, vy: 0, vz: 0, g: 0, s: .06, a: 1, glow: false, life: 1, age: 0 }, o)); counts[kind]++; } }
const near = (cam, e) => Math.abs(e.x - cam.x) < cam.zoom * 2.2 && Math.abs(e.z - cam.z) < cam.zoom * 2.2;
const has = (G, types) => G.buildings.filter(b => b.done && types.includes(b.type));
function update(G, view, dt, night) {
  if (G !== game) { game = G; bits = []; last = new Map(); flashes = []; hurt = 0; }
  const cam = view.cam, season = G.season(), cold = G.cold(), wet = G.weather === 'rain' || G.weather === 'storm';
  for (let i = bits.length - 1; i >= 0; i--) {
    const p = bits[i]; p.age += dt; if (p.age > p.life) { bits.splice(i, 1); continue; }
    p.vy -= p.g * dt; p.x += p.vx * dt; p.y = Math.max(.02, p.y + p.vy * dt); p.z += p.vz * dt;
    if (p.flutter) { p.x += Math.sin(p.age * 5 + p.flutter) * dt * .8; p.y = .8 + Math.sin(p.age * 9 + p.flutter) * .25; }
  }
  hurt = Math.max(0, hurt - dt);
  if (!dt) return;
  // 1 dust under anyone moving, 7 breath in the cold, 10 red edge when someone is hit
  const dusty = every('dust', dt, .16), breath = cold && every('breath', dt, 1.3);
  for (const e of G.units.concat(G.zombies)) {
    const was = last.get(e) || { x: e.x, z: e.z, hp: e.hp };
    if (e.kind === 'unit' && was.hp - e.hp > .05 && e.hunger > 0 && e.thirst > 0 && !(e.sick > 0) && !(e.bleed > 0) && near(cam, e)) { if (hurt <= 0) counts.hurtflash++; hurt = .6; }
    if (!e.inside && near(cam, e)) {
      if (dusty && !wet && !cold && Math.hypot(e.x - was.x, e.z - was.z) > .02) add('dust', { x: e.x + rnd(-.15, .15), y: .06, z: e.z + rnd(-.15, .15), vy: rnd(.1, .35), s: rnd(.05, .09), a: .45, life: .6, color: [.72, .6, .4] });
      if (breath && e.kind === 'unit') add('breath', { x: e.x + Math.sin(e.yaw) * .35, y: 1.55, z: e.z + Math.cos(e.yaw) * .35, vy: .2, s: .07, a: .4, life: .8, color: [.95, .97, 1] });
    }
    last.set(e, { x: e.x, z: e.z, hp: e.hp });
  }
  // 2 sparks at the workshops, 3 steam from the pots, 4 embers over fires
  if (every('sparks', dt, .5)) for (const b of has(G, ['forge', 'workshop', 'stonecutter'])) if (near(cam, b) && G.units.some(u => u.anim === 'work' && Math.hypot(u.x - b.x, u.z - b.z) < 2.6))
    for (let k = 0; k < 5; k++) add('sparks', { x: b.x, y: 1, z: b.z, vx: rnd(-1.6, 1.6), vy: rnd(1, 2.6), vz: rnd(-1.6, 1.6), g: 7, s: .035, glow: true, life: rnd(.3, .6), color: [1, .78, .25] });
  if (every('steam', dt, .35)) for (const b of has(G, ['kitchen', 'bathhouse'])) if (near(cam, b)) add('steam', { x: b.x + rnd(-.1, .1), y: 1.3, z: b.z + rnd(-.1, .1), vy: rnd(.5, .8), s: rnd(.08, .14), a: .4, life: 1.6, color: [.92, .94, .96] });
  if (every('embers', dt, .2)) for (const b of has(G, ['campfire', 'beacon'])) if (near(cam, b)) add('embers', { x: b.x + rnd(-.2, .2), y: b.type === 'beacon' ? 2.8 : .5, z: b.z + rnd(-.2, .2), vx: rnd(-.25, .25), vy: rnd(.7, 1.5), vz: rnd(-.25, .25), s: .03, glow: true, life: rnd(.8, 1.5), color: [1, .55, .15] });
  // 5 butterflies on fair days, 6 ripples in the rain
  if (!G.night && !wet && (season === 'Spring' || season === 'Summer') && every('butterflies', dt, 1.5)) add('butterflies', { x: cam.x + rnd(-1, 1) * cam.zoom, y: .8, z: cam.z + rnd(-1, 1) * cam.zoom, vx: rnd(-.4, .4), vz: rnd(-.4, .4), flutter: rnd(1, 6), s: .07, life: 7, color: [[1, .85, .2], [1, .5, .2], [.55, .75, 1], [1, 1, 1]][Math.floor(rnd(0, 4))] });
  if (wet && every('ripples', dt, .06)) add('ripples', { x: cam.x + rnd(-1.4, 1.4) * cam.zoom, y: .02, z: cam.z + rnd(-1.4, 1.4) * cam.zoom, s: .1, ring: true, life: .7, color: [.8, .9, 1] });
  // 9 muzzle flashes
  for (const s of G.shots) if (!s.kind && !s.seen) { s.seen = true; if (near(cam, s.a)) { flashes.push({ x: s.a.x, y: s.a.y, z: s.a.z, t: .08 }); counts.muzzle++; } }
  flashes = flashes.filter(f => (f.t -= dt) > 0);
}
/* drawn with blending on */
function draw(view, G, night) {
  for (const p of bits) {
    if (p.ring) view.draw('disc', p.x, .025, p.z, 0, { scale: .08 + p.age * .5, alpha: .35 * (1 - p.age / p.life), tint: [...p.color, 1] });
    else view.draw('bit', p.x, p.y, p.z, p.flutter ? p.age * 3 : p.x * 3, { scale: p.s, sy: p.flutter ? .25 + Math.abs(Math.sin(p.age * 14)) * .6 : 1, alpha: p.a * Math.min(1, (1 - p.age / p.life) * 2), tint: p.color, glow: p.glow });
  }
  for (const f of flashes) view.draw('bit', f.x, f.y, f.z, f.x, { scale: .22, tint: [1, .9, .5], glow: true });
  // 8 eyes that shine in the dark
  if (night > .5) for (const z of G.zombies) {
    const h = z.crawl ? .45 : z.type === 'wolf' ? .75 : z.type === 'brute' || z.type === 'heavy' ? 2.05 : 1.62, c = Math.cos(z.yaw), s = Math.sin(z.yaw);
    for (const side of [-.09, .09]) view.draw('bit', z.x + s * .22 + c * side, h, z.z + c * .22 - s * side, z.yaw, { scale: .045, tint: z.type === 'burner' ? [1, .5, .1] : [1, .16, .1], glow: true });
    counts.eyes++;
  }
}
function overlay(ctx, w, h) {
  if (hurt <= 0) return;
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .4, w / 2, h / 2, Math.max(w, h) * .65);
  g.addColorStop(0, 'rgba(190,30,20,0)'); g.addColorStop(1, 'rgba(190,30,20,' + (hurt * .55) + ')');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}
window.GFX = { update, draw, overlay, counts };
})();
