// All game art is drawn here in code. Everything works in a box from -50 to 50.
import * as C from './config.ts';

type X = CanvasRenderingContext2D;
export const TAU = Math.PI * 2;

/* ------------------------------------------------------------- colour */
function hsl(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2;
  if (!d) return [0, 0, l * 100];
  const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, (d / (1 - Math.abs(2 * l - 1))) * 100, l * 100];
}
export function shift(hex: string, hue = 0, light = 0, sat = 0) {
  const [h, s, l] = hsl(hex);
  return `hsl(${(h + hue + 360) % 360} ${Math.max(0, Math.min(100, s + sat))}% ${Math.max(0, Math.min(100, l + light))}%)`;
}
export interface Soil { base: string; lo: string; hi: string; rim: string; hole: string; hole2: string; motif: number }
const SOILS: [string, string][] = [['#a8622f', '#452311'], ['#cf5a34', '#561c17'], ['#5fb4d4', '#174766'], ['#6a55c9', '#231a5e'], ['#8a2b2b', '#2b0a10'], ['#1e5a5e', '#06191f']];
export const soil = (planet: number, layer: number): Soil => {
  const hue = C.planetOf(planet).hue, [b, h] = SOILS[layer], sat = planet % 8 === 1 ? -45 : 0;
  return { base: shift(b, hue, 0, sat), lo: shift(b, hue, -7, sat), hi: shift(b, hue, 7, sat), rim: shift(b, hue, -16, sat), hole: shift(h, hue, 0, sat), hole2: shift(h, hue, 5, sat), motif: layer };
};

/* ------------------------------------------------------------ helpers */
const poly = (c: X, p: number[]) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); };
const disc = (c: X, x: number, y: number, r: number, ry = r) => { c.beginPath(); c.ellipse(x, y, r, ry, 0, 0, TAU); };
const box = (c: X, x: number, y: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
const ink = (c: X, fill: string | CanvasGradient, line = '#2b1610', w = 5) => { c.fillStyle = fill; c.fill(); if (w) { c.lineWidth = w; c.strokeStyle = line; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); } };
const path = (c: X, d: string) => new Path2D(d);
const draw = (c: X, d: string, fill: string | null, line: string | null = '#2b1610', w = 5) => { const p = path(c, d); if (fill) { c.fillStyle = fill; c.fill(p); } if (line) { c.lineWidth = w; c.strokeStyle = line; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(p); } };

const cache = new Map<string, HTMLCanvasElement>();
export function sprite(key: string, px: number, fn: (c: X) => void): HTMLCanvasElement {
  const size = Math.max(8, Math.ceil(px)), k = key + '@' + size; let s = cache.get(k);
  if (!s) {
    s = document.createElement('canvas'); s.width = s.height = size;
    const c = s.getContext('2d')!; c.translate(size / 2, size / 2); c.scale(size / 116, size / 116); fn(c); cache.set(k, s);
  }
  return s;
}
export const clearSprites = () => cache.clear();

