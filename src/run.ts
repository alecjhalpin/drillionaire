// One dig. Pure logic with no drawing, so the balance bot in tools/sim.ts can play it.
import * as C from './config.ts';
import type { RunStats } from './state.ts';

export type Kind = 'ore' | 'rich' | 'gem' | 'rock' | 'fuel' | 'tnt' | 'chest' | 'relic' | 'bug' | 'lava';
export interface Ent { k: Kind; x: number; y: number; r: number; layer: number; vx: number; seed: number; pull: boolean; dead: boolean }
export type Ev =
  | { t: 'pick'; k: Kind; x: number; y: number; n: number; combo: number; layer: number }
  | { t: 'smash' | 'crash' | 'boom' | 'fuel' | 'burn'; x: number; y: number; r: number }
  | { t: 'relic'; x: number; y: number; relic: C.Relic; variant: C.Variant }
  | { t: 'gems'; x: number; y: number; n: number }
  | { t: 'layer'; i: number } | { t: 'rush' } | { t: 'rushEnd' } | { t: 'empty' } | { t: 'core' };

const TAU = Math.PI * 2;
export const layerAt = (y: number) => { let i = 0; while (i < 5 && y >= C.LAYER_ENDS[i]) i++; return i; };

export class Run {
  x = C.WORLD_W / 2; y = 0; ang = 0; target = C.WORLD_W / 2; speed = 0;
  fuel: number; time = 0; coins = 0; gems = 0; combo = 0; comboT = 0; bestCombo = 0;
  rush = 0; meter = 0; stun = 0; over: '' | 'empty' | 'core' = ''; refuelled = false;
  layer = 0; ents: Ent[] = []; events: Ev[] = [];
  path: { x: number; y: number }[] = [{ x: C.WORLD_W / 2, y: -1 }];
  holes: { x: number; y: number; r: number }[] = [];
  found: { relic: C.Relic; variant: C.Variant }[] = [];
  count: Record<C.MissionKind, number> = { ore: 0, smash: 0, tnt: 0, fuel: 0, rush: 0, relic: 0, depth: 0, bug: 0, runs: 0 };
  readonly core = C.LAYER_ENDS[5];
  st: RunStats; private rnd: () => number;
  private genY = 6; private lane = 5; private nextFuel = 26; private nextRelic: number; private nextBug = 70;

  constructor(st: RunStats, rnd: () => number = Math.random, guaranteeRelic = false) {
    this.st = st; this.rnd = rnd; this.fuel = st.tank;
    this.nextRelic = guaranteeRelic ? 32 : this.relicGap() * (0.35 + rnd() * 0.65);
    this.generate(30);
  }
  private relicGap() { return 210 / this.st.luck; }
  get depth() { return this.y; }
  worth(layer: number) { return C.ORE_VALUE[layer] * C.planetValue(this.st.planet) * this.st.value; }

