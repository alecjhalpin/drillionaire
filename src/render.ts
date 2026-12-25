import * as C from './config.ts';
import { S, skin, fmt } from './state.ts';
import { Run, layerAt, type Ev } from './run.ts';
import { TAU, clearSprites, drawDrill, drawOre, drawRelic, drawThing, shift, soil, soilTile, sprite } from './sprites.ts';

interface P { k: 'dirt' | 'spark' | 'smoke' | 'ring' | 'text' | 'coin'; x: number; y: number; vx: number; vy: number; t: number; life: number; s: number; col: string; txt?: string; rot: number; relic?: HTMLCanvasElement }
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

export class Renderer {
  c: CanvasRenderingContext2D; w = 0; h = 0; u = 40; dpr = 1;
  cam = 0; private camD = 0; shake = 0; flash = 0; flashCol = '#fff'; time = 0; spin = 0; ps: P[] = [];
  coinTarget = { x: 60, y: 60 }; onCoin: () => void = () => {}; private vig: HTMLCanvasElement | null = null;
  cv: HTMLCanvasElement;
  constructor(cv: HTMLCanvasElement) { this.cv = cv; this.c = cv.getContext('2d', { alpha: false })!; this.resize(); }
  resize() {
    const b = this.cv.getBoundingClientRect(); this.dpr = Math.min(2.5, devicePixelRatio || 1); this.w = b.width; this.h = b.height;
    this.cv.width = Math.round(b.width * this.dpr); this.cv.height = Math.round(b.height * this.dpr); this.u = this.w / C.WORLD_W; clearSprites(); this.vig = null;
  }
  /** Where the surface sits on the home screen, as a fraction of the height. */
  homeLine = 0.45;
  camFor(run: Run | null) { return run ? run.y - (this.h * 0.3) / this.u : -(this.h * this.homeLine) / this.u; }
  snap(run: Run | null) { this.cam = this.camFor(run); }
  sy(y: number) { return (y - this.cam) * this.u; }

