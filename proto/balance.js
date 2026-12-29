/* Plays many games with the scripted players and reports how hard the game is.
   node proto/balance.js            compare with the committed baseline
   node proto/balance.js --save     make the current numbers the new baseline */
const fs = require('fs'), path = require('path');
const S = require('./sim.js');
const { STRATEGIES } = require('./bots.js');
const SEEDS = 30, DAYS = 15, BASE = path.join(__dirname, 'balance_baseline.json');

function play(strategy, seed) {
  const g = new S.Game(seed), act = STRATEGIES[strategy](g);
  let day = 1, lost = 0, firstLoss = 0; const siege = {};
  while (!g.over && g.day <= DAYS) {
    g.step(.1); act(g); g.events.length = 0;
    if (g.lost && !firstLoss) firstLoss = g.day;
    if (g.day !== day) {           // a new dawn closes the day before it
      if (day % S.SIEGE_EVERY === 0) siege[day] = g.lost - lost;
      lost = g.lost; day = g.day;
    }
  }
  return { fell: g.over ? 1 : 0, people: g.units.length, lost: g.lost, kills: g.kills, built: g.built, food: g.res.food, water: g.res.water, firstLoss: firstLoss || DAYS + 1, siege };
}
const median = a => { const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mean = a => a.reduce((s, v) => s + v, 0) / (a.length || 1);
const round = v => Math.round(v * 10) / 10;

function measure(strategy) {
  const r = []; for (let seed = 1; seed <= SEEDS; seed++) r.push(play(strategy, seed));
  const col = k => r.map(x => x[k]);
  const out = {
    'Camps that fell (%)': round(mean(col('fell')) * 100),
    'People alive at the end (median)': median(col('people')),
    'People lost (mean)': round(mean(col('lost'))),
    'First death on day (median)': median(col('firstLoss')),
    'Zombies stopped (mean)': round(mean(col('kills'))),
    'Buildings finished (mean)': round(mean(col('built'))),
    'Food in store at the end (median)': median(col('food')),
    'Water in store at the end (median)': median(col('water')),
  };
  for (let d = S.SIEGE_EVERY; d <= DAYS; d += S.SIEGE_EVERY) out['Lost in the day-' + d + ' siege (mean)'] = round(mean(r.filter(x => d in x.siege).map(x => x.siege[d])));
  return out;
}

const started = Date.now();
const now = {}; for (const s in STRATEGIES) now[s] = measure(s);
const base = fs.existsSync(BASE) ? JSON.parse(fs.readFileSync(BASE)) : null;
let md = `## Balance report\n\n${SEEDS} games per player, ${DAYS} days each. "Change" is against the committed baseline.\n`;
for (const s in now) {
  md += `\n### ${s === 'idle' ? 'Player who does nothing' : 'Player who defends the camp'}\n\n| Measure | Now | Change |\n|---|---:|---:|\n`;
  for (const k in now[s]) {
    const old = base && base[s] && base[s][k], diff = old === undefined || old === null || !base ? '—' : round(now[s][k] - old);
    md += `| ${k} | ${now[s][k]} | ${diff > 0 ? '+' + diff : diff === 0 ? '·' : diff} |\n`;
  }
}
/* long games: does the valley keep supplying the camp? */
const LONG = 60, LSEEDS = 8, long = [];
for (let seed = 1; seed <= LSEEDS; seed++) {
  const g = new S.Game(seed), act = STRATEGIES.defender(g), out = {}; let day = 1, peak = 0;
  while (!g.over && g.day <= LONG) {
    g.step(.1); act(g); g.events.length = 0;
    if (g.day !== day) { day = g.day; peak = Math.max(peak, g.units.length); for (const r of ['wood', 'food', 'water']) if (!out[r] && g.res[r] < 1) out[r] = day; }
  }
  long.push({ days: Math.min(g.day, LONG), peak, out, trees: g.nodes.filter(n => n.type === 'tree' && !n.stump).length, rock: g.nodes.filter(n => n.type === 'rock').length });
}
md += `\n### Long game (${LONG} days, ${LSEEDS} games, defending player)\n\n| Measure | Now |\n|---|---:|\n| Camps still standing | ${long.filter(x => x.days >= LONG).length} of ${LSEEDS} |\n| Days survived (median) | ${median(long.map(x => x.days))} |\n| Most people at once (median) | ${median(long.map(x => x.peak))} |\n`;
for (const r of ['wood', 'food', 'water']) md += `| Games where ${r} ran out | ${long.filter(x => x.out[r]).length} |\n`;
md += `| Trees left at the end (median) | ${median(long.map(x => x.trees))} |\n| Rock outcrops left (median) | ${median(long.map(x => x.rock))} |\n`;
console.log(md + `\nRan in ${Math.round((Date.now() - started) / 1000)}s`);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
if (process.argv.includes('--save')) { fs.writeFileSync(BASE, JSON.stringify(now, null, 1) + '\n'); console.log('baseline saved'); }