/* ---------------------------------------------------------------- ore */
type Gem = 'nugget' | 'cut' | 'shard' | 'orb';
const ORES: Record<'ore' | 'rich' | 'gem', [Gem, string][]> = {
  ore:  [['nugget', '#ef8a3f'], ['nugget', '#e3e9ec'], ['shard', '#b8f1ff'], ['shard', '#c98bff'], ['orb', '#ff8b2e'], ['shard', '#5cf0cf']],
  rich: [['nugget', '#ffd02e'], ['nugget', '#ffd02e'], ['cut', '#4a86ff'], ['cut', '#ff62c0'], ['nugget', '#ffd83b'], ['orb', '#ffe45c']],
  gem:  [['cut', '#ff3f5f'], ['cut', '#ffa51f'], ['cut', '#eafcff'], ['cut', '#35e08c'], ['cut', '#ff365a'], ['cut', '#ff55da']],
};
export function drawOre(c: X, kind: 'ore' | 'rich' | 'gem', layer: number) {
  const [shape, col] = ORES[kind][layer], hi = shift(col, 0, 16), lo = shift(col, -8, -16), out = shift(col, -12, -46);
  if (shape === 'nugget') {
    poly(c, [-38, 4, -30, -24, -4, -38, 24, -30, 40, -6, 32, 24, 6, 36, -24, 30]); ink(c, col, out, 7);
    poly(c, [-38, 4, -8, 6, 6, 36, -24, 30]); c.fillStyle = lo; c.fill(); poly(c, [-8, 6, 32, 24, 6, 36]); c.fillStyle = shift(col, -4, -9); c.fill();
    poly(c, [-28, -22, -5, -34, 6, -16, -14, -6]); c.fillStyle = hi; c.fill(); disc(c, -11, -21, 6, 4); c.fillStyle = '#fffd'; c.fill();
  } else if (shape === 'cut') {
    poly(c, [-24, -34, 24, -34, 44, -8, 0, 42, -44, -8]); ink(c, col, out, 7);
    poly(c, [-44, -8, -16, -8, 0, 42]); c.fillStyle = shift(col, 0, -8); c.fill(); poly(c, [16, -8, 44, -8, 0, 42]); c.fillStyle = lo; c.fill();
    poly(c, [-24, -34, -16, -8, -44, -8]); c.fillStyle = hi; c.fill(); poly(c, [-24, -34, 24, -34, 16, -8, -16, -8]); c.fillStyle = shift(col, 0, 9); c.fill();
    poly(c, [-20, -31, -4, -31, -12, -12, -30, -12]); c.fillStyle = '#ffffffc0'; c.fill();
  } else if (shape === 'shard') {
    poly(c, [-38, 30, -30, -6, -20, -14, -8, 0, -10, 34]); ink(c, lo, out, 7); poly(c, [12, 34, 10, 2, 24, -10, 34, 4, 36, 30]); ink(c, shift(col, 0, -7), out, 7);
    poly(c, [-16, 36, -18, -22, 0, -44, 18, -20, 16, 36]); ink(c, col, out, 7); poly(c, [-14, 33, -15, -21, 0, -40, 0, 33]); c.fillStyle = hi; c.fill(); poly(c, [-10, -16, -4, -24, -4, 10, -10, 14]); c.fillStyle = '#ffffffb0'; c.fill();
  } else {
    disc(c, 0, 0, 36); const g = c.createRadialGradient(-10, -12, 4, 0, 0, 38); g.addColorStop(0, hi); g.addColorStop(0.6, col); g.addColorStop(1, lo); ink(c, g, out, 7); disc(c, -13, -15, 9, 6); c.fillStyle = '#fffd'; c.fill();
  }
}
export function drawThing(c: X, k: string, v = 0) {
  if (k === 'rock') {
    const p = [[-42, 8, -38, -20, -16, -40, 14, -42, 38, -22, 44, 8, 28, 36, -4, 42, -32, 32], [-44, -4, -26, -36, 6, -44, 34, -30, 44, 2, 34, 30, 8, 42, -22, 38, -40, 22]][v % 2];
    poly(c, p); ink(c, '#8d8792', '#2a2430', 6); poly(c, [p[0], p[1], p[2], p[3], p[4], p[5], -4, -10, -14, 12]); c.fillStyle = '#b5b0b8'; c.fill();
    poly(c, [-14, 12, -4, -10, p[8], p[9], p[10], p[11], p[12], p[13], p[14], p[15]]); c.fillStyle = '#75707d'; c.fill();
    draw(c, 'M10 -28 L16 -14 L8 -4 M20 12 L12 22', null, '#4c4754', 4); disc(c, -20, -20, 6, 4); c.fillStyle = '#ddd9dd'; c.fill();
  } else if (k === 'fuel') {
    box(c, -27, -28, 54, 64, 9); ink(c, '#e8372c', '#4d0c0c', 6); box(c, -27, -28, 18, 64, 9); c.fillStyle = '#ff6a55'; c.fill();
    draw(c, 'M-14 -30 V-42 H10 V-30', null, '#4d0c0c', 7); box(c, 12, -44, 13, 15, 3); ink(c, '#ffcf3a', '#4d0c0c', 5);
    draw(c, 'M1 -14 C14 0 16 8 16 13 A15 15 0 0 1 -14 13 C-14 8 -12 0 1 -14Z', '#fff3d6', null); draw(c, 'M1 4 C7 11 7 14 7 16 A6 6 0 0 1 -5 16 C-5 14 -5 11 1 4Z', '#ff9d2a', null);
  } else if (k === 'tnt') {
    for (const x of [-24, 0, 24]) { box(c, x - 12, -24, 24, 60, 6); ink(c, '#f0402f', '#4d0c0c', 5); box(c, x - 9, -20, 6, 52, 3); c.fillStyle = '#ff8570'; c.fill(); }
    box(c, -40, -4, 80, 24, 4); ink(c, '#fff0cf', '#4d0c0c', 5); c.fillStyle = '#4d0c0c'; c.font = '900 22px "Lilita One",sans-serif'; c.textAlign = 'center'; c.fillText('TNT', 0, 16);
    draw(c, 'M0 -26 C0 -40 14 -34 16 -44', null, '#e9d3a4', 5); disc(c, 17, -46, 7); c.fillStyle = '#ffdf4a'; c.fill(); disc(c, 17, -46, 3); c.fillStyle = '#fff'; c.fill();
  } else if (k === 'chest') {
    box(c, -42, -10, 84, 46, 7); ink(c, '#a2561f', '#3a1809', 6); draw(c, 'M-42 -8 C-42 -46 42 -46 42 -8Z', '#c97028', '#3a1809', 6);
    for (const x of [-28, 18]) { c.fillStyle = '#ffc931'; c.fillRect(x, -32, 10, 66); } c.fillStyle = '#3a1809'; c.fillRect(-42, -12, 84, 6);
    box(c, -12, -18, 24, 26, 5); ink(c, '#ffd94e', '#3a1809', 5); disc(c, 0, -7, 4); c.fillStyle = '#3a1809'; c.fill(); c.fillRect(-2, -6, 4, 9);
  } else if (k === 'bug') {
    for (const s of [-1, 1]) for (const a of [-14, 4, 20]) draw(c, `M${s * 18} ${a} L${s * 38} ${a - 6} L${s * 44} ${a + 8}`, null, '#5a3500', 5);
    draw(c, 'M-10 -28 C-16 -44 -26 -44 -28 -38 M10 -28 C16 -44 26 -44 28 -38', null, '#5a3500', 5); disc(c, 0, -24, 16, 13); ink(c, '#c9860c', '#5a3500', 5);
    disc(c, 0, 8, 28, 32); ink(c, '#ffc91f', '#5a3500', 6); draw(c, 'M0 -22 V38', null, '#b37400', 4); disc(c, -12, -4, 7, 12); c.fillStyle = '#fff3a8'; c.fill();
    disc(c, -6, -26, 4); c.fillStyle = '#fff'; c.fill(); disc(c, 7, -26, 4); c.fill();
  } else if (k === 'relic') {
    draw(c, 'M-34 -14 L0 -34 L34 -14 V22 L0 42 L-34 22Z', '#7d5a3a', '#2b1610', 6); draw(c, 'M-34 -14 L0 4 L34 -14 L0 -34Z', '#a88056', '#2b1610', 5); draw(c, 'M0 4 V42', null, '#2b1610', 5);
    c.fillStyle = '#ffe169'; c.font = '900 34px "Lilita One",sans-serif'; c.textAlign = 'center'; c.save(); c.transform(1, -0.55, 0, 1, 17, 34); c.fillText('?', 0, 0); c.restore(); c.save(); c.transform(1, 0.55, 0, 1, -17, 34); c.fillText('?', 0, 0); c.restore();
  } else if (k === 'lava') {
    disc(c, 0, 0, 50); let g = c.createRadialGradient(0, 0, 20, 0, 0, 56); g.addColorStop(0, '#ff7a1a'); g.addColorStop(1, '#ff3a0000'); c.fillStyle = g; c.fillRect(-58, -58, 116, 116);
    draw(c, 'M-34 6 C-42 -22 -12 -40 10 -34 C34 -34 44 -6 34 14 C28 40 -2 40 -16 32 C-30 30 -34 18 -34 6Z', '#ff5a12', '#6b1204', 6); draw(c, 'M-20 4 C-24 -14 -4 -24 8 -20 C22 -18 26 0 18 10 C10 24 -16 22 -20 4Z', '#ffb31f', null); disc(c, -4, -4, 9, 7); c.fillStyle = '#fff2a8'; c.fill();
  } else if (k === 'coin') {
    disc(c, 0, 0, 42); ink(c, '#ffc21f', '#7a4300', 7); disc(c, 0, 0, 29); c.lineWidth = 5; c.strokeStyle = '#e8960a'; c.stroke(); poly(c, [-14, -14, 14, -14, 0, 20]); c.fillStyle = '#fff1a6'; c.fill(); disc(c, -17, -21, 8, 5); c.fillStyle = '#fffc'; c.fill();
  }
}