  private add(p: Partial<P> & Pick<P, 'k' | 'x' | 'y'>) { if (this.ps.length < 260) this.ps.push({ vx: 0, vy: 0, t: 0, life: 0.6, s: 0.2, col: '#fff', rot: Math.random() * TAU, ...p }); }
  text(x: number, y: number, txt: string, col = '#fff', s = 0.6, life = 0.9) { this.add({ k: 'text', x: Math.max(1.5, Math.min(8.5, x)), y, vy: -2.2, life, s, col, txt }); }
  private spray(x: number, y: number, n: number, col: string[], pow: number, k: P['k'] = 'dirt', s = 0.2) {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = pow * (0.3 + Math.random()); this.add({ k, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - pow * 0.3, life: 0.35 + Math.random() * 0.5, s: s * (0.5 + Math.random()), col: col[i % col.length] }); }
  }
  react(e: Ev, run: Run) {
    const so = soil(run.st.planet, run.layer);
    if (e.t === 'pick') {
      const big = e.k !== 'ore' && e.k !== 'rich';
      this.add({ k: 'coin', x: e.x, y: e.y, vx: (Math.random() - 0.5) * 5, vy: -3 - Math.random() * 2, life: 0.55, s: big ? 0.8 : 0.5 });
      this.spray(e.x, e.y, big ? 9 : 2, ['#fff6b8', '#ffd23b'], big ? 6 : 3, 'spark', big ? 0.24 : 0.14);
      if (big && e.n > 0) this.text(e.x, e.y - 0.6, '+' + fmt(e.n), '#ffe14a', e.k === 'gem' ? 0.62 : 0.8);
      if (e.combo > 0 && e.combo % 25 === 0 && !big) this.text(run.x, run.y + 2.4, `${e.combo} COMBO`, '#fff', 0.85, 1.1);
    } else if (e.t === 'smash') { this.shake = Math.max(this.shake, 0.25); this.spray(e.x, e.y, 14, ['#b5b0b8', '#75707d', '#5a5562'], 8, 'dirt', 0.34); }
    else if (e.t === 'crash') { this.shake = 0.6; this.flash = 0.35; this.flashCol = '#ff3a2a'; this.spray(e.x, e.y, 18, ['#b5b0b8', '#75707d', so.rim], 9, 'dirt', 0.4); this.text(e.x, e.y - 1, 'OUCH! -FUEL', '#ff7a6a', 0.62); }
    else if (e.t === 'boom') { this.shake = 0.9; this.flash = 0.6; this.flashCol = '#fff3c4'; this.add({ k: 'ring', x: e.x, y: e.y, life: 0.45, s: e.r, col: '#ffe08a' }); this.spray(e.x, e.y, 26, ['#ff7a1a', '#ffcf3a', '#fff1b0'], 13, 'spark', 0.45); this.spray(e.x, e.y, 14, [so.base, so.rim], 11, 'dirt', 0.4); this.text(e.x, e.y, 'BOOM!', '#ffef9a', 1.1); }
    else if (e.t === 'fuel') { this.text(e.x, e.y - 0.5, '+FUEL', '#8dff9a', 0.7); this.spray(e.x, e.y, 10, ['#8dff9a', '#eaffd8'], 6, 'spark'); }
    else if (e.t === 'burn') { this.shake = 0.4; this.flash = 0.3; this.flashCol = '#ff5a14'; this.spray(e.x, e.y, 16, ['#ff5a14', '#ffb31f'], 8, 'spark', 0.35); if (run.rush <= 0) this.text(e.x, e.y - 1, 'HOT! -FUEL', '#ffb37a', 0.62); }
    else if (e.t === 'gems') this.text(e.x, e.y - 1.4, `+${e.n} GEM${e.n > 1 ? 'S' : ''}`, '#ff9be0', 0.75, 1.3);
    else if (e.t === 'relic') { this.flash = 0.35; this.flashCol = C.RARITY[e.relic.rarity].color; this.add({ k: 'ring', x: e.x, y: e.y, life: 0.6, s: 3, col: C.RARITY[e.relic.rarity].color }); this.spray(e.x, e.y, 18, ['#fff', C.RARITY[e.relic.rarity].color], 8, 'spark', 0.3); }
    else if (e.t === 'rush') { this.flash = 0.6; this.flashCol = '#ffd52e'; this.shake = 0.3; }
    else if (e.t === 'core') { this.flash = 1.4; this.flashCol = '#fff'; this.shake = 1.6; for (let i = 0; i < 4; i++) this.add({ k: 'ring', x: 5, y: run.core, life: 0.8 + i * 0.25, s: 7 + i * 3, col: '#fff3b0' }); this.spray(5, run.core - 3, 60, ['#fff3b0', '#ffb31f', '#ff5a9a'], 18, 'spark', 0.6); }
  }

  frame(dt: number, run: Run | null, playing: boolean) {
    const { c, w, h, u } = this; this.time += dt; const spd = run && playing ? run.speed : 0; this.spin += dt * (2 + spd * 1.6);
    const want = this.camFor(run), was = this.cam; this.cam = playing ? want : this.cam + (want - this.cam) * Math.min(1, dt * (run ? 6 : 5)); this.camD = run ? this.cam - was : 0;
    this.shake = Math.max(0, this.shake - dt * 2.2); this.flash = Math.max(0, this.flash - dt * 1.8);
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const amp = reduce.matches ? 0 : this.shake * this.shake * u * 0.35; c.save(); c.translate((Math.random() - 0.5) * amp, (Math.random() - 0.5) * amp);
    const planet = run ? run.st.planet : S.planet, top = this.cam, bot = this.cam + h / u;
    this.ground(planet, top, bot); if (top < 1) this.surface(planet);
    if (run) { this.tunnel(run, planet); if (bot > run.core - 9) this.core(run); this.ents(run, top, bot); this.lamp(run); this.drill(run.x, run.y, run.ang, run, playing); }
    else this.drill(C.WORLD_W / 2, -1.05 + Math.sin(this.time * 2) * 0.03, 0, null, false);
    this.parts(dt, run);
    if (run && run.y > 60) this.vignette(Math.min(0.62, (run.y - 60) / 700 + 0.12));
    c.restore();
    if (run && run.rush > 0) { c.globalAlpha = 0.16 + Math.sin(this.time * 14) * 0.05; c.fillStyle = '#ffcf2e'; c.fillRect(0, 0, w, h); c.globalAlpha = 1; this.speedLines(); }
    if (this.flash > 0) { c.globalAlpha = Math.min(1, this.flash) * (reduce.matches ? 0.25 : 0.7); c.fillStyle = this.flashCol; c.fillRect(0, 0, w, h); c.globalAlpha = 1; }
  }

  private ground(planet: number, top: number, bot: number) {
    const { c, w, u } = this;
    for (let L = 0; L < 6; L++) {
      const a = L ? C.LAYER_ENDS[L - 1] : 0, b = L === 5 ? 1e6 : C.LAYER_ENDS[L]; if (b < top - 1 || a > bot + 1) continue;
      const y0 = Math.max(a, Math.floor(top / 10) * 10), t = soilTile(planet, L, u * Math.min(2, this.dpr)); c.save();
      if (L && a > top - 1) { // wavy seam between layers
        c.beginPath(); for (let x = 0; x <= 10; x += 0.5) c.lineTo(x * u, this.sy(a + Math.sin(x * 1.7 + a) * 0.32 + Math.sin(x * 0.9) * 0.24)); c.lineTo(w, this.sy(bot + 1)); c.lineTo(0, this.sy(bot + 1)); c.closePath();
        c.lineWidth = u * 0.5; c.strokeStyle = soil(planet, L).rim; c.stroke(); c.clip();
      }
      for (let y = Math.floor((y0 - (L ? 1 : 0)) / 10) * 10; y < Math.min(b + 1, bot); y += 10) if (y + 10 > a - 1) { const s = L === 0 && y < 0 ? 0 : 1; if (s) c.drawImage(t, 0, this.sy(y), w + 0.5, 10 * u + 1); }
      c.restore();
    }
  }
  private surface(planet: number) {
    const { c, w, u } = this, p = C.planetOf(planet), y0 = this.sy(0), t = this.time, s = soil(planet, 0), g = c.createLinearGradient(0, y0 - 14 * u, 0, y0); g.addColorStop(0, p.sky[0]); g.addColorStop(1, p.sky[1]); c.fillStyle = g; c.fillRect(-20, -20, w + 40, y0 + 20);
    const X = (x: number) => x * u, Y = (y: number) => y0 + y * u, night = planet % 8 === 1 || planet % 8 === 6;
    if (night) for (let i = 0; i < 40; i++) { c.fillStyle = '#fff'; c.globalAlpha = 0.4 + 0.5 * Math.sin(t * 1.5 + i) ** 2; c.fillRect((i * 73 % 100) / 100 * w, y0 - (3 + (i * 37 % 100) / 9) * u, 2, 2); } c.globalAlpha = 1;
    c.beginPath(); c.arc(X(8.1), Y(-8.7), u * 0.95, 0, TAU); c.fillStyle = night ? '#6fc3f0' : '#fff2b0'; c.fill(); c.beginPath(); c.arc(X(8.1), Y(-8.7), u * 1.35, 0, TAU); c.fillStyle = night ? '#6fc3f020' : '#fff2b050'; c.fill();
    if (!night) for (let i = 0; i < 3; i++) { const x = ((i * 4.6 + t * 0.12) % 14) - 2, y = -9.6 + i * 1.5; c.fillStyle = '#f4fdff'; for (const [a, b, r] of [[0, 0, 0.55], [0.6, -0.22, 0.65], [1.3, 0, 0.5]]) { c.beginPath(); c.arc(X(x + a), Y(y + b), r * u, 0, TAU); c.fill(); } c.fillRect(X(x), Y(y), 1.3 * u, 0.55 * u); }
    const hill = (amp: number, base: number, f: number, o: number, col: string) => { c.beginPath(); c.moveTo(-9, Y(0.2)); for (let x = -0.5; x <= 10.5; x += 0.5) c.lineTo(X(x), Y(-base - Math.sin(x * f + o) * amp - Math.sin(x * f * 2.3 + o) * amp * 0.35)); c.lineTo(w + 9, Y(0.2)); c.fillStyle = col; c.fill(); };
    const grass = planet % 8 === 0; hill(0.9, 2.7, 0.62, 1, shift(grass ? '#7fcf9d' : '#c98f6d', grass ? 0 : p.hue, grass ? 6 : 8, -14)); hill(0.6, 1.5, 0.8, 3.4, shift(grass ? '#4fb06a' : '#b5764f', grass ? 0 : p.hue, 0, -8));
    // derrick
    const line = '#2b1610'; c.lineJoin = c.lineCap = 'round';
    const beam = (a: number[], wd = 0.16, col = '#e8443a') => { for (const [lw, q] of [[wd + 0.13, line], [wd, col]] as const) { c.lineWidth = lw * u; c.strokeStyle = q; c.beginPath(); for (let i = 0; i < a.length; i += 2) c.lineTo(X(a[i]), Y(a[i + 1])); c.stroke(); } };
    beam([3.1, 0, 4.45, -5.2]); beam([6.9, 0, 5.55, -5.2]); beam([3.55, -1.7, 6.45, -1.7], 0.11, '#ffb81f'); beam([4, -3.45, 6, -3.45], 0.11, '#ffb81f'); beam([3.55, -1.7, 6, -3.45], 0.08, '#c9d1d6'); beam([6.45, -1.7, 4, -3.45], 0.08, '#c9d1d6'); beam([4.3, -5.2, 5.7, -5.2], 0.26, '#ffb81f'); beam([5, -5.1, 5, -2.3], 0.05, '#c9d1d6');
    c.beginPath(); c.arc(X(5), Y(-5.2), 0.3 * u, 0, TAU); c.fillStyle = '#c9d1d6'; c.fill(); c.lineWidth = 0.09 * u; c.strokeStyle = line; c.stroke(); beam([5, -5.5, 5, -6.5], 0.05, '#c9d1d6'); c.beginPath(); c.moveTo(X(5), Y(-6.5)); c.quadraticCurveTo(X(5.5), Y(-6.7 + Math.sin(t * 4) * 0.08), X(5.95), Y(-6.3)); c.lineTo(X(5), Y(-5.95)); c.closePath(); c.fillStyle = '#ffd23b'; c.fill(); c.lineWidth = 0.09 * u; c.strokeStyle = line; c.stroke();
    // crew huts appear as the crew is upgraded
    const huts = Math.min(4, Math.ceil(S.up.crew / 3)), spots = [1.4, 8.6, 0.35, 9.7];
    for (let i = 0; i < huts; i++) { const x = spots[i], b = i > 1 ? 0.75 : 1; c.lineWidth = 0.09 * u; c.strokeStyle = line; c.beginPath(); c.rect(X(x - 0.6 * b), Y(-0.95 * b), 1.2 * b * u, 0.98 * b * u); c.fillStyle = '#fff0cf'; c.fill(); c.stroke(); c.beginPath(); c.moveTo(X(x - 0.82 * b), Y(-0.9 * b)); c.lineTo(X(x), Y(-1.65 * b)); c.lineTo(X(x + 0.82 * b), Y(-0.9 * b)); c.closePath(); c.fillStyle = ['#3b9ad1', '#e8443a', '#4fb06a', '#ffb81f'][i]; c.fill(); c.stroke(); c.fillStyle = '#6b3a1e'; c.fillRect(X(x - 0.17 * b), Y(-0.55 * b), 0.34 * b * u, 0.56 * b * u); }
    // turf edge
    c.beginPath(); c.moveTo(-9, Y(-0.18)); c.lineTo(w + 9, Y(-0.18)); for (let x = 10.4; x >= -0.4; x -= 0.4) c.quadraticCurveTo(X(x + 0.2), Y(0.62), X(x), Y(0.26)); c.closePath(); c.fillStyle = grass ? '#6fd04a' : shift('#a8622f', p.hue, 14, planet % 8 === 1 ? -45 : 0); c.fill(); c.lineWidth = 0.09 * u; c.strokeStyle = line; c.beginPath(); c.moveTo(-9, Y(-0.18)); c.lineTo(w + 9, Y(-0.18)); c.stroke();
    c.beginPath(); c.ellipse(X(5), Y(-0.05), 1.05 * u, 0.24 * u, 0, 0, TAU); c.fillStyle = s.hole; c.fill(); c.stroke();
  }
  private tunnel(run: Run, planet: number) {
    const { c, u } = this, top = this.cam - 1, bot = this.cam + this.h / u + 1, R = C.DRILL_R, p = run.path;
    const grad = (key: 'rim' | 'hole' | 'hole2') => { const g = c.createLinearGradient(0, this.sy(top), 0, this.sy(bot)), a = layerAt(top), b = layerAt(bot); g.addColorStop(0, soil(planet, a)[key]); for (let L = a; L < b; L++) { const f = Math.max(0, Math.min(0.99, (C.LAYER_ENDS[L] - top) / (bot - top))); g.addColorStop(f, soil(planet, L)[key]); g.addColorStop(f + 0.01, soil(planet, L + 1)[key]); } return g; };
    const trace = (dx = 0, dy = 0) => { c.beginPath(); for (const q of p) c.lineTo((q.x + dx) * u, this.sy(q.y + dy)); c.lineTo((run.x + dx) * u, this.sy(run.y + dy)); };
    c.lineCap = c.lineJoin = 'round';
    const pass = (width: number, col: CanvasGradient, dx: number, dy: number, dotted = false) => {
      c.strokeStyle = c.fillStyle = col; c.lineWidth = width * u; if (dotted) { c.setLineDash([0.01, 0.62 * u]); c.lineDashOffset = -((p[0].y * u) % (0.62 * u)); } trace(dx, dy); c.stroke(); c.setLineDash([]);
      for (const o of run.holes) if (o.y > top - 3) { c.beginPath(); c.arc((o.x + dx) * u, this.sy(o.y + dy), (o.r + width / 2 - R) * u, 0, TAU); c.fill(); }
    };
    pass(R * 2 + 0.5, grad('rim'), 0, 0); pass(R * 2 + 0.14, grad('hole'), 0, 0); pass(R * 2 - 0.42, grad('hole2'), 0.12, 0.14);
  }
  private core(run: Run) {
    const { c, u, time } = this, y = this.sy(run.core + 2.5), r = 7 * u, g = c.createRadialGradient(5 * u, y, r * 0.15, 5 * u, y, r * 1.6), k = 1 + Math.sin(time * 5) * 0.03;
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#fff0a0'); g.addColorStop(0.58, '#ff9a2e'); g.addColorStop(0.64, '#ff4a7a'); g.addColorStop(1, '#ff4a7a00'); c.fillStyle = g; c.beginPath(); c.arc(5 * u, y, r * 1.6 * k, 0, TAU); c.fill();
  }
  private ents(run: Run, top: number, bot: number) {
    const { c, u, time } = this, D = this.dpr;
    for (const e of run.ents) {
      if (e.dead || e.y < top - 2 || e.y > bot + 2) continue; const x = e.x * u, y = this.sy(e.y); let sz = e.r * 2.5 * u, img: HTMLCanvasElement, rot = 0;
      if (e.k === 'ore' || e.k === 'rich' || e.k === 'gem') { const k = e.k, l = e.layer; sz = (e.k === 'ore' ? 0.98 : e.k === 'rich' ? 1.14 : 1.42) * u; img = sprite(k + l, sz * D, q => drawOre(q, k, l)); rot = e.pull ? time * 9 : (e.seed - 0.5) * 0.8; }
      else { const k = e.k, v = Math.floor(e.seed * 2); if (k !== 'rock' && k !== 'lava') sz = 1.62 * u; sz = Math.round(sz / 4) * 4; img = sprite(k + (k === 'rock' ? v : ''), sz * D, q => drawThing(q, k, v)); if (k === 'rock') rot = e.seed * 1.2 - 0.6; if (k === 'fuel' || k === 'chest') rot = Math.sin(time * 3 + e.seed * 9) * 0.1; if (k === 'bug') rot = e.vx > 0 ? 1.35 : -1.35; }
      if (e.k === 'relic' || e.k === 'chest' || e.k === 'bug' || e.k === 'gem' || e.k === 'fuel') { // glow so the good things read at speed
        const gl = sprite('glow' + e.k, 3.4 * u, q => { const g = q.createRadialGradient(0, 0, 4, 0, 0, 56), col = ({ relic: '#ffe169', chest: '#ffc931', bug: '#ffd83b', gem: '#ffffff', fuel: '#ff9a7a' } as Record<string, string>)[e.k]; g.addColorStop(0, col + 'aa'); g.addColorStop(1, col + '00'); q.fillStyle = g; q.fillRect(-58, -58, 116, 116); }), s = (e.k === 'relic' ? 3.4 : 2.5) * u * (1 + Math.sin(time * 5 + e.seed * 9) * 0.08); c.drawImage(gl, x - s / 2, y - s / 2, s, s);
      }
      if (rot) { c.save(); c.translate(x, y); c.rotate(rot); c.drawImage(img, -sz / 2, -sz / 2, sz, sz); c.restore(); } else c.drawImage(img, x - sz / 2, y - sz / 2, sz, sz);
    }
  }
  private lamp(run: Run) {
    const { c, u } = this, L = 6 * u, s = sprite('lamp', 256, q => { const g = q.createRadialGradient(0, -50, 4, 0, -50, 104); g.addColorStop(0, '#fff6cf88'); g.addColorStop(1, '#fff6cf00'); q.fillStyle = g; q.beginPath(); q.moveTo(-9, -50); q.lineTo(-44, 54); q.lineTo(44, 54); q.lineTo(9, -50); q.fill(); });
    c.save(); c.translate(run.x * u, this.sy(run.y)); c.rotate(-run.ang); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.5; c.drawImage(s, -L / 2, 0.4 * u, L, L); c.restore();
  }
  private drill(x: number, y: number, ang: number, run: Run | null, playing: boolean) {
    const { c, u, time } = this; if (run && playing && Math.random() < 0.75) {
      const s = soil(run.st.planet, run.layer), a = Math.random() < 0.5 ? -1 : 1; this.add({ k: 'dirt', x: x + Math.sin(ang) * 0.9 + a * 0.4, y: y + Math.cos(ang) * 0.9, vx: a * (1.5 + Math.random() * 3), vy: -2 - Math.random() * 4, life: 0.45, s: 0.12 + Math.random() * 0.16, col: Math.random() < 0.5 ? s.hi : s.rim });
      if (Math.random() < 0.25) this.add({ k: 'smoke', x: x - Math.sin(ang) * 1.3 + 0.2, y: y - Math.cos(ang) * 1.3, vy: -1, life: 0.7, s: 0.3, col: run.rush > 0 ? '#ffd23b' : '#ffffff' });
    }
    c.save(); c.translate(x * u, this.sy(y)); c.rotate(-ang); const j = playing ? Math.sin(time * 70) * 0.018 : 0, k = (u * C.DRILL_R) / 31; c.translate(j * u, 0); c.scale(k, k);
    if (run && run.rush > 0) { const r = 100 + Math.sin(time * 20) * 8, g = c.createRadialGradient(0, 0, 10, 0, 0, r); g.addColorStop(0, '#fff3a0cc'); g.addColorStop(1, '#ffc40000'); c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2); }
    drawDrill(c, skin(), this.spin, time % 3.4 < 0.12 || !!(run && run.stun > 0), run && run.rush > 0 ? 0.9 : 0); c.restore();
  }
  private parts(dt: number, run: Run | null) {
    const { c, u } = this; let n = 0;
    for (const p of this.ps) {
      p.t += dt; if (p.t >= p.life) { if (p.k === 'coin') this.onCoin(); continue; } this.ps[n++] = p; const f = p.t / p.life;
      if (p.k === 'coin') { // arcs up to the counter in the HUD
        p.x += p.vx * dt * (1 - f); p.y += p.vy * dt * (1 - f); const sx = p.x * u, sy = this.sy(p.y), e = f * f, x = sx + (this.coinTarget.x - sx) * e, y = sy + (this.coinTarget.y - sy) * e, s = p.s * u * (1 - f * 0.35); c.drawImage(sprite('coin', u * this.dpr, q => drawThing(q, 'coin')), x - s / 2, y - s / 2, s, s); continue;
      }
      p.x += p.vx * dt; p.y += p.vy * dt; if (p.k === 'dirt') p.vy += 16 * dt; if (p.k === 'text') p.y += this.camD * 0.86; const x = p.x * u, y = this.sy(p.y);
      if (p.k === 'dirt') { c.save(); c.translate(x, y); c.rotate(p.rot + p.t * 9); c.fillStyle = p.col; const s = p.s * u * (1 - f * 0.5); c.fillRect(-s / 2, -s / 2, s, s); c.restore(); }
      else if (p.k === 'spark') { c.globalAlpha = 1 - f; c.fillStyle = p.col; c.beginPath(); c.arc(x, y, p.s * u * (1 - f * 0.7), 0, TAU); c.fill(); }
      else if (p.k === 'smoke') { c.globalAlpha = 0.3 * (1 - f); c.fillStyle = p.col; c.beginPath(); c.arc(x, y, p.s * u * (0.6 + f * 1.4), 0, TAU); c.fill(); }
      else if (p.k === 'ring') { c.globalAlpha = 1 - f; c.lineWidth = (1 - f) * u * 0.9; c.strokeStyle = p.col; c.beginPath(); c.arc(x, y, p.s * u * Math.sqrt(f), 0, TAU); c.stroke(); }
      else { const s = p.s * u * (f < 0.15 ? 0.5 + f / 0.15 * 0.6 : 1.1 - Math.min(0.1, f * 0.2)); c.globalAlpha = f > 0.7 ? (1 - f) / 0.3 : 1; c.font = `${Math.round(s)}px "Lilita One",sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = s * 0.26; c.strokeStyle = '#2b1610'; c.strokeText(p.txt!, x, y); c.fillStyle = p.col; c.fillText(p.txt!, x, y); }
      c.globalAlpha = 1;
    }
    this.ps.length = n; void run;
  }
  private speedLines() { const { c, w, h, u, time } = this; c.strokeStyle = '#fff6b0'; c.globalAlpha = 0.4; c.lineWidth = u * 0.07; for (let i = 0; i < 12; i++) { const x = ((i * 0.618 + 0.1) % 1) * w, y = h - ((time * 2.4 + i * 0.37) % 1) * h * 1.3; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + h * 0.16); c.stroke(); } c.globalAlpha = 1; }
  private vignette(a: number) {
    if (!this.vig) { this.vig = document.createElement('canvas'); this.vig.width = 90; this.vig.height = 180; const q = this.vig.getContext('2d')!; q.scale(1, 2); const g = q.createRadialGradient(45, 32, 12, 45, 38, 78); g.addColorStop(0, '#0a040800'); g.addColorStop(1, '#0a0408'); q.fillStyle = g; q.fillRect(0, 0, 90, 90); }
    this.c.globalAlpha = a; this.c.drawImage(this.vig, -10, -10, this.w + 20, this.h + 20); this.c.globalAlpha = 1;
  }
}
/** Small art for menus. */
export function art(px: number, fn: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas'), d = Math.min(3, devicePixelRatio || 1); cv.width = cv.height = px * d; cv.style.width = cv.style.height = px + 'px'; const c = cv.getContext('2d')!; c.translate(px * d / 2, px * d / 2); c.scale(px * d / 116, px * d / 116); fn(c); return cv;
}
export const relicArt = (id: string, v: number, px: number) => art(px, c => drawRelic(c, id, v));
export const thingArt = (k: string, px: number) => art(px, c => drawThing(c, k));
export const drillArt = (d: C.DrillSkin, px: number) => art(px, c => { c.translate(0, 7); c.scale(0.68, 0.68); drawDrill(c, d, 1.3); });