  /* ---------------------------------------------------------- terrain */
  private add(k: Kind, x: number, y: number, r: number, vx = 0) {
    if (y > this.core - 7) return;
    x = Math.max(r + 0.1, Math.min(C.WORLD_W - r - 0.1, x));
    this.ents.push({ k, x, y, r, layer: layerAt(y), vx, seed: this.rnd(), pull: false, dead: false });
  }
  private generate(until: number) {
    const R = this.rnd, r = (a: number, b: number) => a + R() * (b - a);
    while (this.genY < until) {
      const y0 = this.genY, L = layerAt(y0), deep = Math.min(1, y0 / 420);
      const next = Math.max(1.6, Math.min(8.4, this.lane + r(-4.2, 4.2)));
      const kind = y0 < 14 ? 0 : Math.floor(R() * 7);
      let len = 14;
      const line = (x0: number, x1: number, y: number, n: number, k: Kind = 'ore', sway = 0) => {
        for (let i = 0; i < n; i++) { const t = i / (n - 1); this.add(k, x0 + (x1 - x0) * (t * t * (3 - 2 * t)) + Math.sin(t * TAU) * sway, y + i * 0.95, 0.34); }
      };
      const rock = (x: number, y: number, s = r(0.75, 1.15 + deep * 0.35)) => this.add('rock', x, y, s);
      if (kind === 0) {                                    // winding vein
        line(this.lane, next, y0, 13, 'ore', r(-1.3, 1.3));
        if (y0 > 14) { rock(next < 5 ? r(6.5, 9) : r(1, 3.5), y0 + r(3, 10)); this.add('rich', next, y0 + 12.8, 0.42); }
      } else if (kind === 1) {                             // safe lane or rich, guarded lane
        const side = R() < 0.5 ? 1 : -1, a = 5 - side * 2.9, b = 5 + side * 2.9;
        line(a, a, y0 + 1, 10); line(b, b, y0 + 1, 10, 'rich');
        rock(b + r(-0.4, 0.4), y0 + 4.2, 0.9); if (deep > 0.25) rock(b - side * 1.6, y0 + 8.4, 0.85);
      } else if (kind === 2) {                             // ring with a gem inside
        const cx = next, cy = y0 + 6; for (let i = 0; i < 11; i++) this.add('ore', cx + Math.cos(i / 11 * TAU) * 2.1, cy + Math.sin(i / 11 * TAU) * 2.1, 0.34);
        this.add('gem', cx, cy, 0.5); rock(cx < 5 ? 8.4 : 1.6, cy + r(-2, 2)); len = 12;
      } else if (kind === 3) {                             // boulder wall with a gap
        const gap = r(2, 8), y = y0 + 6; for (let x = 0.9; x < 9.6; x += 1.75) if (Math.abs(x - gap) > 1.65) rock(x, y + r(-0.4, 0.4), 0.88);
        line(this.lane, gap, y0, 7); line(gap, next, y0 + 7, 6, 'rich'); if (R() < 0.45) this.add('tnt', gap > 5 ? gap - 3 : gap + 3, y - 2.6, 0.55);
      } else if (kind === 4) {                             // TNT and a rubble field
        this.add('tnt', next, y0 + 5, 0.58);
        for (let i = 0; i < 9; i++) this.add(R() < 0.3 ? 'rich' : 'ore', next + r(-2.6, 2.6), y0 + 5 + r(-2.4, 2.6), 0.36);
        rock(next + r(1.6, 2.5), y0 + r(5, 7)); rock(next - r(1.6, 2.5), y0 + r(5, 7)); len = 12;
      } else if (kind === 5) {                             // vault
        const cx = R() < 0.5 ? 2.2 : 7.8, y = y0 + 6, s = cx < 5 ? 1 : -1;
        this.add('chest', cx, y, 0.62); rock(cx, y - 1.75, 0.95); rock(cx + s * 1.8, y - 0.6, 0.85); rock(cx + s * 1.4, y + 1.6, 0.8);
        line(this.lane, 5 + s * 1.9, y0, 12); len = 13;
      } else {                                             // slalom
        for (let i = 0; i < 4; i++) { const x = i % 2 ? 2.6 : 7.4; rock(x, y0 + 1.5 + i * 3.6, 1.05); this.add('ore', 10 - x, y0 + 1 + i * 3.6, 0.34); this.add('ore', 10 - x, y0 + 2 + i * 3.6, 0.34); this.add(i === 3 ? 'gem' : 'rich', 10 - x, y0 + 3 + i * 3.6, 0.42); }
        len = 16;
      }
      if (L >= 4 && R() < 0.75) this.add('lava', r(1.4, 8.6), y0 + r(1, len), r(0.8, 1.2));
      if (y0 >= this.nextFuel) { this.add('fuel', next + (R() < 0.5 ? -1 : 1) * r(1, 2.6), y0 + r(2, len - 2), 0.52); this.nextFuel = y0 + 28 + deep * 24; }
      if (y0 >= this.nextRelic) { this.add('relic', r(1.2, 8.8), y0 + r(2, len - 2), 0.6); this.nextRelic = y0 + this.relicGap() * r(0.6, 1.4); }
      if (y0 >= this.nextBug) { this.add('bug', r(2, 8), y0 + r(3, len), 0.5, (R() < 0.5 ? -1 : 1) * r(1.6, 2.8)); this.nextBug = y0 + r(90, 170); }
      this.lane = next; this.genY += len;
    }
  }