/* ------------------------------------------------------------- relics */
const O = '#2b1610';
const RELIC: Record<string, (c: X) => void> = {
  boot: c => { draw(c, 'M-20 -40 H10 V4 C22 8 38 12 38 26 V32 H-20Z', '#8a5530'); draw(c, 'M-24 32 H40 V41 H-24Z', '#4a2a17'); draw(c, 'M-22 -42 H12 V-28 H-22Z', '#b87a47'); draw(c, 'M10 -16 L-4 -12 M10 -4 L-4 -2 M14 6 L4 12', null, '#f3dcae', 4); draw(c, 'M26 22 L34 16', null, O, 4); },
  shoe: c => { draw(c, 'M-18 38 C-50 12 -42 -40 0 -40 C42 -40 50 12 18 38 L8 28 C28 6 22 -20 0 -20 C-22 -20 -28 6 -8 28Z', '#c3ccd3'); for (const [x, y] of [[-29, -8], [-20, -26], [29, -8], [20, -26], [-24, 12], [24, 12]]) { disc(c, x, y, 3.4); c.fillStyle = O; c.fill(); } },
  gnome: c => { draw(c, 'M-22 40 C-28 10 28 10 22 40Z', '#3b78c9'); draw(c, 'M-22 -4 C-22 30 0 34 0 34 C0 34 22 30 22 -4Z', '#fdf6ea'); disc(c, 0, -6, 16, 13); ink(c, '#f6b98d', O, 4); draw(c, 'M-22 -12 C-14 -30 0 -48 6 -46 C10 -36 18 -24 22 -12 C8 -18 -8 -18 -22 -12Z', '#e23a34'); disc(c, 0, -2, 5); c.fillStyle = '#ef8a6c'; c.fill(); disc(c, -7, -8, 2.6); c.fillStyle = O; c.fill(); disc(c, 7, -8, 2.6); c.fill(); },
  crown: c => { draw(c, 'M-40 28 L-44 -20 L-20 0 L0 -34 L20 0 L44 -20 L40 28Z', '#ffc92e'); draw(c, 'M-40 16 H40 V34 H-40Z', '#f0a413'); for (const [x, q] of [[-24, '#e2315a'], [0, '#3f8cf0'], [24, '#2fbf6a']] as const) { disc(c, x, 25, 6); ink(c, q, O, 3); } for (const [x, y] of [[-44, -22], [0, -37], [44, -22]]) { disc(c, x, y, 5.5); ink(c, '#fff1b0', O, 3); } },
  pot: c => { draw(c, 'M-18 -38 H18 L14 -26 C44 -14 40 30 18 40 H-18 C-40 30 -44 -14 -14 -26Z', '#cf7440'); draw(c, 'M-33 -4 L-22 6 L-11 -4 L0 6 L11 -4 L22 6 L33 -4', null, '#fbe3bd', 5); draw(c, 'M-31 18 H31', null, '#7c3516', 5); draw(c, 'M20 -20 L10 -6 L18 2', null, O, 3.5); },
  arrow: c => { draw(c, 'M0 -44 L28 14 L12 12 L10 38 H-10 L-12 12 L-28 14Z', '#7f8f98'); draw(c, 'M0 -40 L0 34 L-9 34 L-11 10 L-24 12Z', '#a9b7be', null); draw(c, 'M6 -18 L14 -6 M4 2 L14 6 M-6 -14 L-14 -2', null, '#4c5a62', 3.5); },
  mask: c => { draw(c, 'M-32 -34 C-12 -44 12 -44 32 -34 C38 4 22 36 0 44 C-22 36 -38 4 -32 -34Z', '#c98d3c'); draw(c, 'M-32 -34 C-12 -44 0 -42 0 -42 V44 C-22 36 -38 4 -32 -34Z', '#e0ab58', null); draw(c, 'M-24 -10 C-18 -20 -8 -16 -6 -8 C-14 -2 -20 -4 -24 -10Z M24 -10 C18 -20 8 -16 6 -8 C14 -2 20 -4 24 -10Z', O, null); draw(c, 'M-14 20 C-6 28 6 28 14 20 M0 -8 L-5 8 H5', null, O, 4.5); draw(c, 'M-24 -26 H24', null, '#3aa58d', 6); },
  idol: c => { for (let i = 0; i < 12; i++) { c.save(); c.rotate(i / 12 * TAU); draw(c, 'M-7 -28 L0 -47 L7 -28Z', '#ff9d1f', O, 4); c.restore(); } disc(c, 0, 0, 29); ink(c, '#ffd33d', O, 5); draw(c, 'M-15 -6 C-11 -13 -6 -11 -4 -5 M15 -6 C11 -13 6 -11 4 -5', null, O, 4.5); draw(c, 'M-13 8 C-6 19 6 19 13 8Z', '#e2413a', O, 4); },
  fish: c => { box(c, -42, -36, 84, 72, 12); ink(c, '#a9e6fa', '#1d5877', 5); draw(c, 'M-24 0 C-12 -20 14 -18 22 0 C14 18 -12 20 -24 0Z', '#ff8f4a', '#1d5877', 4); draw(c, 'M20 0 L36 -13 V13Z', '#ff8f4a', '#1d5877', 4); disc(c, -11, -3, 4); c.fillStyle = '#1d5877'; c.fill(); draw(c, 'M-36 -26 L-20 -30 M-36 -14 L-30 -20 M22 28 L34 20', null, '#fff', 5); },
  ammonite: c => { disc(c, 0, 0, 41); ink(c, '#d9b48a', O, 5); c.beginPath(); for (let a = 0; a < TAU * 2.6; a += 0.15) { const r = 38 - a * 2.25; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.lineWidth = 5; c.strokeStyle = '#7a4b2a'; c.stroke(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; draw(c, `M${Math.cos(a) * 38} ${Math.sin(a) * 38} L${Math.cos(a + 0.12) * 28} ${Math.sin(a + 0.12) * 28}`, null, '#a87449', 4); } },
  tusk: c => { draw(c, 'M-30 36 C-44 -14 -8 -46 38 -40 C8 -30 -8 -4 -8 32Z', '#fff2d8'); draw(c, 'M-33 36 H-6 V24 H-34Z', '#b5793e'); draw(c, 'M-24 14 C-26 -8 -8 -26 8 -32', null, '#e2c79c', 5); },
  sabre: c => { draw(c, 'M-34 -14 C-34 -42 34 -42 34 -14 C34 4 22 8 20 18 H-20 C-22 8 -34 4 -34 -14Z', '#f4e6cc'); disc(c, -14, -12, 9, 8); c.fillStyle = O; c.fill(); disc(c, 14, -12, 9, 8); c.fill(); poly(c, [-4, 4, 4, 4, 0, -4]); c.fill(); draw(c, 'M-20 14 C-22 30 -16 40 -12 44 C-8 34 -8 24 -8 14Z', '#fff', O, 4); draw(c, 'M20 14 C22 30 16 40 12 44 C8 34 8 24 8 14Z', '#fff', O, 4); },
  geode: c => { disc(c, 0, 2, 41, 37); ink(c, '#8d7a86', O, 5); disc(c, 0, 2, 29, 25); ink(c, '#8b3fd1', '#4d1c80', 4); for (let i = 0; i < 9; i++) { c.save(); c.translate(0, 2); c.rotate(i / 9 * TAU); poly(c, [-7, -24, 0, -9, 7, -24]); c.fillStyle = i % 2 ? '#d9a3ff' : '#f1d9ff'; c.fill(); c.restore(); } },
  key: c => { c.save(); c.rotate(0.6); disc(c, 0, -24, 18); ink(c, '#6fe3f2', '#0f4d63', 5); disc(c, 0, -24, 7); ink(c, '#173b4a', '#0f4d63', 4); draw(c, 'M-5 -6 H5 V42 H-5Z M5 22 H18 V30 H5 M5 34 H14 V42 H5', '#a9f4ff', '#0f4d63', 5); c.restore(); },
  prism: c => { poly(c, [0, -42, 42, 32, -42, 32]); ink(c, '#c9d8ff', '#26306e', 5); poly(c, [0, -38, 0, 29, -37, 29]); c.fillStyle = '#eef3ff'; c.fill(); draw(c, 'M-22 8 C-10 -8 10 -8 22 8 C10 22 -10 22 -22 8Z', '#fff', '#26306e', 4); disc(c, 0, 8, 8); ink(c, '#ff4f8f', '#26306e', 3); disc(c, 0, 8, 3); c.fillStyle = '#26306e'; c.fill(); },
  heart: c => { draw(c, 'M0 42 L-42 0 L-38 -28 L-18 -38 L0 -22 L18 -38 L38 -28 L42 0Z', '#ff4f86', '#6b0f38', 5); poly(c, [0, 38, -38, 0, -16, -4]); c.fillStyle = '#d92a68'; c.fill(); poly(c, [-16, -4, 0, -20, 16, -4, 0, 38]); c.fillStyle = '#ff7ea6'; c.fill(); poly(c, [-34, -26, -18, -34, -4, -20, -18, -8, -36, -4]); c.fillStyle = '#ffb3cb'; c.fill(); },
  dino: c => { draw(c, 'M-42 -8 C-38 -38 4 -44 20 -26 L44 -8 V6 H8 L-2 14 H-30Z', '#f3e3c2'); draw(c, 'M-28 18 H2 L12 14 H40 V26 C20 36 -20 38 -28 18Z', '#e2cc9f'); disc(c, -8, -18, 9); c.fillStyle = O; c.fill(); disc(c, 30, -10, 3); c.fill(); for (let x = 10; x < 42; x += 8) { poly(c, [x, 6, x + 7, 6, x + 3.5, 14]); ink(c, '#fff', O, 2.5); } },
  blade: c => { c.save(); c.rotate(0.7); draw(c, 'M0 -48 L11 -30 L9 14 H-9 L-11 -30Z', '#33283f', '#120a18', 5); draw(c, 'M0 -44 V12 H-7 L-8 -30Z', '#7a5f96', null); draw(c, 'M-20 14 H20 V22 H-20Z', '#ffb52b', O, 4); draw(c, 'M-6 22 H6 V44 H-6Z', '#a33a22', O, 4); c.restore(); },
  egg: c => { draw(c, 'M0 -44 C24 -40 36 -4 34 12 C32 32 16 42 0 42 C-16 42 -32 32 -34 12 C-36 -4 -24 -40 0 -44Z', '#e23d1c', '#54100a', 5); draw(c, 'M-10 34 C-26 20 -20 4 -12 -4 C-10 6 -4 4 -4 -6 C-4 -18 4 -22 6 -26 C8 -12 24 0 20 18 C18 28 10 36 -10 34Z', '#ffb020', null); draw(c, 'M-2 30 C-10 20 -2 14 2 4 C6 14 14 18 8 28Z', '#fff0a0', null); disc(c, -15, -20, 5, 8); c.fillStyle = '#ff9a7a'; c.fill(); },
  feather: c => { c.save(); c.rotate(0.45); draw(c, 'M0 -48 C24 -30 24 4 4 28 L0 46 L-4 28 C-24 4 -24 -30 0 -48Z', '#ff6a1f', '#6b1607', 5); draw(c, 'M0 -40 C14 -24 14 0 0 20 C-14 0 -14 -24 0 -40Z', '#ffc42e', null); draw(c, 'M0 -30 V44', null, '#6b1607', 4); draw(c, 'M18 -8 L6 2 M-18 -8 L-6 2 M14 10 L4 16 M-14 10 L-4 16', null, '#6b1607', 3.5); c.restore(); },
  robot: c => { box(c, -30, -22, 60, 48, 9); ink(c, '#b0683c', O, 5); draw(c, 'M0 -22 V-38', null, O, 5); disc(c, 0, -40, 6); ink(c, '#ff4a3d', O, 4); disc(c, -13, -3, 9); ink(c, '#8ff3ff', O, 4); disc(c, 13, -3, 9); ink(c, '#23434a', O, 4); draw(c, 'M-14 14 H14 M-6 10 V18 M6 10 V18', null, O, 4); draw(c, 'M-16 26 H16 V38 H-16Z', '#8a4a29'); draw(c, 'M20 -20 L14 -8', null, '#e8a578', 4); },
  cube: c => { draw(c, 'M0 -42 L38 -21 V21 L0 42 L-38 21 V-21Z', '#1d2f3a', '#071015', 5); draw(c, 'M0 -42 L38 -21 L0 0 L-38 -21Z', '#33505f', null); draw(c, 'M-38 -21 L0 0 V42 M0 0 L38 -21', null, '#4dffe0', 4); draw(c, 'M-28 0 L-10 10 V22 L-28 12Z M12 10 L28 1 M12 22 L28 13 M-14 -21 L0 -29 L14 -21 L0 -13Z', null, '#4dffe0', 4); },
  alien: c => { draw(c, 'M0 -44 C32 -44 42 -14 32 8 C24 26 10 42 0 42 C-10 42 -24 26 -32 8 C-42 -14 -32 -44 0 -44Z', '#cfe9b0', '#284019', 5); draw(c, 'M-27 -8 C-14 -12 -4 0 -5 13 C-18 14 -27 4 -27 -8Z M27 -8 C14 -12 4 0 5 13 C18 14 27 4 27 -8Z', '#1b2b14', null); draw(c, 'M-6 28 H6 M-2 18 V20 M3 18 V20', null, '#284019', 4); disc(c, -14, -28, 8, 5); c.fillStyle = '#effbe0'; c.fill(); },
  star: c => { box(c, -28, -26, 56, 66, 14); ink(c, '#bfeaff80', '#1d3f5c', 5); box(c, -22, -42, 44, 15, 4); ink(c, '#b57f4a', '#1d3f5c', 5); const p: number[] = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 9 : 21, a = i / 10 * TAU - Math.PI / 2; p.push(Math.cos(a) * r, 8 + Math.sin(a) * r); } const g = c.createRadialGradient(0, 8, 2, 0, 8, 30); g.addColorStop(0, '#fffbd0'); g.addColorStop(1, '#fff18000'); c.fillStyle = g; c.fillRect(-26, -20, 52, 56); poly(c, p); ink(c, '#ffe14a', '#a35c00', 4); draw(c, 'M-19 -14 V20', null, '#ffffffc0', 5); },
};
export function drawRelic(c: X, id: string, variant = 0) {
  if (!variant) return RELIC[id](c);
  const t = document.createElement('canvas'); t.width = t.height = 232; const k = t.getContext('2d')!; k.translate(116, 116); k.scale(2, 2); RELIC[id](k);
  const m = document.createElement('canvas'); m.width = m.height = 232; m.getContext('2d')!.drawImage(t, 0, 0);
  k.globalCompositeOperation = 'color'; const g = k.createLinearGradient(-45, -45, 45, 45);
  if (variant === 1) { g.addColorStop(0, '#ffe88a'); g.addColorStop(1, '#ffb300'); } else ['#ff3b5c', '#ff9d1f', '#ffe93b', '#33d66b', '#2fa8ff', '#b14dff'].forEach((q, i) => g.addColorStop(i / 5, q));
  k.fillStyle = g; k.fillRect(-58, -58, 116, 116);
  k.globalCompositeOperation = 'soft-light'; k.fillStyle = variant === 1 ? '#ffdf60' : g; k.fillRect(-58, -58, 116, 116);
  k.globalCompositeOperation = 'destination-in'; k.setTransform(1, 0, 0, 1, 0, 0); k.drawImage(m, 0, 0); c.drawImage(t, -58, -58, 116, 116);
}

