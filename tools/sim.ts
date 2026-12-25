// Balance bot: plays the real game logic and reports pacing. Run with `npm run sim`.
import * as C from '../src/config.ts';
import { Run } from '../src/run.ts';
import { S, hydrate, runStats, museumPercent, crewRate, warp, fmt, metres } from '../src/state.ts';

const arg = (k: string, d: number) => Number(process.argv.find(a => a.startsWith(`--${k}=`))?.split('=')[1] ?? d);
const players = arg('players', 12), planets = arg('planets', 3), ads = arg('ads', 0.35), skill = arg('skill', 0.7);

/** Looks ahead like a person would: chases loot, dodges rocks, reacts late. */
function steer(r: Run, mem: { t: number }) {
  if (r.time < mem.t) return; mem.t = r.time + 0.16 + (1 - skill) * 0.3;
  let best = r.x, score = -1e9;
  for (let x = 1; x <= 9; x += 0.5) {
    let s = -Math.abs(x - r.x) * 0.25;
    for (const e of r.ents) {
      const dy = e.y - r.y; if (e.dead || dy < 0.8 || dy > 9) continue;
      const reach = Math.abs(e.x - (r.x + (x - r.x) * Math.min(1, dy / 3)));
      if (e.k === 'rock' || e.k === 'lava') { if (r.rush <= 0 && reach < e.r + 0.8) s -= 9 / (1 + dy * 0.2); }
      else if (reach < r.st.magnet + e.r) s += ({ ore: 1, rich: 2.4, gem: 6, fuel: 9, tnt: 6, chest: 8, relic: 12, bug: 5 } as Record<string, number>)[e.k] / (1 + dy * 0.15);
    }
    s += (Math.random() - 0.5) * (1 - skill) * 6;
    if (s > score) { score = s; best = x; }
  }
  r.target = best;
}
const med = (a: number[]) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
const rows: { runs: number; min: number; sec: number }[][] = Array.from({ length: planets }, () => []);
const early: number[][] = [];
for (let p = 0; p < players; p++) {
  hydrate(null);
  for (let pl = 0; pl < planets; pl++) {
    let runs = 0, sec = 0; const lens: number[] = [];
    while (!S.coreCracked && runs < 400) {
      const r = new Run(runStats(), Math.random, S.runs === 0), mem = { t: 0 };
      let watched = false;
      while (true) {
        steer(r, mem); r.step(1 / 60); r.events.length = 0;
        if (r.over === 'empty' && !r.refuelled && S.runs > 0 && Math.random() < ads) { r.refuel(); watched = true; }
        if (r.over) break;
      }
      const haul = r.coins * (Math.random() < ads ? 2.8 : 1);
      S.coins += haul + crewRate() * (r.time + 12) / 60; S.bestHaul = Math.max(S.bestHaul, r.coins); S.best = Math.max(S.best, r.y);
      for (const f of r.found) (S.relics[f.relic.id] ??= [0, 0, 0])[f.variant]++;
      runs++; S.runs++; sec += r.time + 12 + (watched ? 0 : 0); lens.push(r.time);
      if (r.over === 'core') S.coreCracked = true;
      let bought = 0;
      while (true) { // buys the cheapest useful thing, like most players do
        const w: Record<C.UpId, number> = { fuel: 1, power: 0.9, value: 1, magnet: 1.6, crew: 2.2, luck: 2.4 };
        const o = C.UPGRADES.filter(u => S.up[u.id] < u.max).map(u => ({ id: u.id, c: C.upCost(u.id, S.up[u.id], S.planet) })).sort((a, b) => a.c * w[a.id] - b.c * w[b.id])[0];
        if (!o || o.c > S.coins) break; S.coins -= o.c; S.up[o.id]++; bought++;
      }
      if (pl === 0 && runs <= 8) (early[runs - 1] ??= []).push(r.y, r.coins, bought, r.time);
      if (p === 0 && pl === 0 && process.argv.includes('--trace')) console.log(String(runs).padStart(3), `${metres(r.y)}m`.padStart(7), `${r.time.toFixed(0)}s`.padStart(5), fmt(r.coins).padStart(8), `bought ${bought}`, JSON.stringify(S.up), `relic+${museumPercent()}%`);
    }
    rows[pl].push({ runs, min: sec / 60, sec: med(lens) }); warp();
  }
}
console.log(`players ${players}  skill ${skill}  ad opt-in ${ads}`);
rows.forEach((r, i) => console.log(`${C.planetOf(i).name.padEnd(7)} runs to core ${med(r.map(x => x.runs))}  (${Math.min(...r.map(x => x.runs))}-${Math.max(...r.map(x => x.runs))})  minutes ${med(r.map(x => x.min)).toFixed(0)}  median dig ${med(r.map(x => x.sec)).toFixed(0)}s`));
early.forEach((e, i) => { const col = (k: number) => med(e.filter((_, j) => j % 4 === k)); console.log(`run ${i + 1}: ${metres(col(0))}m  ${fmt(col(1))} coins  ${col(2)} upgrades  ${col(3).toFixed(0)}s`); });