  /* ------------------------------------------------------------- play */
  refuel() { this.fuel = this.st.tank * C.REFUEL.fraction; this.over = ''; this.refuelled = true; }

  step(dt: number) {
    if (this.over) return;
    this.time += dt;
    const L = layerAt(this.y);
    if (L > this.layer) { this.layer = L; this.events.push({ t: 'layer', i: L }); }
    // steering
    const want = Math.max(-1.12, Math.min(1.12, Math.atan2(this.target - this.x, 1.35)));
    this.ang += (want - this.ang) * Math.min(1, dt * 11);
    // speed
    const hard = C.HARDNESS[L] * C.planetHardness(this.st.planet);
    let v = C.BASE_SPEED * Math.max(0.34, Math.min(1.7, (this.st.power / hard) ** 0.6));
    if (this.rush > 0) v = Math.max(v, C.BASE_SPEED) * 1.35;
    if (this.stun > 0) { this.stun -= dt; v *= 0.25; }
    this.speed += (v - this.speed) * Math.min(1, dt * 7);
    this.x = Math.max(0.7, Math.min(C.WORLD_W - 0.7, this.x + Math.sin(this.ang) * this.speed * dt));
    this.y += Math.cos(this.ang) * this.speed * dt;
    const last = this.path[this.path.length - 1];
    if (Math.hypot(this.x - last.x, this.y - last.y) > 0.22) { this.path.push({ x: this.x, y: this.y }); if (this.path.length > 170) this.path.shift(); }
    // timers
    if (this.rush > 0) { this.rush -= dt; if (this.rush <= 0) { this.rush = 0; this.meter = 0; this.events.push({ t: 'rushEnd' }); } }
    else this.fuel -= dt;
    if (this.comboT > 0 && (this.comboT -= dt) <= 0) this.combo = 0;
    this.generate(this.y + 34);
    this.collide(dt);
    if (this.ents.length > 60 && this.ents[0].y < this.y - 9) this.ents = this.ents.filter(e => !e.dead && e.y > this.y - 9);
    if (this.holes.length && this.holes[0].y < this.y - 14) this.holes.shift();
    if (this.y >= this.core - 4.6) { this.over = 'core'; this.coins += Math.round(this.worth(5) * 60); this.events.push({ t: 'core' }); }
    else if (this.fuel <= 0) { this.fuel = 0; this.over = 'empty'; this.events.push({ t: 'empty' }); }
  }