/* -------------------------------------------------------------- drill */
export function drawDrill(c: X, d: C.DrillSkin, spin: number, blink = false, hot = 0) {
  const line = '#2b1610';
  for (const s of [-1, 1]) {                                     // treads
    box(c, s * 34 - 8, -44, 16, 46, 7); ink(c, '#4a3b3b', line, 4);
    c.save(); box(c, s * 34 - 6, -42, 12, 42, 5); c.clip(); c.fillStyle = '#7d6a66'; for (let i = -1; i < 7; i++) c.fillRect(s * 34 - 8, -46 + i * 9 + (spin * 5) % 9, 16, 3.5); c.restore();
  }
  if (d.face === 'shark') draw(c, 'M-4 -58 C6 -84 20 -82 22 -78 C16 -72 18 -64 18 -56Z', d.dark, line, 4);
  if (d.face === 'dragon') { draw(c, 'M-22 -54 C-34 -66 -34 -78 -28 -84 C-26 -72 -16 -68 -10 -60Z', d.trim, line, 4); draw(c, 'M22 -54 C34 -66 34 -78 28 -84 C26 -72 16 -68 10 -60Z', d.trim, line, 4); }
  if (d.face === 'mole') { disc(c, -20, -58, 9); ink(c, d.trim, line, 4); disc(c, 20, -58, 9); ink(c, d.trim, line, 4); }
  if (d.face === 'gold') draw(c, 'M-20 -60 L-24 -82 L-10 -70 L0 -86 L10 -70 L24 -82 L20 -60Z', '#ffe98a', line, 4);
  if (d.face === 'miner' || d.face === 'candy' || d.face === 'robot') { box(c, 12, -80, 10, 24, 3); ink(c, '#6b5b58', line, 4); }
  if (d.face === 'alien' || d.face === 'robot') { draw(c, 'M-8 -60 V-78', null, line, 4); disc(c, -8, -80, 5.5); ink(c, d.trim, line, 3); }
  // body
  box(c, -30, -64, 60, 70, 20); ink(c, d.body, line, 5);
  c.save(); box(c, -28, -62, 56, 66, 18); c.clip(); c.fillStyle = d.dark; c.fillRect(12, -64, 20, 72); c.fillStyle = '#ffffff50'; c.fillRect(-23, -60, 6, 60);
  if (d.face === 'candy') { c.fillStyle = d.trim; for (let i = -4; i < 6; i++) poly(c, [-30 + i * 20, 8, -20 + i * 20, 8, 4 + i * 20, -66, -6 + i * 20, -66]), c.globalAlpha = 0.55, c.fill(); c.globalAlpha = 1; }
  c.fillStyle = d.trim; c.fillRect(-30, -10, 60, 9); c.fillStyle = '#0003'; c.fillRect(-30, -3, 60, 3); c.restore();
  // window and driver
  disc(c, 0, -34, 20); ink(c, '#bdeeff', line, 5); c.save(); disc(c, 0, -34, 17.5); c.clip();
  const eyes = (y = -36, col = line, w = 7) => { for (const x of [-w, w]) { if (blink) { c.lineWidth = 3; c.strokeStyle = col; c.beginPath(); c.moveTo(x - 3.5, y); c.lineTo(x + 3.5, y); c.stroke(); } else { disc(c, x, y, 3.4, 4.2); c.fillStyle = col; c.fill(); disc(c, x - 1, y - 1.5, 1.2); c.fillStyle = '#fff'; c.fill(); } } };
  if (d.face === 'miner' || d.face === 'candy' || d.face === 'gold') { disc(c, 0, -30, 15); c.fillStyle = '#f7bf92'; c.fill(); draw(c, 'M-17 -38 C-16 -56 16 -56 17 -38Z', d.face === 'candy' ? '#ff4d6d' : d.face === 'gold' ? '#fff3b8' : '#e8443a', line, 3); disc(c, 0, -47, 4.5); c.fillStyle = '#fff6b8'; c.fill(); eyes(-32); draw(c, 'M-6 -22 C-3 -18 3 -18 6 -22', null, line, 3); }
  if (d.face === 'mole') { disc(c, 0, -32, 17); c.fillStyle = '#5c443b'; c.fill(); disc(c, 0, -27, 6, 5); c.fillStyle = '#ff9fa8'; c.fill(); eyes(-37, '#fff', 7); draw(c, 'M-3 -21 V-17 H3 V-21', '#fff', null); }
  if (d.face === 'shark') { c.fillStyle = '#6fb0d8'; c.fillRect(-20, -56, 40, 24); c.fillStyle = '#fff'; c.fillRect(-20, -32, 40, 20); eyes(-38); for (let x = -14; x < 14; x += 7) { poly(c, [x, -28, x + 7, -28, x + 3.5, -20]); c.fillStyle = '#eef'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = line; c.stroke(); } }
  if (d.face === 'robot') { c.fillStyle = '#22323b'; c.fillRect(-20, -56, 40, 44); eyes(-37, '#62f4ff'); draw(c, 'M-7 -25 H7', null, '#62f4ff', 3); }
  if (d.face === 'alien') { disc(c, 0, -30, 14, 17); c.fillStyle = '#a7f27d'; c.fill(); draw(c, 'M-12 -38 C-4 -38 -2 -32 -3 -27 C-9 -27 -12 -32 -12 -38Z M12 -38 C4 -38 2 -32 3 -27 C9 -27 12 -32 12 -38Z', '#14240e', null); draw(c, 'M-3 -20 H3', null, '#14240e', 2.5); }
  if (d.face === 'dragon') { c.fillStyle = '#ff7a3c'; c.fillRect(-20, -56, 40, 44); eyes(-38, '#3a0a06'); disc(c, -4, -26, 1.8); c.fillStyle = '#3a0a06'; c.fill(); disc(c, 4, -26, 1.8); c.fill(); draw(c, 'M-9 -20 L-5 -17 L0 -20 L5 -17 L9 -20', null, '#fff', 3); }
  c.restore(); draw(c, 'M-11 -45 C-8 -49 -4 -51 0 -51', null, '#ffffffd0', 4);
  // bit
  box(c, -34, 1, 68, 11, 5); ink(c, shift(d.dark, 0, -8), line, 4.5);
  const cone = 'M-31 12 H31 C27 32 14 52 0 66 C-14 52 -27 32 -31 12Z'; draw(c, cone, d.bit, line, 5);
  c.save(); c.clip(new Path2D(cone)); c.lineWidth = 7; c.strokeStyle = shift(d.bit, 0, -28); c.lineCap = 'butt';
  for (let i = -2; i < 6; i++) { const y = i * 16 + (spin * 9) % 16; c.beginPath(); c.moveTo(-36, y); c.quadraticCurveTo(0, y + 18, 36, y + 6); c.stroke(); }
  c.fillStyle = '#ffffff70'; poly(c, [-24, 12, -12, 12, -4, 58, -10, 48]); c.fill(); if (hot > 0) { c.globalAlpha = hot; c.fillStyle = '#ff7a1a'; c.globalCompositeOperation = 'overlay'; c.fillRect(-40, 8, 80, 64); } c.restore();
}

