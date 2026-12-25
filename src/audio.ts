// Small synth: every sound is generated, so there are no audio files to license or load.
let ctx: AudioContext | null = null, master: GainNode, sfx: GainNode, music: GainNode, rumble: GainNode, rumbleF: BiquadFilterNode, noise: AudioBuffer;
let soundOn = true, musicOn = true, nextBeat = 0, beat = 0, mood = 0;

export function unlock() {
  if (!ctx) {
    const A = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext; if (!A) return;
    ctx = new A(); master = ctx.createGain(); const comp = ctx.createDynamicsCompressor(); master.connect(comp).connect(ctx.destination);
    sfx = ctx.createGain(); music = ctx.createGain(); sfx.connect(master); music.connect(master); music.gain.value = 0.16;
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = ctx.createBufferSource(); n.buffer = noise; n.loop = true; rumbleF = ctx.createBiquadFilter(); rumbleF.type = 'lowpass'; rumbleF.frequency.value = 160; rumble = ctx.createGain(); rumble.gain.value = 0; n.connect(rumbleF).connect(rumble).connect(sfx); n.start();
    apply();
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
function apply() { if (!ctx) return; sfx.gain.value = soundOn ? 0.7 : 0; music.gain.value = musicOn ? 0.16 : 0; }
export function configure(sound: boolean, mus: boolean) { soundOn = sound; musicOn = mus; apply(); }
export function pause(p: boolean) { if (ctx) (p ? ctx.suspend() : ctx.resume()).catch(() => {}); }

function tone(f: number, t: number, v: number, type: OscillatorType = 'triangle', to = f, delay = 0, out = sfx) {
  if (!ctx) return; const n = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, n); if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), n + t);
  g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, n + t); o.connect(g).connect(out); o.start(n); o.stop(n + t + 0.02);
}
function burst(t: number, v: number, f: number, to = f, type: BiquadFilterType = 'lowpass') {
  if (!ctx) return; const n = ctx.currentTime, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; b.type = type; b.frequency.setValueAtTime(f, n); b.frequency.exponentialRampToValueAtTime(Math.max(30, to), n + t);
  g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(0.0008, n + t); s.connect(b).connect(g).connect(sfx); s.start(n, Math.random() * 0.5, t + 0.02);
}
const SCALE = [0, 2, 4, 7, 9], note = (i: number, base = 523.25) => base * 2 ** ((SCALE[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5)) / 12);
let lastPick = 0;
export const play = {
  pick(combo: number, big: boolean) { if (!ctx || ctx.currentTime - lastPick < 0.028) return; lastPick = ctx.currentTime; const f = note(Math.min(14, Math.floor(combo / 3))); tone(f, 0.13, 0.17, 'triangle'); tone(f * 2, 0.08, 0.05, 'sine'); if (big) { tone(f * 1.5, 0.22, 0.14, 'triangle', f * 1.5, 0.05); tone(f * 2, 0.3, 0.12, 'triangle', f * 2, 0.1); } },
  smash() { burst(0.2, 0.5, 1800, 200); tone(130, 0.16, 0.35, 'square', 50); },
  crash() { burst(0.32, 0.8, 700, 80); tone(95, 0.3, 0.6, 'sawtooth', 38); },
  boom() { burst(0.8, 1, 1400, 50); tone(120, 0.7, 0.8, 'sine', 28); },
  fuel() { tone(330, 0.12, 0.25, 'square', 440); tone(494, 0.12, 0.2, 'square', 660, 0.09); tone(660, 0.2, 0.2, 'square', 880, 0.18); },
  burn() { burst(0.45, 0.6, 3000, 400, 'bandpass'); },
  relic() { [0, 2, 4, 7, 9].forEach((n, i) => tone(note(n), 0.5, 0.16, 'sine', note(n), i * 0.07)); },
  rush() { for (let i = 0; i < 10; i++) tone(note(i, 392), 0.16, 0.16, 'square', note(i, 392), i * 0.045); },
  layer() { [0, 4, 7].forEach((n, i) => tone(note(n, 261.6), 0.7, 0.16, 'triangle', note(n, 261.6), i * 0.09)); },
  empty() { tone(300, 0.7, 0.25, 'sawtooth', 60); burst(0.6, 0.25, 500, 80); },
  core() { play.boom(); for (let i = 0; i < 12; i++) tone(note(i, 261.6), 0.6, 0.16, 'triangle', note(i, 261.6), 0.3 + i * 0.08); },
  tap() { tone(620, 0.05, 0.14, 'triangle', 760); }, no() { tone(190, 0.14, 0.22, 'square', 140); },
  buy(l: number) { const f = note(l % 8, 440); tone(f, 0.1, 0.2, 'square', f * 1.2); tone(f * 1.5, 0.22, 0.18, 'triangle', f * 1.5, 0.07); },
  coins(n = 8) { for (let i = 0; i < n; i++) tone(note(5 + (i % 5)), 0.09, 0.1, 'triangle', note(6 + (i % 5)), i * 0.045); },
  win() { [0, 2, 4, 5, 7].forEach((n, i) => tone(note(n), 0.35, 0.17, 'triangle', note(n), i * 0.08)); },
};
export function engine(speed: number, hot: number) { if (!ctx) return; const t = ctx.currentTime; rumble.gain.setTargetAtTime(speed > 0 ? 0.24 + speed * 0.012 : 0, t, 0.08); rumbleF.frequency.setTargetAtTime(110 + speed * 22 + hot * 260, t, 0.1); }

/** Quiet marimba loop. It darkens as you go deeper and doubles up in a Gold Rush. */
export function tickMusic(layer: number, playing: boolean, rush: boolean) {
  if (!ctx || !musicOn || ctx.state !== 'running') return; mood = playing ? layer : -1;
  const step = rush ? 0.115 : playing ? 0.17 : 0.24; if (nextBeat < ctx.currentTime - 0.5) nextBeat = ctx.currentTime + 0.05;
  while (nextBeat < ctx.currentTime + 0.15) {
    const d = nextBeat - ctx.currentTime, b = beat % 32, root = 196 * 2 ** ([0, -3, -5, -2][Math.floor(b / 8)] / 12) * (mood >= 3 ? 0.75 : 1);
    const pat = [0, -1, 4, 2, -1, 3, 4, -1], p = pat[b % 8]; if (p >= 0) tone(note(p + (b % 16 > 11 ? 2 : 0), root * 2), 0.32, 0.5, 'sine', note(p + (b % 16 > 11 ? 2 : 0), root * 2), d, music);
    if (b % 4 === 0) tone(root / 2, 0.45, 0.8, 'triangle', root / 2, d, music); if (playing && b % 2 === 1) tone(4200, 0.03, 0.09, 'square', 3000, d, music);
    beat++; nextBeat += step;
  }
}