  private collide(dt: number) {
    const mag = this.st.magnet * (this.rush > 0 ? 2.2 : 1), hx = this.x + Math.sin(this.ang) * 0.35, hy = this.y + Math.cos(this.ang) * 0.35;
    for (const e of this.ents) {
      if (e.dead) continue;
      if (e.vx) { e.x += e.vx * dt; if (e.x < 0.8 || e.x > C.WORLD_W - 0.8) { e.vx *= -1; e.x = Math.max(0.8, Math.min(C.WORLD_W - 0.8, e.x)); } }
      const dy = e.y - hy; if (dy > 5 || dy < -6) continue;
      const d = Math.hypot(e.x - hx, dy), loot = e.k === 'ore' || e.k === 'rich' || e.k === 'gem';
      if (loot && !e.pull && d < mag + e.r) e.pull = true;
      if (e.pull) { const s = Math.min(1, dt * (15 + this.speed) / Math.max(0.3, d)); e.x += (hx - e.x) * s; e.y += (hy - e.y) * s; if (d < 0.75) this.take(e); continue; }
      if (d < C.DRILL_R + e.r) this.hit(e);
    }
  }
  private take(e: Ent, chain = true) {
    if (e.dead) return; e.dead = true;
    const w = this.worth(e.layer) * (e.k === 'gem' ? 9 : e.k === 'rich' ? 2.6 : 1);
    if (chain) { this.combo++; this.comboT = 1.1; this.bestCombo = Math.max(this.bestCombo, this.combo); }
    const n = Math.max(1, Math.round(w * (1 + Math.min(100, this.combo) / 100) * (this.rush > 0 ? 2 : 1)));
    this.coins += n; this.count.ore++;
    this.events.push({ t: 'pick', k: e.k, x: e.x, y: e.y, n, combo: this.combo, layer: e.layer });
    if (this.rush <= 0 && ++this.meter >= C.RUSH_PICKUPS) { this.rush = C.RUSH_SECONDS; this.count.rush++; this.events.push({ t: 'rush' }); }
  }
  private bonus(e: Ent, mult: number) {
    const n = Math.round(this.worth(e.layer) * mult * (this.rush > 0 ? 2 : 1)); this.coins += n;
    this.events.push({ t: 'pick', k: e.k, x: e.x, y: e.y, n, combo: this.combo, layer: e.layer });
  }
  private hit(e: Ent) {
    e.dead = true;
    switch (e.k) {
      case 'ore': case 'rich': case 'gem': e.dead = false; this.take(e); break;
      case 'fuel': this.fuel = Math.min(this.st.tank * 1.25, this.fuel + 1.6 + this.st.tank * 0.035); this.count.fuel++; this.events.push({ t: 'fuel', x: e.x, y: e.y, r: e.r }); break;
      case 'chest': this.bonus(e, 22); if (this.rnd() < 0.3) { const n = 1 + Math.floor(this.rnd() * 3); this.gems += n; this.events.push({ t: 'gems', x: e.x, y: e.y, n }); } break;
      case 'bug': this.bonus(e, 30); this.count.bug++; break;
      case 'relic': this.relic(e); break;
      case 'tnt': this.boom(e); break;
      case 'rock': {
        this.holes.push({ x: e.x, y: e.y, r: e.r * 0.95 });
        const easy = this.rush > 0 || this.st.power >= C.HARDNESS[e.layer] * C.planetHardness(this.st.planet) * 1.55;
        this.count.smash++;
        if (easy) { this.bonus(e, 3); this.events.push({ t: 'smash', x: e.x, y: e.y, r: e.r }); }
        else { this.fuel -= 0.7 + this.st.tank * 0.035; this.stun = 0.32; this.combo = 0; this.events.push({ t: 'crash', x: e.x, y: e.y, r: e.r }); }
        break;
      }
      case 'lava':
        this.holes.push({ x: e.x, y: e.y, r: e.r });
        if (this.rush <= 0) { this.fuel -= 0.9 + this.st.tank * 0.05; this.combo = 0; }
        this.events.push({ t: 'burn', x: e.x, y: e.y, r: e.r });
    }
  }
  private boom(e: Ent) {
    const R = 3.3; this.count.tnt++; this.holes.push({ x: e.x, y: e.y, r: 2.5 });
    this.events.push({ t: 'boom', x: e.x, y: e.y, r: R });
    for (const o of this.ents) {
      if (o.dead || Math.hypot(o.x - e.x, o.y - e.y) > R + o.r) continue;
      if (o.k === 'rock') { o.dead = true; this.count.smash++; this.holes.push({ x: o.x, y: o.y, r: o.r }); this.bonus(o, 3); }
      else if (o.k === 'ore' || o.k === 'rich' || o.k === 'gem') this.take(o);
      else if (o.k === 'tnt') this.hit(o);
    }
  }
  private relic(e: Ent) {
    // Rarer relics become more likely with Luck; variants are rolled separately.
    const pool = C.RELICS.filter(r => r.layer === e.layer), w = pool.map(r => C.RARITY[r.rarity].weight ** (1 / (0.75 + 0.25 * this.st.luck)));
    let roll = this.rnd() * w.reduce((a, b) => a + b, 0), i = 0; while (i < pool.length - 1 && (roll -= w[i]) > 0) i++;
    const v = this.rnd(), up = this.st.luck * (1 + this.st.planet * 0.5);
    const variant: C.Variant = v < C.VARIANTS[2].chance * up ? 2 : v < (C.VARIANTS[1].chance + C.VARIANTS[2].chance) * up ? 1 : 0;
    this.found.push({ relic: pool[i], variant }); this.count.relic++;
    this.events.push({ t: 'relic', x: e.x, y: e.y, relic: pool[i], variant });
  }
}