/* ------------------------------------------------------ soil texture */
export function soilTile(planet: number, layer: number, scale: number): HTMLCanvasElement {
  const k = `soil${planet}-${layer}@${Math.round(scale)}`, hit = cache.get(k); if (hit) return hit;
  const W = C.WORLD_W, H = 10, s = soil(planet, layer), cv = document.createElement('canvas'); cv.width = Math.ceil(W * scale); cv.height = Math.ceil(H * scale);
  const c = cv.getContext('2d')!; c.scale(cv.width / W, cv.height / H); let q = 7 + layer * 131 + planet * 17; const R = () => (q = (q * 16807) % 2147483647) / 2147483647;
  c.fillStyle = s.base; c.fillRect(0, 0, W, H);
  const wrap = (y: number, f: (y: number) => void) => { f(y); f(y - H); f(y + H); };
  for (let i = 0; i < 16; i++) { const x = R() * W, y = R() * H, a = 0.6 + R() * 1.5, b = 0.3 + R() * 0.6; c.fillStyle = i % 2 ? s.lo : s.hi; c.globalAlpha = 0.5; wrap(y, y => { disc(c, x, y, a, b); c.fill(); }); }
  c.globalAlpha = 1;
  if (layer === 1) for (let i = 0; i < 5; i++) { const y = i * 2 + 0.6, h = 0.16 + R() * 0.2; c.strokeStyle = i % 2 ? s.lo : s.hi; c.lineWidth = h; wrap(y, y => { c.beginPath(); c.moveTo(-1, y); c.bezierCurveTo(3, y + 0.6, 7, y - 0.6, 11, y); c.stroke(); }); }
  for (let i = 0; i < 26; i++) { const x = R() * W, y = R() * H, r = 0.07 + R() * 0.17; wrap(y, y => { disc(c, x, y, r, r * 0.8); c.fillStyle = s.rim; c.fill(); disc(c, x - r * 0.2, y - r * 0.28, r * 0.65, r * 0.42); c.fillStyle = s.hi; c.fill(); }); }
  if (layer === 0) for (let i = 0; i < 5; i++) { const x = R() * W, y = R() * H; c.strokeStyle = s.rim; c.lineCap = 'round'; c.lineWidth = 0.09; wrap(y, y => { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 0.5, y + 0.3, x + 0.4, y + 1); c.moveTo(x + 0.36, y + 0.4); c.lineTo(x + 0.8, y + 0.7); c.stroke(); }); }
  if (layer === 2) for (let i = 0; i < 9; i++) { const x = R() * W, y = R() * H, l = 0.5 + R(); c.strokeStyle = '#ffffff70'; c.lineWidth = 0.07; wrap(y, y => { c.beginPath(); c.moveTo(x, y); c.lineTo(x + l * 0.5, y - l * 0.5); c.lineTo(x + l, y - l * 0.35); c.moveTo(x + l * 0.5, y - l * 0.5); c.lineTo(x + l * 0.6, y - l); c.stroke(); }); }
  if (layer === 3) for (let i = 0; i < 12; i++) { const x = R() * W, y = R() * H, h = 0.3 + R() * 0.5; wrap(y, y => { poly(c, [x - 0.14, y, x, y - h, x + 0.14, y]); c.fillStyle = s.hi; c.fill(); poly(c, [x - 0.14, y, x, y - h, x, y]); c.fillStyle = '#ffffff40'; c.fill(); }); }
  if (layer === 4) for (let i = 0; i < 6; i++) { const x = R() * W, y = R() * H; for (const [w, col] of [[0.24, '#ff5a1470'], [0.09, '#ffc04a']] as const) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; wrap(y, y => { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 0.5, y + 0.45); c.lineTo(x + 0.4, y + 1); c.lineTo(x + 1, y + 1.5); c.stroke(); }); } }
  if (layer === 5) for (let i = 0; i < 16; i++) { const x = R() * W, y = R() * H, r = 0.03 + R() * 0.05; wrap(y, y => { disc(c, x, y, r * 3); c.fillStyle = '#5effe020'; c.fill(); disc(c, x, y, r); c.fillStyle = '#a8fff0'; c.fill(); }); }
  cache.set(k, cv); return cv;
}
